import {
    HTTP_STATUS_GROUPS,
    db,
    state,
    isAdmin,
    getCurrentUser,
    getAccessibleProjects,
    getProjectById,
    slugifyProjectName,
    saveLastSelection
} from './state.js';
import {
    escapeHtml,
    showToast,
    openConfirmModal,
    insertAtCursor,
    highlightJson,
    copyTextToClipboard,
    syncJsonHighlight,
    updateJsonStatusBadge,
    formatJsonTextarea,
    bindJsonHighlightEvents
} from './utils.js';
import {
    apiFetch,
    loadProjectStubs,
    loadProjectsAndStubs,
    loadUsers,
    checkPortAvailability
} from './api.js';
import { renderSidebarTree } from './sidebar.js';
import { bindHeaderSuggestions } from './headerSuggestions.js';
import { renderProjectDetail, bindProjectEditorEvents } from './projectEditor.js';
import {
    getQueryParamValPlaceholder,
    createQueryParamRowHtml,
    updateRegexHelperUI,
    updateReqHeadersCountChip,
    createRequestHeaderRowHtml,
    updateReqBodyPatternUI,
    createHeaderRowHtml,
    syncResponseFieldsFromJsonString,
    renderMappingJsonPreview,
    syncFormToJson,
    collectRequestHeaders,
    collectBodyPatterns
} from './mockMapping.js';

export function populateHttpStatusSelect() {
    const select = document.getElementById('mockStatusSelect');
    if (!select) return;
    select.innerHTML = HTTP_STATUS_GROUPS.map(g => `
        <optgroup label="${escapeHtml(g.group)}">
            ${g.items.map(([code, name]) => `<option value="${code}">${escapeHtml(name)} (${code})</option>`).join('')}
        </optgroup>
    `).join('');
}

function setMockStatusSelectValue(statusCode) {
    const select = document.getElementById('mockStatusSelect');
    if (!select) return;
    const codeStr = String(parseInt(statusCode || '200', 10) || 200);
    const exists = [...select.options].some(opt => opt.value === codeStr);
    if (!exists) {
        const customOpt = document.createElement('option');
        customOpt.value = codeStr;
        customOpt.textContent = `CUSTOM (${codeStr})`;
        select.appendChild(customOpt);
    }
    select.value = codeStr;
}

export function ensureValidSelection() {
    const accessible = getAccessibleProjects();
    if (accessible.length === 0) {
        state.activeProjectId = null;
        state.editingStubId = null;
        state.contextLevel = 'project';
        state.logFilter = 'all';
        return;
    }
    if (state.activeProjectId && !accessible.some(p => p.id === state.activeProjectId)) {
        state.activeProjectId = null;
        state.editingStubId = null;
        state.contextLevel = 'project';
        state.activeWsTab = 'detail';
        state.logFilter = 'all';
    }
}

export function renderWorkspace() {
    ensureValidSelection();
    saveLastSelection();
    const accessible = getAccessibleProjects();
    const emptyBox = document.getElementById('emptyProjectWorkspace');
    const activeBox = document.getElementById('activeProjectWorkspace');
    const homeWelcomeBox = document.getElementById('homeWelcomeBox');
    const noProjectsBox = document.getElementById('noProjectsEmptyBox');

    if (!state.activeProjectId || accessible.length === 0) {
        emptyBox.classList.remove('hidden');
        activeBox.classList.add('hidden');
        const hasProjects = accessible.length > 0;
        if (homeWelcomeBox) homeWelcomeBox.classList.toggle('hidden', !hasProjects);
        if (noProjectsBox) noProjectsBox.classList.toggle('hidden', hasProjects);
        if (!hasProjects) {
            const emptyTitle = document.getElementById('emptyProjectTitle');
            if (emptyTitle) {
                emptyTitle.textContent = isAdmin() ? 'No Projects Yet' : 'No Accessible Projects Yet';
            }
            document.getElementById('emptyProjectMsg').textContent = isAdmin()
                ? 'Click "+ New Project" in the sidebar to create your first mock project.'
                : 'No projects are assigned to your account yet. Contact an Admin for access.';
        }
        return;
    }

    emptyBox.classList.add('hidden');
    activeBox.classList.remove('hidden');

    const proj = getProjectById(state.activeProjectId);
    const currentStub = state.editingStubId ? db.stubs.find(s => s.id === state.editingStubId) : null;
    const isProjectCtx = state.contextLevel === 'project';

    document.getElementById('detailProjectMockCount').classList.toggle('hidden', !isProjectCtx);
    document.getElementById('wsHeaderNewMockBtn').classList.toggle('hidden', !isProjectCtx && !currentStub);

    const breadcrumb = document.getElementById('wsBreadcrumb');
    breadcrumb.classList.remove('hidden');
    document.getElementById('breadcrumbProjectBtn').textContent = proj.name;
    const breadcrumbSep = document.getElementById('breadcrumbSep');
    const breadcrumbMockLabel = document.getElementById('breadcrumbMockLabel');
    if (breadcrumbSep) breadcrumbSep.classList.toggle('hidden', isProjectCtx);
    if (breadcrumbMockLabel) {
        breadcrumbMockLabel.classList.toggle('hidden', isProjectCtx);
        if (!isProjectCtx) {
            breadcrumbMockLabel.textContent = currentStub ? currentStub.name : 'New Mock';
        }
    }

    state.activeWsTab = isProjectCtx ? 'detail' : 'editor';

    document.getElementById('wsDetailPane').classList.toggle('hidden', !isProjectCtx);
    document.getElementById('wsEditorPane').classList.toggle('hidden', isProjectCtx);

    renderProjectDetail();
    renderMockEditor();
}

export function renderMockEditor() {
    const proj = getProjectById(state.activeProjectId);
    if (!proj) return;

    const stub = state.editingStubId ? db.stubs.find(s => s.id === state.editingStubId) : null;
    state.syncLock = true;
    try {
        if (stub) {
            document.getElementById('mockNameInput').value = stub.name;
            document.getElementById('mockPriorityInput').value = stub.priority;
            document.getElementById('mockMethodSelect').value = stub.method;
            document.getElementById('mockMatchTypeSelect').value =
                stub.urlMatchType === 'urlPathPattern' ? 'urlPathPattern' : 'urlPath';
            document.getElementById('mockUrlInput').value = stub.urlPattern;
            setMockStatusSelectValue(stub.statusCode);
            document.getElementById('mockDelayInput').value = stub.delayMs;
            document.getElementById('mockEnabledCheckbox').checked = stub.enabled;
            renderMappingJsonPreview(stub.mappingJson);
            syncResponseFieldsFromJsonString(stub.mappingJson);
        } else {
            document.getElementById('mockNameInput').value = 'New Mock Endpoint';
            document.getElementById('mockPriorityInput').value = 1;
            document.getElementById('mockMethodSelect').value = 'GET';
            document.getElementById('mockMatchTypeSelect').value = 'urlPath';
            const defaultSamplePath = `/api/${slugifyProjectName(proj.name)}/sample`;
            document.getElementById('mockUrlInput').value = defaultSamplePath;
            setMockStatusSelectValue(200);
            document.getElementById('mockDelayInput').value = 0;
            document.getElementById('mockEnabledCheckbox').checked = true;
            const defaultJson = JSON.stringify({
                name: 'New Mock Endpoint',
                priority: 1,
                request: { method: 'GET', urlPath: defaultSamplePath },
                response: {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                    jsonBody: { ok: true, service: proj.name }
                }
            }, null, 2);
            renderMappingJsonPreview(defaultJson);
            syncResponseFieldsFromJsonString(defaultJson);
        }
        renderEditorSubTabs();
        state.urlInputTouched = false;
        const regexTestInput = document.getElementById('regexTestPathInput');
        if (regexTestInput) regexTestInput.value = '';
        updateRegexHelperUI();
        updateMockProjectInactiveBanner();
        updateRespBodyActiveDot();
        document.getElementById('mockFormError').classList.add('hidden');
    } finally {
        state.syncLock = false;
    }
}

function updateRespBodyActiveDot() {
    const textarea = document.getElementById('mockResponseBodyTextarea');
    const dot = document.getElementById('respBodyActiveDot');
    if (dot && textarea) {
        dot.classList.toggle('hidden', !textarea.value.trim());
    }
    const badge = document.getElementById('bodyModeBadge');
    if (badge && textarea) {
        const trimmed = textarea.value.trim();
        const lower = trimmed.toLowerCase();
        if (badge.textContent === 'Plain Text') {
            if (lower.startsWith('<!doctype html') || lower.startsWith('<html')) {
                badge.textContent = 'HTML';
            } else if (lower.startsWith('<')) {
                badge.textContent = 'XML';
            } else if (lower.startsWith('{') || lower.startsWith('[')) {
                badge.textContent = 'Invalid JSON';
            }
        } else if (badge.textContent === 'Dynamic Template' && (lower.startsWith('{') || lower.startsWith('['))) {
            const sanitized = trimmed.replace(/\{\{\s*randomInt\b[^}]*\}\}/g, '0');
            try {
                JSON.parse(sanitized);
            } catch (_) {
                badge.textContent = 'Invalid JSON';
            }
        }
    }
    const formatBtn = document.getElementById('formatBodyJsonBtn');
    if (formatBtn && badge) {
        const isNonJson = ['HTML', 'XML', 'Plain Text', 'Invalid JSON'].includes(badge.textContent);
        formatBtn.classList.toggle('hidden', isNonJson);
    }
}

function updateMockProjectInactiveBanner() {
    const proj = getProjectById(state.activeProjectId);
    const banner = document.getElementById('mockProjectInactiveBanner');
    const label = document.getElementById('mockInactiveProjLabel');
    const pausedHint = document.getElementById('mockPausedHint');
    const mockEnabled = document.getElementById('mockEnabledCheckbox').checked;
    if (!banner || !proj) return;
    const isStopped = !proj.enabled || !proj.running;
    if (label) label.textContent = `${proj.name} (:${proj.port})`;
    banner.classList.toggle('hidden', !isStopped);
    if (pausedHint) pausedHint.classList.toggle('hidden', !(isStopped && mockEnabled));
}

function renderEditorSubTabs() {
    document.querySelectorAll('[data-editor-tab]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.editorTab === state.activeEditorTab);
    });
    document.getElementById('editorParamsPane').classList.toggle('hidden', state.activeEditorTab !== 'params');
    document.getElementById('editorReqHeadersPane').classList.toggle('hidden', state.activeEditorTab !== 'reqHeaders');
    document.getElementById('editorReqBodyPane').classList.toggle('hidden', state.activeEditorTab !== 'reqBody');
    document.getElementById('editorBodyPane').classList.toggle('hidden', state.activeEditorTab !== 'body');
    document.getElementById('editorHeadersPane').classList.toggle('hidden', state.activeEditorTab !== 'headers');
}

export function bindEditorEvents({ renderAll }) {
    function openProjectContext() {
        state.editingStubId = null;
        state.contextLevel = 'project';
        state.activeWsTab = 'detail';
        state.logFilter = 'all';
        renderSidebarTree();
        renderWorkspace();
    }

    function openNewMockContext() {
        state.editingStubId = null;
        state.contextLevel = 'mock';
        state.activeWsTab = 'editor';
        state.logFilter = 'all';
        const proj = getProjectById(state.activeProjectId);
        if (proj) proj.expanded = true;
        renderSidebarTree();
        renderWorkspace();
        document.getElementById('mockNameInput').focus();
    }

    document.getElementById('breadcrumbProjectBtn').addEventListener('click', openProjectContext);
    document.getElementById('wsHeaderNewMockBtn').addEventListener('click', openNewMockContext);

    const detailPortInput = document.getElementById('detailProjectPortInput');
    const detailPortCheckResult = document.getElementById('detailPortCheckResult');
    detailPortInput.addEventListener('input', () => {
        detailPortCheckResult.className = 'alert py-2 px-3 mt-2 mb-0 small hidden';
        detailPortCheckResult.textContent = '';
    });

    document.getElementById('detailTestPortBtn').addEventListener('click', async () => {
        const port = parseInt(detailPortInput.value, 10);
        try {
            const result = await checkPortAvailability(port, state.activeProjectId);
            detailPortCheckResult.textContent = result.message;
            detailPortCheckResult.className = `alert py-2 px-3 mt-2 mb-0 small ${result.available ? 'alert-coffee-ok' : 'alert-coffee-err'}`;
        } catch (err) {
            detailPortCheckResult.textContent = err.message;
            detailPortCheckResult.className = 'alert py-2 px-3 mt-2 mb-0 small alert-coffee-err';
        }
    });

    document.getElementById('detailProjectForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!isAdmin()) return;
        const proj = getProjectById(state.activeProjectId);
        if (!proj) return;

        const errBox = document.getElementById('detailProjectError');
        errBox.classList.add('hidden');

        const newName = document.getElementById('detailProjectNameInput').value.trim();
        const newPort = parseInt(detailPortInput.value, 10);
        const newDesc = document.getElementById('detailProjectDescInput').value.trim();
        const newEnabled = document.getElementById('detailProjectEnabledInput').checked;

        if (!newName || !newPort) {
            errBox.textContent = 'Project and Port are required.';
            errBox.classList.remove('hidden');
            return;
        }

        try {
            const updated = await apiFetch(`/projects/${proj.id}`, {
                method: 'PUT',
                body: JSON.stringify({
                    name: newName,
                    port: newPort,
                    description: newDesc,
                    enabled: newEnabled
                })
            });
            await loadProjectsAndStubs();
            renderAll();
            showToast(`Project "${updated.name}" (:${updated.port}) saved`);
        } catch (err) {
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
        }
    });

    [
        'mockNameInput',
        'mockPriorityInput',
        'mockMethodSelect',
        'mockMatchTypeSelect',
        'mockUrlInput',
        'mockStatusSelect',
        'mockDelayInput'
    ].forEach(id => {
        const elem = document.getElementById(id);
        elem.addEventListener('input', syncFormToJson);
        elem.addEventListener('change', syncFormToJson);
    });

    document.getElementById('mockResponseBodyTextarea').addEventListener('input', () => {
        updateRespBodyActiveDot();
        syncFormToJson();
    });

    bindHeaderSuggestions();
    document.getElementById('mockEnabledCheckbox').addEventListener('change', updateMockProjectInactiveBanner);
    document.getElementById('goToProjectSettingsFromMockBtn').addEventListener('click', () => {
        state.contextLevel = 'project';
        state.editingStubId = null;
        state.activeWsTab = 'detail';
        renderSidebarTree();
        renderWorkspace();
    });

    const mockUrlInput = document.getElementById('mockUrlInput');
    ['focus', 'click', 'keyup', 'input'].forEach(evt => {
        mockUrlInput.addEventListener(evt, () => {
            state.urlInputTouched = true;
        });
    });
    mockUrlInput.addEventListener('input', updateRegexHelperUI);
    document.getElementById('mockMatchTypeSelect').addEventListener('change', updateRegexHelperUI);
    document.getElementById('regexTestPathInput').addEventListener('input', updateRegexHelperUI);

    document.querySelectorAll('.regex-chip-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const snippet = btn.dataset.regex;
            if (!state.urlInputTouched) {
                const end = mockUrlInput.value.length;
                mockUrlInput.selectionStart = end;
                mockUrlInput.selectionEnd = end;
                state.urlInputTouched = true;
            }
            insertAtCursor(mockUrlInput, snippet);
            updateRegexHelperUI();
            syncFormToJson();
        });
    });

    document.querySelectorAll('[data-editor-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.activeEditorTab = btn.dataset.editorTab;
            renderEditorSubTabs();
        });
    });

    bindJsonHighlightEvents('mockResponseBodyTextarea', 'mockResponseBodyHighlight');
    bindJsonHighlightEvents(
        'reqBodyPatternTextarea',
        'reqBodyPatternHighlight',
        () => document.getElementById('reqBodyMatchTypeSelect').value === 'equalToJson'
    );

    document.getElementById('formatBodyJsonBtn').addEventListener('click', () => {
        const bodyTextarea = document.getElementById('mockResponseBodyTextarea');
        const raw = bodyTextarea.value.trim();
        if (!raw) return;
        try {
            bodyTextarea.value = JSON.stringify(JSON.parse(raw), null, 2);
            syncFormToJson();
        } catch (_) {
            showToast('Body contains dynamic template or is not strict static JSON', true);
        }
    });

    function addQueryParamRow(defaultKey = '', defaultOp = 'equalTo', defaultValue = '') {
        const list = document.getElementById('queryParamsList');
        if (!list.querySelector('.query-param-row')) {
            list.innerHTML = '';
        }
        const wrapper = document.createElement('div');
        wrapper.innerHTML = createQueryParamRowHtml(defaultKey, defaultOp, defaultValue).trim();
        const row = wrapper.firstElementChild;
        list.appendChild(row);
        return row;
    }

    document.getElementById('addQueryParamBtn').addEventListener('click', () => {
        const row = addQueryParamRow('', 'equalTo', '');
        row.querySelector('.qp-key').focus();
        syncFormToJson();
    });

    const queryParamsList = document.getElementById('queryParamsList');
    queryParamsList.addEventListener('input', (e) => {
        if (e.target.classList.contains('qp-key') || e.target.classList.contains('qp-val')) {
            syncFormToJson();
        }
    });
    queryParamsList.addEventListener('change', (e) => {
        if (e.target.classList.contains('qp-op')) {
            const row = e.target.closest('.query-param-row');
            const valInput = row.querySelector('.qp-val');
            const isAbsent = e.target.value === 'absent';
            valInput.disabled = isAbsent;
            valInput.placeholder = getQueryParamValPlaceholder(e.target.value);
            if (isAbsent) valInput.value = '';
            syncFormToJson();
        }
    });
    queryParamsList.addEventListener('click', (e) => {
        const removeBtn = e.target.closest('.remove-qp-btn');
        if (!removeBtn) return;
        removeBtn.closest('.query-param-row').remove();
        if (!queryParamsList.querySelector('.query-param-row')) {
            queryParamsList.innerHTML = `<div class="small text-muted py-2">No query parameters. Click <strong>+ Add Param</strong> to match query strings.</div>`;
        }
        syncFormToJson();
    });

    function addRequestHeaderRow(defaultKey = '', defaultOp = 'equalTo', defaultValue = '') {
        const list = document.getElementById('requestHeadersList');
        if (!list.querySelector('.req-header-row')) {
            list.innerHTML = '';
        }
        const wrapper = document.createElement('div');
        wrapper.innerHTML = createRequestHeaderRowHtml(defaultKey, defaultOp, defaultValue).trim();
        const row = wrapper.firstElementChild;
        list.appendChild(row);
        return row;
    }

    document.getElementById('addReqHeaderBtn').addEventListener('click', () => {
        const row = addRequestHeaderRow('', 'equalTo', '');
        row.querySelector('.rh-key').focus();
        syncFormToJson();
    });

    document.getElementById('authPresetMenu').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-auth-preset]');
        if (!btn) return;
        const preset = btn.dataset.authPreset;
        if (preset === 'basic-auth') {
            document.getElementById('basicAuthBox').classList.remove('hidden');
            const userEl = document.getElementById('basicAuthUsernameInput');
            const passEl = document.getElementById('basicAuthPasswordInput');
            if (!userEl.value) userEl.value = 'user';
            if (!passEl.value) passEl.value = 'secret';
            userEl.focus();
            syncFormToJson();
            return;
        }
        if (preset === 'bearer-exact') {
            const row = addRequestHeaderRow('Authorization', 'equalTo', 'Bearer my-secret-token');
            row.querySelector('.rh-val').focus();
        } else if (preset === 'bearer-regex') {
            const row = addRequestHeaderRow('Authorization', 'matches', '^Bearer\\s+.+$');
            row.querySelector('.rh-val').focus();
        } else if (preset === 'api-key') {
            const row = addRequestHeaderRow('X-Api-Key', 'equalTo', 'my-api-key');
            row.querySelector('.rh-val').focus();
        }
        syncFormToJson();
    });

    document.getElementById('basicAuthUsernameInput').addEventListener('input', syncFormToJson);
    document.getElementById('basicAuthPasswordInput').addEventListener('input', syncFormToJson);
    document.getElementById('removeBasicAuthBtn').addEventListener('click', () => {
        syncBasicAuthBox(null);
        syncFormToJson();
    });

    const reqHeadersList = document.getElementById('requestHeadersList');
    reqHeadersList.addEventListener('input', (e) => {
        if (e.target.classList.contains('rh-key') || e.target.classList.contains('rh-val')) {
            syncFormToJson();
        }
    });
    reqHeadersList.addEventListener('change', (e) => {
        if (e.target.classList.contains('rh-op')) {
            const row = e.target.closest('.req-header-row');
            const valInput = row.querySelector('.rh-val');
            const isAbsent = e.target.value === 'absent';
            valInput.disabled = isAbsent;
            valInput.placeholder = getQueryParamValPlaceholder(e.target.value);
            if (isAbsent) valInput.value = '';
            syncFormToJson();
        }
    });
    reqHeadersList.addEventListener('click', (e) => {
        const removeBtn = e.target.closest('.remove-rh-btn');
        if (!removeBtn) return;
        removeBtn.closest('.req-header-row').remove();
        if (!reqHeadersList.querySelector('.req-header-row')) {
            reqHeadersList.innerHTML = `<div class="small text-muted py-2">No request headers. Click <strong>+ Auth Preset</strong> or <strong>+ Add Header</strong> to match incoming headers.</div>`;
        }
        syncFormToJson();
    });

    document.getElementById('reqBodyMatchTypeSelect').addEventListener('change', (e) => {
        const op = e.target.value;
        updateReqBodyPatternUI(op);
        if (op !== 'none') {
            document.getElementById('reqBodyPatternTextarea').focus();
        }
        syncFormToJson();
    });

    document.getElementById('reqBodyPatternTextarea').addEventListener('input', syncFormToJson);
    document.getElementById('formatReqBodyJsonBtn').addEventListener('click', () => {
        formatJsonTextarea('reqBodyPatternTextarea', 'reqBodyPatternHighlight', 'reqBodyJsonBadge', syncFormToJson);
    });

    function addResponseHeaderRow(defaultKey = '', defaultValue = '') {
        const list = document.getElementById('responseHeadersList');
        if (!list.querySelector('.resp-header-row')) {
            list.innerHTML = '';
        }
        const wrapper = document.createElement('div');
        wrapper.innerHTML = createHeaderRowHtml(defaultKey, defaultValue).trim();
        const row = wrapper.firstElementChild;
        list.appendChild(row);
        return row;
    }

    document.getElementById('addRespHeaderBtn').addEventListener('click', () => {
        const row = addResponseHeaderRow('', '');
        row.querySelector('.resp-header-key').focus();
        syncFormToJson();
    });

    const headersList = document.getElementById('responseHeadersList');
    headersList.addEventListener('focusin', (e) => {
        if (e.target.classList.contains('resp-header-val')) {
            state.lastFocusedHeaderValueInput = e.target;
        }
    });
    headersList.addEventListener('input', (e) => {
        if (e.target.classList.contains('resp-header-key') || e.target.classList.contains('resp-header-val')) {
            syncFormToJson();
        }
    });
    headersList.addEventListener('click', (e) => {
        const removeBtn = e.target.closest('.remove-header-btn');
        if (!removeBtn) return;
        removeBtn.closest('.resp-header-row').remove();
        if (!headersList.querySelector('.resp-header-row')) {
            headersList.innerHTML = `<div class="small text-muted py-2">No response headers. Click <strong>+ Add Header</strong> to add one.</div>`;
        }
        syncFormToJson();
    });

    document.querySelectorAll('.dynamic-insert-menu').forEach(menu => {
        menu.addEventListener('click', (e) => {
            const item = e.target.closest('[data-snippet]');
            if (!item) return;
            const snippet = item.dataset.snippet;
            if (menu.dataset.target === 'body') {
                const bodyTextarea = document.getElementById('mockResponseBodyTextarea');
                insertAtCursor(bodyTextarea, snippet);
                syncFormToJson();
            } else {
                let targetInput = state.lastFocusedHeaderValueInput;
                if (!targetInput || !document.body.contains(targetInput)) {
                    targetInput = headersList.querySelector('.resp-header-val');
                }
                if (!targetInput) {
                    const newRow = addResponseHeaderRow('X-Custom-Header', '');
                    targetInput = newRow.querySelector('.resp-header-val');
                }
                state.lastFocusedHeaderValueInput = targetInput;
                insertAtCursor(targetInput, snippet);
                syncFormToJson();
            }
        });
    });

    document.getElementById('openMappingJsonModalBtn').addEventListener('click', syncFormToJson);

    document.getElementById('copyMappingJsonBtn').addEventListener('click', () => {
        syncFormToJson();
        const btn = document.getElementById('copyMappingJsonBtn');
        copyTextToClipboard(state.currentMappingJson || '{}')
            .then(() => {
                btn.textContent = 'Copied!';
                btn.classList.add('copied');
                showToast('Mapping JSON copied to clipboard');
                setTimeout(() => {
                    btn.textContent = 'Copy';
                    btn.classList.remove('copied');
                }, 1500);
            })
            .catch(() => {
                showToast('Unable to copy Mapping JSON', true);
            });
    });

    document.getElementById('mockForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('mockFormError');
        errBox.classList.add('hidden');

        const projectId = state.activeProjectId;
        const name = document.getElementById('mockNameInput').value.trim();
        const urlPattern = document.getElementById('mockUrlInput').value.trim();

        if (!name || !urlPattern) {
            errBox.textContent = 'Mock Name and Endpoint URL are required.';
            errBox.classList.remove('hidden');
            return;
        }
        if (db.stubs.some(s =>
            s.projectId === projectId &&
            s.id !== state.editingStubId &&
            (s.name || '').trim().toLowerCase() === name.toLowerCase()
        )) {
            errBox.textContent = `Mock name "${name}" already exists in this project.`;
            errBox.classList.remove('hidden');
            return;
        }

        const rawRespBody = (document.getElementById('mockResponseBodyTextarea').value || '').trim();
        if (rawRespBody.startsWith('{') || rawRespBody.startsWith('[')) {
            const sanitizedRespBody = rawRespBody.replace(/\{\{\s*randomInt\b[^}]*\}\}/g, '0');
            try {
                JSON.parse(sanitizedRespBody);
            } catch (_) {
                errBox.textContent = 'Response Body has invalid JSON syntax.';
                errBox.classList.remove('hidden');
                errBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                return;
            }
        }

        syncFormToJson();
        const parsed = JSON.parse(state.currentMappingJson || '{}');

        const payload = {
            name,
            priority: Math.max(1, parseInt(document.getElementById('mockPriorityInput').value || '1', 10)),
            method: document.getElementById('mockMethodSelect').value,
            urlMatchType: document.getElementById('mockMatchTypeSelect').value,
            urlPattern,
            statusCode: parseInt(document.getElementById('mockStatusSelect').value || '200', 10) || 200,
            delayMs: Math.max(0, parseInt(document.getElementById('mockDelayInput').value || '0', 10) || 0),
            enabled: document.getElementById('mockEnabledCheckbox').checked,
            mappingJson: JSON.stringify(parsed, null, 2)
        };

        try {
            if (state.editingStubId) {
                await apiFetch(`/projects/${projectId}/stubs/${state.editingStubId}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
                showToast(`Mock "${payload.name}" updated`);
            } else {
                const created = await apiFetch(`/projects/${projectId}/stubs`, {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                state.editingStubId = created.id;
                showToast(`Mock "${payload.name}" added`);
            }

            await loadProjectStubs(projectId);
            state.activeProjectId = projectId;
            state.contextLevel = 'mock';
            state.logFilter = 'mock';
            const proj = getProjectById(projectId);
            if (proj) proj.expanded = true;
            renderSidebarTree();
            renderWorkspace();
        } catch (err) {
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
        }
    });
}
