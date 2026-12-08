import {
    HTTP_STATUS_NAME_MAP,
    db,
    state,
    getAccessibleProjects,
    getProjectById,
    getProjectHostUrl
} from './state.js';
import {
    escapeHtml,
    showToast,
    renderCodeBox,
    formatBodyForViewer,
    copyTextToClipboard,
    syncJsonHighlight,
    updateJsonStatusBadge,
    formatJsonTextarea,
    bindJsonHighlightEvents
} from './utils.js';
import {
    apiFetch,
    ensureProjectStubsLoaded,
    loadProjectLogs
} from './api.js';
import { renderLogsView } from './logs.js';

function getHttpStatusName(code) {
    return HTTP_STATUS_NAME_MAP.get(Number(code)) || '';
}

export function populatePlaygroundProjectSelect() {
    const select = document.getElementById('playgroundProjectSelect');
    if (!select) return;
    const projects = getAccessibleProjects();
    if (projects.length === 0) {
        select.innerHTML = `<option value="">No accessible projects</option>`;
        state.playgroundProjectId = null;
        return;
    }
    select.innerHTML = projects.map(p => {
        const statusText = (p.enabled && p.running) ? 'Running' : 'Stopped';
        return `<option value="${escapeHtml(p.id)}">${escapeHtml(`${p.name} (:${p.port}) — ${statusText}`)}</option>`;
    }).join('');

    const preferred = state.playgroundProjectId && projects.some(p => p.id === state.playgroundProjectId)
        ? state.playgroundProjectId
        : (state.activeProjectId && projects.some(p => p.id === state.activeProjectId) ? state.activeProjectId : projects[0].id);
    state.playgroundProjectId = preferred;
    select.value = preferred;
}

export function populatePlaygroundPresetSelect() {
    const select = document.getElementById('playgroundPresetSelect');
    if (!select) return;
    const pgProjId = state.playgroundProjectId || state.activeProjectId;
    const prevVal = select.value;
    const projStubs = db.stubs.filter(s => s.projectId === pgProjId);
    const options = [`<option value="">-- Custom / Manual --</option>`];
    projStubs.forEach(s => {
        const statusSuffix = s.enabled ? '' : ' [Inactive]';
        options.push(`<option value="${escapeHtml(s.id)}">${escapeHtml(`${s.method} ${s.urlPattern} — ${s.name}${statusSuffix}`)}</option>`);
    });
    select.innerHTML = options.join('');
    if (prevVal && projStubs.some(s => s.id === prevVal)) {
        select.value = prevVal;
    } else if (pgProjId === state.activeProjectId && state.editingStubId && projStubs.some(s => s.id === state.editingStubId)) {
        select.value = state.editingStubId;
    } else {
        const firstActive = projStubs.find(s => s.enabled) || projStubs[0];
        select.value = firstActive ? firstActive.id : '';
    }
}

function buildPlaygroundSampleUrl(mapping) {
    const reqSpec = (mapping && mapping.request) || {};
    const isRegex = typeof reqSpec.urlPathPattern === 'string';
    let path = String((isRegex ? reqSpec.urlPathPattern : reqSpec.urlPath) || '/').trim() || '/';
    if (isRegex) {
        path = path
            .replace(/^\^/, '')
            .replace(/\$$/, '')
            .replace(/\[0-9a-fA-F-\]\{36\}/g, '550e8400-e29b-41d4-a716-446655440000')
            .replace(/\[0-9\]\+|\\d\+/g, '123')
            .replace(/\[\^\/\]\+/g, 'sample')
            .replace(/\.\*/g, 'test')
            .replace(/\.\+/g, 'sample');
    }
    if (!path.startsWith('/')) path = '/' + path;

    const qParams = reqSpec.queryParameters && typeof reqSpec.queryParameters === 'object' ? reqSpec.queryParameters : {};
    const pairs = [];
    Object.entries(qParams).forEach(([k, spec]) => {
        if (!spec || spec.absent) return;
        let sampleVal = '';
        if (spec.equalTo !== undefined) sampleVal = String(spec.equalTo);
        else if (spec.contains !== undefined) sampleVal = String(spec.contains);
        else if (spec.matches !== undefined) {
            const rawPat = String(spec.matches).replace(/^\^|\$$/g, '');
            sampleVal = rawPat === '[0-9]+' || rawPat === '\\d+' ? '123' : (rawPat || 'sample');
        } else if (spec.doesNotMatch !== undefined) {
            sampleVal = 'other';
        }
        pairs.push(`${encodeURIComponent(k)}=${encodeURIComponent(sampleVal)}`);
    });
    return pairs.length > 0 ? `${path}?${pairs.join('&')}` : path;
}

function createPlaygroundHeaderRowHtml(key = '', value = '') {
    return `
        <div class="row g-2 align-items-center pg-header-row">
            <div class="col-sm-4">
                <input type="text" class="form-control form-control-sm mono pg-header-key" placeholder="Header-Name (e.g. Authorization)" value="${escapeHtml(key)}">
            </div>
            <div class="col-sm-7">
                <input type="text" class="form-control form-control-sm mono pg-header-val" placeholder="Header value" value="${escapeHtml(value)}">
            </div>
            <div class="col-sm-1 text-end">
                <button type="button" class="btn btn-outline-danger btn-sm py-1 px-2 remove-pg-header-btn" title="Remove header">&times;</button>
            </div>
        </div>
    `;
}

function renderPlaygroundHeadersRows(pairs) {
    const list = document.getElementById('playgroundHeadersList');
    if (!list) return;
    if (!pairs || pairs.length === 0) {
        list.innerHTML = '';
        list.classList.remove('mt-2');
        return;
    }
    list.classList.add('mt-2');
    list.innerHTML = pairs.map(([k, v]) => createPlaygroundHeaderRowHtml(k, v)).join('');
}

function collectPlaygroundHeaders() {
    const rows = document.querySelectorAll('#playgroundHeadersList .pg-header-row');
    const list = [];
    rows.forEach(row => {
        const key = row.querySelector('.pg-header-key').value.trim();
        const val = row.querySelector('.pg-header-val').value;
        if (key) list.push([key, val]);
    });
    return list;
}

function updatePlaygroundAuthVisibility() {
    const typeEl = document.getElementById('playgroundAuthTypeSelect');
    if (!typeEl) return;
    const authType = typeEl.value;
    document.getElementById('playgroundAuthBearerFields').classList.toggle('hidden', authType !== 'bearer');
    document.getElementById('playgroundAuthBasicFields').classList.toggle('hidden', authType !== 'basic');
    document.getElementById('playgroundAuthApiKeyFields').classList.toggle('hidden', authType !== 'apikey');
}

function collectPlaygroundAuthHeaders() {
    const typeEl = document.getElementById('playgroundAuthTypeSelect');
    if (!typeEl) return [];
    const authType = typeEl.value;
    if (authType === 'bearer') {
        const rawToken = document.getElementById('playgroundBearerTokenInput').value.trim();
        if (!rawToken) return [];
        const headerVal = /^Bearer\s+/i.test(rawToken) ? rawToken : `Bearer ${rawToken}`;
        return [['Authorization', headerVal]];
    }
    if (authType === 'basic') {
        const user = document.getElementById('playgroundBasicUserInput').value;
        const pass = document.getElementById('playgroundBasicPassInput').value;
        if (!user && !pass) return [];
        try {
            return [['Authorization', `Basic ${btoa(`${user}:${pass}`)}`]];
        } catch (_) {
            return [['Authorization', 'Basic dXNlcjpzZWNyZXQ=']];
        }
    }
    if (authType === 'apikey') {
        const keyName = document.getElementById('playgroundApiKeyNameInput').value.trim();
        const keyVal = document.getElementById('playgroundApiKeyValInput').value;
        if (!keyName || !keyVal) return [];
        return [[keyName, keyVal]];
    }
    return [];
}

function collectEffectivePlaygroundHeaders() {
    const map = new Map();
    collectPlaygroundHeaders().forEach(([k, v]) => {
        map.set(k.toLowerCase(), [k, v]);
    });
    collectPlaygroundAuthHeaders().forEach(([k, v]) => {
        map.set(k.toLowerCase(), [k, v]);
    });
    return [...map.values()];
}

function extractPlaygroundAuthAndHeaders(mapping) {
    const reqSpec = (mapping && mapping.request) || {};
    const reqHeaders = reqSpec.headers && typeof reqSpec.headers === 'object' ? reqSpec.headers : {};
    let auth = { type: 'none' };
    const pairs = [];

    if (reqSpec.basicAuthCredentials && typeof reqSpec.basicAuthCredentials === 'object') {
        auth = {
            type: 'basic',
            user: String(reqSpec.basicAuthCredentials.username ?? ''),
            pass: String(reqSpec.basicAuthCredentials.password ?? '')
        };
    }

    Object.entries(reqHeaders).forEach(([k, spec]) => {
        if (!spec || spec.absent) return;
        let sampleVal = '';
        if (spec.equalTo !== undefined) sampleVal = String(spec.equalTo);
        else if (spec.contains !== undefined) sampleVal = String(spec.contains);
        else if (spec.matches !== undefined) {
            sampleVal = k.toLowerCase() === 'authorization' && String(spec.matches).includes('Bearer')
                ? 'Bearer sample-jwt-token'
                : String(spec.matches).replace(/^\^|\$$/g, '') || 'sample';
        } else if (spec.doesNotMatch !== undefined) {
            sampleVal = 'other';
        }

        if (auth.type === 'none' && k.toLowerCase() === 'authorization' && /^Bearer\s+/i.test(sampleVal)) {
            auth = { type: 'bearer', token: sampleVal.replace(/^Bearer\s+/i, '') };
            return;
        }
        if (auth.type === 'none' && k.toLowerCase() === 'x-api-key') {
            auth = { type: 'apikey', name: k, val: sampleVal };
            return;
        }
        pairs.push([k, sampleVal]);
    });

    return { auth, headers: pairs };
}

function applyPlaygroundAuthState(auth) {
    const typeEl = document.getElementById('playgroundAuthTypeSelect');
    if (!typeEl) return;
    const a = auth || { type: 'none' };
    typeEl.value = a.type || 'none';
    document.getElementById('playgroundBearerTokenInput').value = a.type === 'bearer' ? (a.token || '') : '';
    document.getElementById('playgroundBasicUserInput').value = a.type === 'basic' ? (a.user || '') : '';
    document.getElementById('playgroundBasicPassInput').value = a.type === 'basic' ? (a.pass || '') : '';
    document.getElementById('playgroundApiKeyNameInput').value = a.type === 'apikey' ? (a.name || 'X-Api-Key') : 'X-Api-Key';
    document.getElementById('playgroundApiKeyValInput').value = a.type === 'apikey' ? (a.val || '') : '';
    updatePlaygroundAuthVisibility();
}

function getPlaygroundPresetMapping(presetStubId) {
    if (!presetStubId) return null;
    const pgProjId = state.playgroundProjectId || state.activeProjectId;
    if (state.contextLevel === 'mock' && pgProjId === state.activeProjectId && state.editingStubId === presetStubId) {
        try {
            return JSON.parse(state.currentMappingJson || '{}');
        } catch (_) {
            // fallback to saved stub
        }
    }
    const stub = db.stubs.find(s => s.id === presetStubId && s.projectId === pgProjId);
    if (!stub) return null;
    try {
        return JSON.parse(stub.mappingJson || '{}');
    } catch (_) {
        return null;
    }
}

export function syncPlaygroundDefaults(resetResult = true, explicitPresetId = undefined) {
    const pgProjId = state.playgroundProjectId || state.activeProjectId;
    const proj = getProjectById(pgProjId);
    const baseEl = document.getElementById('playgroundBaseUrl');
    const methodEl = document.getElementById('playgroundMethodSelect');
    const urlEl = document.getElementById('playgroundUrlInput');
    const presetSelect = document.getElementById('playgroundPresetSelect');
    if (!baseEl || !methodEl || !urlEl) return;

    baseEl.textContent = getProjectHostUrl(proj ? proj.port : 8080);

    if (explicitPresetId !== undefined && presetSelect) {
        presetSelect.value = explicitPresetId;
    } else if (presetSelect && !presetSelect.value) {
        populatePlaygroundPresetSelect();
    }

    const presetId = presetSelect ? presetSelect.value : '';
    const mapping = getPlaygroundPresetMapping(presetId) ||
        (state.contextLevel === 'mock' && pgProjId === state.activeProjectId && !state.editingStubId ? (() => {
            try { return JSON.parse(state.currentMappingJson || '{}'); } catch (_) { return null; }
        })() : null);

    if (mapping && mapping.request) {
        const mockMethod = (mapping.request.method || 'GET').toUpperCase();
        methodEl.value = mockMethod === 'ANY' ? 'GET' : mockMethod;
        urlEl.value = buildPlaygroundSampleUrl(mapping);
        const extracted = extractPlaygroundAuthAndHeaders(mapping);
        applyPlaygroundAuthState(extracted.auth);
        renderPlaygroundHeadersRows(extracted.headers);
        const pgBodyEl = document.getElementById('playgroundBodyInput');
        if (pgBodyEl) {
            const patterns = Array.isArray(mapping.request.bodyPatterns) ? mapping.request.bodyPatterns : [];
            const eqJson = patterns.find(p => p.equalToJson !== undefined);
            if (eqJson) {
                try {
                    pgBodyEl.value = JSON.stringify(JSON.parse(eqJson.equalToJson), null, 2);
                } catch (_) {
                    pgBodyEl.value = String(eqJson.equalToJson);
                }
            } else {
                pgBodyEl.value = '';
            }
        }
    } else {
        methodEl.value = 'GET';
        urlEl.value = '/';
        applyPlaygroundAuthState({ type: 'none' });
        renderPlaygroundHeadersRows([]);
        const pgBodyEl = document.getElementById('playgroundBodyInput');
        if (pgBodyEl) pgBodyEl.value = '';
    }

    state.playgroundDirty = false;
    syncJsonHighlight('playgroundBodyInput', 'playgroundBodyHighlight', true);
    updateJsonStatusBadge('playgroundBodyBadge', document.getElementById('playgroundBodyInput')?.value || '');
    updatePlaygroundCurl();

    if (resetResult) {
        const resultBox = document.getElementById('playgroundResultBox');
        if (resultBox) {
            resultBox.innerHTML = '';
            resultBox.classList.add('hidden');
        }
    }
}

export function updatePlaygroundCurl() {
    const method = document.getElementById('playgroundMethodSelect').value;
    const base = document.getElementById('playgroundBaseUrl').textContent;
    let path = (document.getElementById('playgroundUrlInput').value || '/').trim() || '/';
    if (!path.startsWith('/')) path = '/' + path;

    const parts = [`curl -i -X ${method} "${base}${path}"`];
    collectEffectivePlaygroundHeaders().forEach(([k, v]) => {
        parts.push(`  -H "${k.replace(/"/g, '\\"')}: ${v.replace(/"/g, '\\"')}"`);
    });
    const bodyEl = document.getElementById('playgroundBodyInput');
    const rawBody = bodyEl ? bodyEl.value.trim() : '';
    if (rawBody) {
        parts.push(`  -d '${rawBody.replace(/'/g, "'\\''")}'`);
    }

    document.getElementById('playgroundCurlPreview').textContent =
        parts.length > 1 ? parts.join(' \\\n') : parts[0];
}

export async function executePlaygroundTest() {
    const pgProjId = state.playgroundProjectId || state.activeProjectId;
    const proj = getProjectById(pgProjId);
    if (!proj) {
        showToast('Select a project to test first', true);
        return;
    }

    const sendBtn = document.getElementById('playgroundSendBtn');
    const resultBox = document.getElementById('playgroundResultBox');
    const reqMethod = document.getElementById('playgroundMethodSelect').value;
    let fullInput = (document.getElementById('playgroundUrlInput').value || '/').trim() || '/';
    if (!fullInput.startsWith('/')) fullInput = '/' + fullInput;

    const isProjectRunning = proj.enabled && proj.running;
    if (!isProjectRunning) {
        resultBox.classList.remove('hidden');
        resultBox.innerHTML = `
            <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
                <div class="d-flex align-items-center gap-2 flex-wrap">
                    <span class="sem-badge badge-error">PORT OFFLINE</span>
                    <span class="small text-danger fw-medium">Project &quot;${escapeHtml(proj.name)}&quot; (:${proj.port}) is Inactive — mock server port is stopped. Activate the project to test requests.</span>
                </div>
            </div>
        `;
        return;
    }

    const headersMap = {};
    collectEffectivePlaygroundHeaders().forEach(([k, v]) => {
        headersMap[k] = v;
    });
    const pgBodyEl = document.getElementById('playgroundBodyInput');
    const reqBody = pgBodyEl ? pgBodyEl.value : '';

    sendBtn.disabled = true;
    sendBtn.textContent = 'Sending...';

    try {
        const resp = await apiFetch(`/projects/${proj.id}/playground`, {
            method: 'POST',
            body: JSON.stringify({
                method: reqMethod,
                pathAndQuery: fullInput,
                headers: headersMap,
                body: reqBody
            })
        });

        const statusCode = resp.status || 404;
        const matched = Boolean(resp.matched);
        const statusBadgeClass = !matched ? 'badge-error' : (statusCode >= 500 ? 'badge-error' : (statusCode >= 400 ? 'badge-warn' : 'badge-ok'));
        const statusName = getHttpStatusName(statusCode);
        const statusLabel = statusName ? `${statusName} (${statusCode})` : `HTTP ${statusCode}`;

        const filteredHeaders = {};
        if (resp.headers && typeof resp.headers === 'object') {
            Object.entries(resp.headers).forEach(([k, v]) => {
                const lower = k.toLowerCase();
                if (lower !== 'matched-stub-id' && lower !== 'matched-stub-name') {
                    filteredHeaders[k] = v;
                }
            });
        }
        const headersJson = Object.keys(filteredHeaders).length > 0 ? JSON.stringify(filteredHeaders, null, 2) : '';
        const latencyDisplay = `${resp.latencyMs ?? 0} ms`;
        const summaryText = matched
            ? `Matched Mock: ${resp.matchedName || 'Matched'}`
            : 'No active mock matched this request';

        const matchedPanelHtml = matched
            ? `
                <div class="border rounded p-2 px-3 mb-3 d-flex align-items-center justify-content-between flex-wrap gap-2" style="background: #FBF7F3; border-color: var(--border) !important;">
                    <div class="d-flex align-items-center flex-wrap gap-3 small">
                        <div>
                            <span class="text-secondary">Matched Mock:</span>
                            <strong class="ms-1" style="color: var(--brand-primary);">${escapeHtml(resp.matchedName || 'Unnamed Mock')}</strong>
                        </div>
                        ${resp.matchedStubId ? `
                        <div>
                            <span class="text-secondary">Mock ID:</span>
                            <code class="ms-1">${escapeHtml(resp.matchedStubId)}</code>
                        </div>` : ''}
                    </div>
                    ${resp.matchedStubId ? `
                    <button type="button" class="btn btn-soft btn-sm py-0 px-2 open-matched-stub-btn" data-stub-id="${escapeHtml(resp.matchedStubId)}" style="font-size: 11.5px;">
                        Open in Editor
                    </button>` : ''}
                </div>
            `
            : '';

        const responseDetailsHtml = matched
            ? `
                ${matchedPanelHtml}
                <div class="row g-3">
                    <div class="col-md-5">
                        <div class="log-detail-label">Response Headers</div>
                        ${renderCodeBox(headersJson ? { text: headersJson, isJson: true, isEmpty: false } : { text: '(empty)', isJson: false, isEmpty: true })}
                    </div>
                    <div class="col-md-7">
                        <div class="log-detail-label">Response Body</div>
                        ${renderCodeBox(formatBodyForViewer(resp.body || ''))}
                    </div>
                </div>
            `
            : '';

        resultBox.classList.remove('hidden');
        resultBox.innerHTML = `
            <div class="d-flex align-items-center justify-content-between flex-wrap gap-2${matched ? ' mb-3 pb-2 border-bottom' : ''}">
                <div class="d-flex align-items-center gap-2 flex-wrap">
                    <span class="sem-badge ${statusBadgeClass}">${escapeHtml(statusLabel)}</span>
                    <span class="small ${matched ? 'text-success fw-medium' : 'text-danger fw-medium'}">${escapeHtml(summaryText)}</span>
                </div>
                <span class="small text-secondary mono">${escapeHtml(latencyDisplay)}</span>
            </div>
            ${responseDetailsHtml}
        `;

        if (state.activeView === 'logs' && (state.globalLogProjectId === '__all__' || proj.id === state.globalLogProjectId)) {
            await loadProjectLogs(state.globalLogProjectId, state.logFilter, state.globalLogStubId).catch(() => {});
            renderLogsView();
        }
    } catch (err) {
        resultBox.classList.remove('hidden');
        resultBox.innerHTML = `
            <div class="d-flex align-items-center gap-2 flex-wrap">
                <span class="sem-badge badge-error">ERROR</span>
                <span class="small text-danger fw-medium">${escapeHtml(err.message)}</span>
            </div>
        `;
    } finally {
        sendBtn.disabled = false;
        sendBtn.textContent = 'Send Request';
    }
}

export function bindPlaygroundEvents({ renderAll }) {
    const playgroundDrawerEl = document.getElementById('playgroundDrawer');
    if (playgroundDrawerEl) {
        playgroundDrawerEl.addEventListener('show.bs.offcanvas', async () => {
            if (!state.playgroundDirty) {
                state.playgroundProjectId = state.activeProjectId || (db.projects[0]?.id ?? null);
            }
            populatePlaygroundProjectSelect();
            if (state.playgroundProjectId) {
                await ensureProjectStubsLoaded(state.playgroundProjectId).catch(() => {});
            }
            populatePlaygroundPresetSelect();
            if (!state.playgroundDirty) {
                syncPlaygroundDefaults(false);
            }
        });
    }

    document.getElementById('playgroundProjectSelect').addEventListener('change', async (e) => {
        state.playgroundProjectId = e.target.value || null;
        if (state.playgroundProjectId) {
            await ensureProjectStubsLoaded(state.playgroundProjectId).catch(() => {});
        }
        populatePlaygroundPresetSelect();
        syncPlaygroundDefaults(true);
    });

    document.getElementById('playgroundPresetSelect').addEventListener('change', (e) => {
        syncPlaygroundDefaults(true, e.target.value);
    });

    document.getElementById('playgroundMethodSelect').addEventListener('change', () => {
        state.playgroundDirty = true;
        updatePlaygroundCurl();
    });
    document.getElementById('playgroundUrlInput').addEventListener('input', () => {
        state.playgroundDirty = true;
        updatePlaygroundCurl();
    });
    document.getElementById('playgroundResetBtn').addEventListener('click', () => {
        syncPlaygroundDefaults(true);
        showToast('Playground reset from mock config');
    });
    document.getElementById('playgroundSendBtn').addEventListener('click', executePlaygroundTest);

    document.getElementById('playgroundAuthTypeSelect').addEventListener('change', () => {
        updatePlaygroundAuthVisibility();
        state.playgroundDirty = true;
        updatePlaygroundCurl();
    });
    [
        'playgroundBearerTokenInput',
        'playgroundBasicUserInput',
        'playgroundBasicPassInput',
        'playgroundApiKeyNameInput',
        'playgroundApiKeyValInput'
    ].forEach(id => {
        document.getElementById(id).addEventListener('input', () => {
            state.playgroundDirty = true;
            updatePlaygroundCurl();
        });
    });

    document.getElementById('addPlaygroundHeaderBtn').addEventListener('click', () => {
        const list = document.getElementById('playgroundHeadersList');
        list.classList.add('mt-2');
        const wrapper = document.createElement('div');
        wrapper.innerHTML = createPlaygroundHeaderRowHtml('', '').trim();
        const row = wrapper.firstElementChild;
        list.appendChild(row);
        row.querySelector('.pg-header-key').focus();
        state.playgroundDirty = true;
        updatePlaygroundCurl();
    });

    const pgHeadersList = document.getElementById('playgroundHeadersList');
    pgHeadersList.addEventListener('input', (e) => {
        if (e.target.classList.contains('pg-header-key') || e.target.classList.contains('pg-header-val')) {
            state.playgroundDirty = true;
            updatePlaygroundCurl();
        }
    });
    pgHeadersList.addEventListener('click', (e) => {
        const removeBtn = e.target.closest('.remove-pg-header-btn');
        if (!removeBtn) return;
        removeBtn.closest('.pg-header-row').remove();
        if (!pgHeadersList.querySelector('.pg-header-row')) {
            pgHeadersList.innerHTML = '';
            pgHeadersList.classList.remove('mt-2');
        }
        state.playgroundDirty = true;
        updatePlaygroundCurl();
    });
    document.getElementById('playgroundBodyInput').addEventListener('input', () => {
        state.playgroundDirty = true;
        updateJsonStatusBadge('playgroundBodyBadge', document.getElementById('playgroundBodyInput').value);
        updatePlaygroundCurl();
    });
    document.getElementById('formatPlaygroundBodyBtn').addEventListener('click', () => {
        formatJsonTextarea('playgroundBodyInput', 'playgroundBodyHighlight', 'playgroundBodyBadge', () => {
            state.playgroundDirty = true;
            updatePlaygroundCurl();
        });
    });

    bindJsonHighlightEvents('playgroundBodyInput', 'playgroundBodyHighlight');

    document.getElementById('copyPlaygroundCurlBtn').addEventListener('click', () => {
        const btn = document.getElementById('copyPlaygroundCurlBtn');
        const curlText = document.getElementById('playgroundCurlPreview').textContent;
        copyTextToClipboard(curlText)
            .then(() => {
                btn.textContent = 'Copied!';
                showToast('cURL command copied');
                setTimeout(() => { btn.textContent = 'Copy cURL'; }, 1500);
            })
            .catch(() => {
                showToast('Unable to copy cURL', true);
            });
    });

    document.getElementById('playgroundResultBox').addEventListener('click', (e) => {
        const openStubBtn = e.target.closest('.open-matched-stub-btn');
        if (openStubBtn) {
            const stubId = openStubBtn.dataset.stubId;
            const stub = db.stubs.find(s => s.id === stubId);
            if (stub) {
                bootstrap.Offcanvas.getOrCreateInstance(document.getElementById('playgroundDrawer')).hide();
                state.activeView = 'projects';
                state.activeProjectId = stub.projectId;
                state.editingStubId = stub.id;
                state.contextLevel = 'mock';
                state.activeWsTab = 'editor';
                renderAll();
            } else {
                showToast('Matched mock not found in current project list', true);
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
}
