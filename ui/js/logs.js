import {
    db,
    state,
    getAccessibleProjects,
    getProjectById
} from './state.js';
import {
    escapeHtml,
    showToast,
    openConfirmModal,
    renderCodeBox,
    formatBodyForViewer,
    copyTextToClipboard,
    formatLogTimestamp
} from './utils.js';
import {
    apiFetch,
    ensureProjectStubsLoaded,
    loadProjectLogs
} from './api.js';

export function renderLogsView() {
    const accessible = getAccessibleProjects();
    const projectSelect = document.getElementById('globalLogProjectSelect');
    const stubSelect = document.getElementById('globalLogStubSelect');
    const filterSelect = document.getElementById('logFilterSelect');
    const refreshBtn = document.getElementById('refreshLogsBtn');
    const clearBtn = document.getElementById('clearLogsBtn');
    const autoRefreshCb = document.getElementById('autoRefreshLogsCheckbox');

    if (accessible.length === 0) {
        state.globalLogProjectId = null;
        state.globalLogStubId = '';
        projectSelect.innerHTML = `<option value="">No projects</option>`;
        stubSelect.innerHTML = `<option value="">All Mocks</option>`;
        projectSelect.disabled = true;
        stubSelect.disabled = true;
        filterSelect.disabled = true;
        refreshBtn.disabled = true;
        clearBtn.disabled = true;
        autoRefreshCb.disabled = true;
        document.getElementById('logListContainer').innerHTML = `<div class="empty-box">No projects available.</div>`;
        return;
    }

    if (state.globalLogProjectId !== '__all__' && (!state.globalLogProjectId || !accessible.some(p => p.id === state.globalLogProjectId))) {
        state.globalLogProjectId = (state.activeProjectId && accessible.some(p => p.id === state.activeProjectId))
            ? state.activeProjectId
            : '__all__';
    }

    const isAllProjects = state.globalLogProjectId === '__all__';

    projectSelect.disabled = false;
    stubSelect.disabled = isAllProjects;
    filterSelect.disabled = false;
    clearBtn.disabled = false;
    autoRefreshCb.disabled = false;
    refreshBtn.disabled = autoRefreshCb.checked;

    projectSelect.innerHTML = `<option value="__all__">All Projects</option>` + accessible
        .map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (:${escapeHtml(String(p.port))})</option>`)
        .join('');
    projectSelect.value = state.globalLogProjectId;

    const projectStubs = isAllProjects
        ? []
        : db.stubs
            .filter(s => s.projectId === state.globalLogProjectId)
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name));

    stubSelect.innerHTML = `<option value="">All Mocks</option>` + projectStubs
        .map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (${escapeHtml(s.method)} ${escapeHtml(s.url)})</option>`)
        .join('');

    if (isAllProjects || (state.globalLogStubId && !projectStubs.some(s => s.id === state.globalLogStubId))) {
        state.globalLogStubId = '';
    }
    stubSelect.value = state.globalLogStubId;

    if (!['all', 'matched', 'unmatched'].includes(state.logFilter)) {
        state.logFilter = 'all';
    }
    filterSelect.value = state.logFilter;

    renderRequestLogs();
}

export function renderRequestLogs() {
    const isAllProjects = state.globalLogProjectId === '__all__';
    const proj = isAllProjects ? null : getProjectById(state.globalLogProjectId);
    if (!isAllProjects && !proj) return;

    const allProjectLogs = db.logs[isAllProjects ? '__all__' : proj.id] || [];
    const logs = allProjectLogs.filter(item => {
        if (!isAllProjects && state.globalLogStubId && (!item.matched || item.matchedStubId !== state.globalLogStubId)) {
            return false;
        }
        if (state.logFilter === 'matched') return item.matched;
        if (state.logFilter === 'unmatched') return !item.matched;
        return true;
    });

    const container = document.getElementById('logListContainer');
    const openLogIds = new Set(
        [...container.querySelectorAll('details[open][data-log-id]')].map(d => d.dataset.logId)
    );
    if (logs.length === 0) {
        container.innerHTML = `<div class="empty-box">No request logs yet.</div>`;
        return;
    }

    container.innerHTML = logs.map(log => {
        const ts = formatLogTimestamp(log.time);
        const isOpen = openLogIds.has(log.id) ? ' open' : '';
        const targetProjectId = log.projectId || (isAllProjects ? '' : proj.id);
        const projectBadge = isAllProjects && log.projectName
            ? `<span class="sem-badge" style="background: rgba(92,58,33,0.1); color: var(--brand-primary);">${escapeHtml(log.projectName)} :${escapeHtml(String(log.projectPort))}</span>`
            : '';
        const openInEditorBtn = log.matched && log.matchedStubId && targetProjectId
            ? `<button type="button" class="btn btn-soft btn-sm py-0 px-2 open-log-stub-btn" data-project-id="${escapeHtml(targetProjectId)}" data-stub-id="${escapeHtml(log.matchedStubId)}" style="font-size: 11.5px;">Open in Editor</button>`
            : '';
        return `
        <article class="card p-3">
            <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
                <div class="d-flex align-items-center flex-wrap gap-2">
                    ${projectBadge}
                    <span class="method-badge method-${escapeHtml(log.method)}">${escapeHtml(log.method)}</span>
                    <code>${escapeHtml(log.url)}</code>
                    ${log.matched
                        ? `<span class="sem-badge badge-ok">MATCHED: ${escapeHtml(log.matchedName)}</span>`
                        : `<span class="sem-badge badge-warn">UNMATCHED</span>`}
                    ${openInEditorBtn}
                </div>
                <div class="d-flex align-items-center gap-2">
                    <span class="sem-badge ${log.status >= 400 ? 'badge-error' : 'badge-ok'}">HTTP ${log.status}</span>
                    <span class="small text-secondary mono" title="${escapeHtml(ts.full)}">${escapeHtml(ts.display)}</span>
                </div>
            </div>
            <details class="mt-2 pt-2 border-top" data-log-id="${escapeHtml(log.id)}"${isOpen}>
                <summary class="small fw-semibold" style="cursor:pointer; color:var(--brand-primary);">
                    View Request &amp; Response Details
                </summary>
                <div class="row g-3 mt-1">
                    <div class="col-md-6">
                        <div class="small fw-bold text-secondary">Request Headers</div>
                        ${renderCodeBox(JSON.stringify(log.reqHeaders || {}, null, 2))}
                        <div class="small fw-bold text-secondary mt-2">Request Body</div>
                        ${renderCodeBox(formatBodyForViewer(log.reqBody))}
                    </div>
                    <div class="col-md-6">
                        <div class="small fw-bold text-secondary">Response Headers</div>
                        ${renderCodeBox(JSON.stringify(log.respHeaders || {}, null, 2))}
                        <div class="small fw-bold text-secondary mt-2">Response Body</div>
                        ${renderCodeBox(formatBodyForViewer(log.respBody))}
                    </div>
                </div>
            </details>
        </article>
    `;
    }).join('');
}

export async function openGlobalLogsView({ renderAll }, projectId = null, stubId = null) {
    state.activeView = 'logs';
    const accessible = getAccessibleProjects();
    if (projectId !== null) {
        state.globalLogProjectId = (projectId === '__all__' || accessible.some(p => p.id === projectId))
            ? projectId
            : (accessible.length > 0 ? '__all__' : null);
        state.globalLogStubId = stubId || '';
    } else if (state.globalLogProjectId !== '__all__' && (!state.globalLogProjectId || !accessible.some(p => p.id === state.globalLogProjectId))) {
        state.globalLogProjectId = (state.activeProjectId && accessible.some(p => p.id === state.activeProjectId))
            ? state.activeProjectId
            : (accessible.length > 0 ? '__all__' : null);
        state.globalLogStubId = '';
    }
    renderAll();
    if (state.globalLogProjectId) {
        const logsOverlay = document.getElementById('logsLoadingOverlay');
        logsOverlay.classList.remove('hidden');
        try {
            if (state.globalLogProjectId !== '__all__') {
                await ensureProjectStubsLoaded(state.globalLogProjectId);
            }
            await loadProjectLogs(state.globalLogProjectId, state.logFilter, state.globalLogStubId);
            renderLogsView();
        } catch (err) {
            showToast(err.message, true);
        } finally {
            logsOverlay.classList.add('hidden');
        }
    }
}

export function bindLogsEvents({ renderAll }) {
    document.getElementById('backFromLogsBtn').addEventListener('click', () => {
        state.activeView = 'projects';
        renderAll();
    });

    const AUTO_REFRESH_SECONDS = 5;
    let autoRefreshTimer = null;
    let autoRefreshCountdown = AUTO_REFRESH_SECONDS;
    let isRefreshingLogs = false;
    const autoRefreshCb = document.getElementById('autoRefreshLogsCheckbox');
    const autoRefreshLabel = document.getElementById('autoRefreshLogsLabel');
    const autoRefreshSpinner = document.getElementById('autoRefreshSpinner');
    const refreshLogsBtn = document.getElementById('refreshLogsBtn');
    const logsOverlay = document.getElementById('logsLoadingOverlay');

    function updateAutoRefreshLabel(seconds = AUTO_REFRESH_SECONDS) {
        if (autoRefreshLabel) {
            autoRefreshLabel.textContent = `Auto-refresh (${seconds}s)`;
        }
    }

    async function triggerLogsRefresh(isManual = false) {
        if (isRefreshingLogs || state.activeView !== 'logs') return;
        const logTargetId = state.globalLogProjectId;
        if (!logTargetId || (logTargetId !== '__all__' && !getProjectById(logTargetId))) return;
        isRefreshingLogs = true;
        if (isManual) {
            logsOverlay.classList.remove('hidden');
        } else {
            updateAutoRefreshLabel(0);
            autoRefreshSpinner.classList.remove('hidden');
        }
        refreshLogsBtn.disabled = true;

        try {
            const loadPromise = loadProjectLogs(logTargetId, state.logFilter, state.globalLogStubId);
            if (isManual) {
                await loadPromise;
            } else {
                await Promise.all([loadPromise, new Promise(resolve => setTimeout(resolve, 600))]);
            }
            renderLogsView();
            if (isManual) {
                showToast('Request logs refreshed');
            }
        } catch (err) {
            if (isManual) showToast(err.message, true);
        } finally {
            logsOverlay.classList.add('hidden');
            autoRefreshSpinner.classList.add('hidden');
            refreshLogsBtn.disabled = autoRefreshCb.checked;
            isRefreshingLogs = false;
            autoRefreshCountdown = AUTO_REFRESH_SECONDS;
            updateAutoRefreshLabel(AUTO_REFRESH_SECONDS);
        }
    }

    autoRefreshCb.addEventListener('change', () => {
        clearInterval(autoRefreshTimer);
        autoRefreshTimer = null;
        autoRefreshCountdown = AUTO_REFRESH_SECONDS;
        updateAutoRefreshLabel(AUTO_REFRESH_SECONDS);
        refreshLogsBtn.disabled = autoRefreshCb.checked || isRefreshingLogs;
        if (autoRefreshCb.checked) {
            triggerLogsRefresh(false);
            autoRefreshTimer = setInterval(() => {
                if (state.activeView !== 'logs' || isRefreshingLogs) return;
                autoRefreshCountdown -= 1;
                if (autoRefreshCountdown <= 0) {
                    triggerLogsRefresh(false);
                } else {
                    updateAutoRefreshLabel(autoRefreshCountdown);
                }
            }, 1000);
        }
    });

    refreshLogsBtn.addEventListener('click', () => {
        triggerLogsRefresh(true);
    });

    document.getElementById('globalLogProjectSelect').addEventListener('change', async (e) => {
        state.globalLogProjectId = e.target.value || null;
        state.globalLogStubId = '';
        renderLogsView();
        if (state.globalLogProjectId) {
            logsOverlay.classList.remove('hidden');
            try {
                if (state.globalLogProjectId !== '__all__') {
                    await ensureProjectStubsLoaded(state.globalLogProjectId);
                }
                await loadProjectLogs(state.globalLogProjectId, state.logFilter, state.globalLogStubId);
                renderLogsView();
            } catch (err) {
                showToast(err.message, true);
            } finally {
                logsOverlay.classList.add('hidden');
            }
        }
    });

    document.getElementById('globalLogStubSelect').addEventListener('change', async (e) => {
        state.globalLogStubId = e.target.value || '';
        await loadProjectLogs(state.globalLogProjectId, state.logFilter, state.globalLogStubId).catch(() => {});
        renderLogsView();
    });

    document.getElementById('logFilterSelect').addEventListener('change', async (e) => {
        state.logFilter = e.target.value;
        await loadProjectLogs(state.globalLogProjectId, state.logFilter, state.globalLogStubId).catch(() => {});
        renderLogsView();
    });

    document.getElementById('logListContainer').addEventListener('click', async (e) => {
        const openStubBtn = e.target.closest('.open-log-stub-btn');
        if (openStubBtn) {
            const projectId = openStubBtn.dataset.projectId;
            const stubId = openStubBtn.dataset.stubId;
            if (!projectId || !stubId) return;
            try {
                await ensureProjectStubsLoaded(projectId);
                const stub = db.stubs.find(s => s.id === stubId && s.projectId === projectId);
                if (!stub) {
                    showToast('Matched mock no longer exists', true);
                    return;
                }
                const proj = getProjectById(projectId);
                if (proj) proj.expanded = true;
                state.activeView = 'projects';
                state.activeProjectId = stub.projectId;
                state.editingStubId = stub.id;
                state.contextLevel = 'mock';
                state.activeWsTab = 'editor';
                state.playgroundDirty = false;
                renderAll();
            } catch (err) {
                showToast(err.message || 'Failed to load mock stub', true);
            }
            return;
        }
        const copyBtn = e.target.closest('.code-copy-btn');
        if (!copyBtn) return;
        const codeEl = copyBtn.parentElement.querySelector('.code-viewer');
        if (!codeEl) return;
        copyTextToClipboard(codeEl.textContent)
            .then(() => {
                copyBtn.textContent = 'Copied!';
                copyBtn.classList.add('copied');
                showToast('Copied to clipboard');
                setTimeout(() => {
                    copyBtn.textContent = 'Copy';
                    copyBtn.classList.remove('copied');
                }, 1800);
            })
            .catch(() => {
                showToast('Failed to copy to clipboard', true);
            });
    });

    document.getElementById('logListContainer').addEventListener('toggle', async (e) => {
        const details = e.target;
        if (!(details instanceof HTMLDetailsElement) || !details.open) return;
        const logId = details.dataset.logId;
        const logsKey = state.globalLogProjectId;
        if (!logsKey || !logId) return;
        const logs = db.logs[logsKey] || [];
        const idx = logs.findIndex(item => item.id === logId);
        if (idx >= 0 && (logs[idx].reqBodyTruncated || logs[idx].respBodyTruncated)) {
            const targetProjectId = logs[idx].projectId || (logsKey !== '__all__' ? logsKey : null);
            if (!targetProjectId) return;
            try {
                const full = await apiFetch(`/projects/${targetProjectId}/logs/${logId}`);
                logs[idx] = { ...logs[idx], ...full };
                renderRequestLogs();
            } catch (_) {
                // ignore
            }
        }
    }, true);

    document.getElementById('clearLogsBtn').addEventListener('click', () => {
        if (state.globalLogProjectId === '__all__') {
            openConfirmModal({
                title: 'Clear All Request Logs',
                message: 'Clear all request logs across all accessible projects?',
                confirmLabel: 'Clear All Logs',
                onConfirm: async () => {
                    try {
                        await apiFetch('/logs', { method: 'DELETE' });
                        db.logs = {};
                        renderLogsView();
                        showToast('Request logs for all projects cleared');
                    } catch (err) {
                        showToast(err.message, true);
                    }
                }
            });
            return;
        }
        const proj = getProjectById(state.globalLogProjectId);
        if (!proj) return;
        openConfirmModal({
            title: 'Clear Request Logs',
            message: `Clear all request logs for project "${proj.name}" (:${proj.port})?`,
            confirmLabel: 'Clear Logs',
            onConfirm: async () => {
                try {
                    await apiFetch(`/projects/${proj.id}/logs`, { method: 'DELETE' });
                    db.logs[proj.id] = [];
                    delete db.logs['__all__'];
                    renderLogsView();
                    showToast(`Request logs for "${proj.name}" cleared`);
                } catch (err) {
                    showToast(err.message, true);
                }
            }
        });
    });
}
