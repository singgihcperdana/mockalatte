import {
    HTTP_STATUS_GROUPS,
    HEADER_NAME_SUGGESTIONS,
    CONTENT_TYPE_VALUE_SUGGESTIONS,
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

export function renderProjectDetail() {
    const proj = getProjectById(state.activeProjectId);
    if (!proj) return;

    const stubsLoaded = state.loadedStubProjects.has(proj.id);
    const stubCount = stubsLoaded ? db.stubs.filter(s => s.projectId === proj.id).length : (proj.totalMockCount ?? 0);
    const activeStubCount = stubsLoaded ? db.stubs.filter(s => s.projectId === proj.id && s.enabled).length : (proj.activeMockCount ?? 0);

    document.getElementById('detailProjectMockCount').textContent = `${activeStubCount}/${stubCount} Active Mocks`;

    const nameInput = document.getElementById('detailProjectNameInput');
    const portInput = document.getElementById('detailProjectPortInput');
    const descInput = document.getElementById('detailProjectDescInput');
    const enabledInput = document.getElementById('detailProjectEnabledInput');

    nameInput.value = proj.name;
    portInput.value = proj.port;
    descInput.value = proj.description || '';
    enabledInput.checked = proj.enabled;

    const admin = isAdmin();
    nameInput.disabled = !admin;
    portInput.disabled = !admin;
    descInput.disabled = !admin;
    enabledInput.disabled = !admin;
    document.getElementById('detailTestPortBtn').classList.toggle('hidden', !admin);
    document.getElementById('adminProjectActions').classList.toggle('hidden', !admin);
    document.getElementById('detailProjectError').classList.add('hidden');
    document.getElementById('detailPortCheckResult').className = 'alert hidden';

    if (admin) {
        if (!state.usersLoaded) {
            document.getElementById('detailAssignedUsersRow').innerHTML =
                `<span class="small text-secondary">Open <strong>Users &amp; Project Access</strong> to view or edit assigned team members.</span>`;
        } else {
            const assignedUsers = db.users.filter(u => u.role === 'ADMIN' || u.projectIds.includes(proj.id));
            document.getElementById('detailAssignedUsersRow').innerHTML = assignedUsers.map(u => `
                <span class="user-chip">
                    ${escapeHtml(u.username)}
                    <span class="role-tag ${u.role === 'ADMIN' ? 'admin' : 'user'}">${u.role}</span>
                </span>
            `).join('');
        }
    } else {
        const me = getCurrentUser();
        document.getElementById('detailAssignedUsersRow').innerHTML = `
            <span class="user-chip">
                ${escapeHtml(me.username)}
                <span class="role-tag user">${escapeHtml(me.role)}</span>
            </span>
        `;
    }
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

function getQueryParamValPlaceholder(op) {
    if (op === 'absent') return '(must be absent)';
    if (op === 'matches' || op === 'doesNotMatch') return 'regex e.g. ^[0-9]+$';
    return 'value';
}

function createQueryParamRowHtml(key = '', op = 'equalTo', value = '') {
    const isAbsent = op === 'absent';
    return `
        <div class="row g-2 align-items-center query-param-row">
            <div class="col-sm-4">
                <input type="text" class="form-control form-control-sm mono qp-key" placeholder="paramName" value="${escapeHtml(key)}">
            </div>
            <div class="col-sm-3">
                <select class="form-select form-select-sm qp-op">
                    <option value="equalTo"${op === 'equalTo' ? ' selected' : ''}>equalTo</option>
                    <option value="contains"${op === 'contains' ? ' selected' : ''}>contains</option>
                    <option value="matches"${op === 'matches' ? ' selected' : ''}>matches (regex)</option>
                    <option value="doesNotMatch"${op === 'doesNotMatch' ? ' selected' : ''}>doesNotMatch</option>
                    <option value="absent"${isAbsent ? ' selected' : ''}>absent</option>
                </select>
            </div>
            <div class="col-sm-4">
                <input type="text" class="form-control form-control-sm mono qp-val" placeholder="${getQueryParamValPlaceholder(op)}" value="${escapeHtml(isAbsent ? '' : value)}"${isAbsent ? ' disabled' : ''}>
            </div>
            <div class="col-sm-1 text-end">
                <button type="button" class="btn btn-outline-danger btn-sm py-1 px-2 remove-qp-btn" title="Remove param">&times;</button>
            </div>
        </div>
    `;
}

function renderQueryParamsRows(queryParamsObj) {
    const list = document.getElementById('queryParamsList');
    const entries = queryParamsObj && typeof queryParamsObj === 'object' ? Object.entries(queryParamsObj) : [];
    document.getElementById('queryParamsCountChip').textContent = String(entries.length);

    if (entries.length === 0) {
        list.innerHTML = `<div class="small text-muted py-2">No query parameters. Click <strong>+ Add Param</strong> to match query strings.</div>`;
        return;
    }

    const supportedOps = ['equalTo', 'contains', 'matches', 'doesNotMatch', 'absent'];
    list.innerHTML = entries.map(([key, spec]) => {
        let op = 'equalTo';
        let val = '';
        if (spec && typeof spec === 'object') {
            const foundOp = supportedOps.find(candidate => spec[candidate] !== undefined);
            if (foundOp) {
                op = foundOp;
                val = foundOp === 'absent' ? '' : String(spec[foundOp] ?? '');
            }
        }
        return createQueryParamRowHtml(key, op, val);
    }).join('');
}

function updateRegexHelperUI() {
    const matchType = document.getElementById('mockMatchTypeSelect').value;
    const isRegex = matchType === 'urlPathPattern';
    const urlInput = document.getElementById('mockUrlInput');
    const box = document.getElementById('regexHelperBox');
    if (!box) return;

    box.classList.toggle('hidden', !isRegex);
    urlInput.placeholder = isRegex ? '/api/v1/products/[0-9]+' : '/api/v1/products';
    if (!isRegex) return;

    const testInput = document.getElementById('regexTestPathInput');
    const badge = document.getElementById('regexTestBadge');
    const pattern = urlInput.value.trim();
    const sample = testInput.value;

    if (!pattern) {
        badge.textContent = 'Enter a pattern above';
        badge.className = 'sem-badge badge-muted';
        return;
    }
    try {
        const re = new RegExp(`^(?:${pattern})$`);
        if (!sample) {
            badge.textContent = 'Type a sample path';
            badge.className = 'sem-badge badge-muted';
        } else if (re.test(sample)) {
            badge.textContent = 'Match';
            badge.className = 'sem-badge badge-ok';
        } else {
            badge.textContent = 'No match';
            badge.className = 'sem-badge badge-error';
        }
    } catch (_) {
        badge.textContent = 'Invalid regex';
        badge.className = 'sem-badge badge-error';
    }
}

function collectQueryParams() {
    const rows = document.querySelectorAll('#queryParamsList .query-param-row');
    const params = {};
    let count = 0;
    rows.forEach(row => {
        const key = row.querySelector('.qp-key').value.trim();
        const op = row.querySelector('.qp-op').value;
        const val = row.querySelector('.qp-val').value;
        if (key) {
            params[key] = op === 'absent' ? { absent: true } : { [op]: val };
            count++;
        }
    });
    document.getElementById('queryParamsCountChip').textContent = String(count);
    return params;
}

function isBasicAuthActive() {
    const box = document.getElementById('basicAuthBox');
    return Boolean(box && !box.classList.contains('hidden'));
}

function updateReqHeadersCountChip(headerCount) {
    const chip = document.getElementById('reqHeadersCountChip');
    if (chip) {
        chip.textContent = String(headerCount + (isBasicAuthActive() ? 1 : 0));
    }
}

function syncBasicAuthBox(basicAuthObj) {
    const box = document.getElementById('basicAuthBox');
    const userEl = document.getElementById('basicAuthUsernameInput');
    const passEl = document.getElementById('basicAuthPasswordInput');
    if (!box || !userEl || !passEl) return;

    if (basicAuthObj && typeof basicAuthObj === 'object') {
        box.classList.remove('hidden');
        userEl.value = basicAuthObj.username !== undefined ? String(basicAuthObj.username) : '';
        passEl.value = basicAuthObj.password !== undefined ? String(basicAuthObj.password) : '';
    } else {
        box.classList.add('hidden');
        userEl.value = '';
        passEl.value = '';
    }
}

function createRequestHeaderRowHtml(key = '', op = 'equalTo', value = '') {
    const isAbsent = op === 'absent';
    return `
        <div class="row g-2 align-items-center req-header-row">
            <div class="col-sm-4">
                <input type="text" class="form-control form-control-sm mono rh-key" placeholder="Header-Name (e.g. Authorization)" value="${escapeHtml(key)}">
            </div>
            <div class="col-sm-3">
                <select class="form-select form-select-sm rh-op">
                    <option value="equalTo"${op === 'equalTo' ? ' selected' : ''}>equalTo</option>
                    <option value="contains"${op === 'contains' ? ' selected' : ''}>contains</option>
                    <option value="matches"${op === 'matches' ? ' selected' : ''}>matches (regex)</option>
                    <option value="doesNotMatch"${op === 'doesNotMatch' ? ' selected' : ''}>doesNotMatch</option>
                    <option value="absent"${isAbsent ? ' selected' : ''}>absent</option>
                </select>
            </div>
            <div class="col-sm-4">
                <input type="text" class="form-control form-control-sm mono rh-val" placeholder="${getQueryParamValPlaceholder(op)}" value="${escapeHtml(isAbsent ? '' : value)}"${isAbsent ? ' disabled' : ''}>
            </div>
            <div class="col-sm-1 text-end">
                <button type="button" class="btn btn-outline-danger btn-sm py-1 px-2 remove-rh-btn" title="Remove header">&times;</button>
            </div>
        </div>
    `;
}

function renderRequestHeadersRows(headersObj) {
    const list = document.getElementById('requestHeadersList');
    const entries = headersObj && typeof headersObj === 'object' ? Object.entries(headersObj) : [];
    updateReqHeadersCountChip(entries.length);

    if (entries.length === 0) {
        list.innerHTML = `<div class="small text-muted py-2">No request headers. Click <strong>+ Auth Preset</strong> or <strong>+ Add Header</strong> to match incoming headers.</div>`;
        return;
    }

    const supportedOps = ['equalTo', 'contains', 'matches', 'doesNotMatch', 'absent'];
    list.innerHTML = entries.map(([key, spec]) => {
        let op = 'equalTo';
        let val = '';
        if (spec && typeof spec === 'object') {
            const foundOp = supportedOps.find(candidate => spec[candidate] !== undefined);
            if (foundOp) {
                op = foundOp;
                val = foundOp === 'absent' ? '' : String(spec[foundOp] ?? '');
            }
        }
        return createRequestHeaderRowHtml(key, op, val);
    }).join('');
}

function collectRequestHeaders() {
    const rows = document.querySelectorAll('#requestHeadersList .req-header-row');
    const headers = {};
    let count = 0;
    rows.forEach(row => {
        const key = row.querySelector('.rh-key').value.trim();
        const op = row.querySelector('.rh-op').value;
        const val = row.querySelector('.rh-val').value;
        if (key) {
            headers[key] = op === 'absent' ? { absent: true } : { [op]: val };
            count++;
        }
    });
    updateReqHeadersCountChip(count);
    return headers;
}

function getBodyPatternPlaceholder(op) {
    if (op === 'matchesJsonPath') return '$[?(@.amount <= 0)] or $.user.id';
    if (op === 'equalToJson') return '{"amount": 10000}';
    if (op === 'matches' || op === 'doesNotMatch') return 'regex e.g. .*"status"\\s*:\\s*"FAILED".*';
    return 'substring e.g. FAILED';
}

function updateReqBodyPatternUI(op) {
    const isNone = !op || op === 'none';
    const isJsonMode = op === 'equalToJson';
    const wrap = document.getElementById('reqBodyPatternWrap');
    const textarea = document.getElementById('reqBodyPatternTextarea');
    const hint = document.getElementById('reqBodyPatternEmptyHint');
    const toolbar = document.getElementById('reqBodyJsonToolbar');
    if (hint) hint.classList.toggle('hidden', !isNone);
    if (wrap) wrap.classList.toggle('hidden', isNone);
    if (toolbar) toolbar.classList.toggle('hidden', !isJsonMode);
    if (textarea) {
        textarea.placeholder = getBodyPatternPlaceholder(op);
        syncJsonHighlight('reqBodyPatternTextarea', 'reqBodyPatternHighlight', isJsonMode);
        if (isJsonMode) updateJsonStatusBadge('reqBodyJsonBadge', textarea.value);
    }
}

function renderBodyPatternsRows(patternsArr) {
    const select = document.getElementById('reqBodyMatchTypeSelect');
    const textarea = document.getElementById('reqBodyPatternTextarea');
    const items = Array.isArray(patternsArr) ? patternsArr : [];
    const supportedOps = ['matchesJsonPath', 'equalToJson', 'contains', 'matches', 'doesNotMatch'];

    let op = 'none';
    let val = '';
    if (items.length > 0 && items[0] && typeof items[0] === 'object') {
        const foundOp = supportedOps.find(candidate => items[0][candidate] !== undefined);
        if (foundOp) {
            op = foundOp;
            val = typeof items[0][foundOp] === 'object' ? JSON.stringify(items[0][foundOp], null, 2) : String(items[0][foundOp] ?? '');
        }
    }

    if (select) select.value = op;
    if (textarea) textarea.value = val;
    updateReqBodyPatternUI(op);
    const dot = document.getElementById('reqBodyActiveDot');
    if (dot) dot.classList.toggle('hidden', !(op !== 'none' && val.trim()));
}

function collectBodyPatterns() {
    const select = document.getElementById('reqBodyMatchTypeSelect');
    const textarea = document.getElementById('reqBodyPatternTextarea');
    const op = select ? select.value : 'none';
    const val = textarea ? textarea.value : '';
    const active = op !== 'none' && val.trim().length > 0;
    const dot = document.getElementById('reqBodyActiveDot');
    if (dot) dot.classList.toggle('hidden', !active);
    return active ? [{ [op]: val }] : [];
}

function createHeaderRowHtml(key = '', value = '') {
    return `
        <div class="row g-2 align-items-center resp-header-row">
            <div class="col-sm-4">
                <input type="text" class="form-control form-control-sm mono resp-header-key" placeholder="Header-Name" value="${escapeHtml(key)}">
            </div>
            <div class="col-sm-7">
                <input type="text" class="form-control form-control-sm mono resp-header-val" placeholder="Value or {{randomValue type='UUID'}}" value="${escapeHtml(value)}">
            </div>
            <div class="col-sm-1 text-end">
                <button type="button" class="btn btn-outline-danger btn-sm py-1 px-2 remove-header-btn" title="Remove header">&times;</button>
            </div>
        </div>
    `;
}

function renderResponseHeadersRows(headersObj) {
    const list = document.getElementById('responseHeadersList');
    const entries = headersObj && typeof headersObj === 'object' ? Object.entries(headersObj) : [];
    document.getElementById('respHeadersCountChip').textContent = String(entries.length);
    state.lastFocusedHeaderValueInput = null;

    if (entries.length === 0) {
        list.innerHTML = `<div class="small text-muted py-2">No response headers. Click <strong>+ Add Header</strong> to add one.</div>`;
        return;
    }

    list.innerHTML = entries.map(([key, val]) => createHeaderRowHtml(key, val)).join('');
}

function collectResponseHeaders() {
    const rows = document.querySelectorAll('#responseHeadersList .resp-header-row');
    const headers = {};
    let count = 0;
    rows.forEach(row => {
        const key = row.querySelector('.resp-header-key').value.trim();
        const val = row.querySelector('.resp-header-val').value;
        if (key) {
            headers[key] = val;
            count++;
        }
    });
    document.getElementById('respHeadersCountChip').textContent = String(count);
    return headers;
}

function updateBodyModeBadge(rawBody) {
    const badge = document.getElementById('bodyModeBadge');
    const trimmed = (rawBody || '').trim();
    if (!trimmed) {
        badge.textContent = 'Empty';
        badge.className = 'sem-badge badge-muted';
    } else if (trimmed.includes('{{')) {
        badge.textContent = 'Dynamic Template';
        badge.className = 'sem-badge badge-warn';
    } else {
        try {
            JSON.parse(trimmed);
            badge.textContent = 'Static JSON';
            badge.className = 'sem-badge badge-ok';
        } catch (_) {
            badge.textContent = 'Plain Text';
            badge.className = 'sem-badge badge-muted';
        }
    }
}

function syncResponseFieldsFromJsonString(jsonStr) {
    try {
        const obj = JSON.parse(jsonStr);
        const req = (obj && obj.request && typeof obj.request === 'object') ? obj.request : {};
        renderQueryParamsRows(req.queryParameters || {});
        syncBasicAuthBox(req.basicAuthCredentials || null);
        renderRequestHeadersRows(req.headers || {});
        renderBodyPatternsRows(req.bodyPatterns || []);
        const resp = (obj && obj.response && typeof obj.response === 'object') ? obj.response : {};
        renderResponseHeadersRows(resp.headers || {});
        let bodyText = '';
        if (resp.jsonBody !== undefined) {
            bodyText = JSON.stringify(resp.jsonBody, null, 2);
        } else if (typeof resp.body === 'string') {
            if (!resp.body.includes('{{')) {
                try {
                    bodyText = JSON.stringify(JSON.parse(resp.body), null, 2);
                } catch (_) {
                    bodyText = resp.body;
                }
            } else {
                bodyText = resp.body;
            }
        }
        document.getElementById('mockResponseBodyTextarea').value = bodyText;
        updateBodyModeBadge(bodyText);
        syncJsonHighlight('mockResponseBodyTextarea', 'mockResponseBodyHighlight', true);
    } catch (_) {
        // ignore if invalid JSON
    }
}

function renderMappingJsonPreview(jsonStr) {
    let formatted = jsonStr || '{}';
    try {
        const parsed = JSON.parse(formatted);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            delete parsed.id;
        }
        formatted = JSON.stringify(parsed, null, 2);
    } catch (_) {
        // keep original string if already formatted
    }
    state.currentMappingJson = formatted;
    const previewEl = document.getElementById('mockMappingJsonPreview');
    if (previewEl) {
        previewEl.innerHTML = highlightJson(formatted);
    }
}

export function syncFormToJson() {
    if (state.syncLock) return;
    state.syncLock = true;
    try {
        let obj = {};
        try {
            const parsed = JSON.parse(state.currentMappingJson || '{}');
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) obj = parsed;
        } catch (_) {
            obj = {};
        }

        obj.name = document.getElementById('mockNameInput').value.trim();
        obj.priority = Math.max(1, parseInt(document.getElementById('mockPriorityInput').value || '1', 10));
        obj.request = obj.request && typeof obj.request === 'object' ? obj.request : {};
        obj.request.method = document.getElementById('mockMethodSelect').value;
        delete obj.request.urlPath;
        delete obj.request.urlPathPattern;
        delete obj.request.url;
        obj.request[document.getElementById('mockMatchTypeSelect').value] = document.getElementById('mockUrlInput').value;

        const queryParams = collectQueryParams();
        if (Object.keys(queryParams).length > 0) {
            obj.request.queryParameters = queryParams;
        } else {
            delete obj.request.queryParameters;
        }

        const reqHeaders = collectRequestHeaders();
        if (Object.keys(reqHeaders).length > 0) {
            obj.request.headers = reqHeaders;
        } else {
            delete obj.request.headers;
        }

        if (isBasicAuthActive()) {
            obj.request.basicAuthCredentials = {
                username: document.getElementById('basicAuthUsernameInput').value,
                password: document.getElementById('basicAuthPasswordInput').value
            };
        } else {
            delete obj.request.basicAuthCredentials;
        }

        const bodyPatterns = collectBodyPatterns();
        if (bodyPatterns.length > 0) {
            obj.request.bodyPatterns = bodyPatterns;
        } else {
            delete obj.request.bodyPatterns;
        }

        obj.response = obj.response && typeof obj.response === 'object' ? obj.response : {};
        obj.response.status = parseInt(document.getElementById('mockStatusSelect').value || '200', 10) || 200;
        const delay = Math.max(0, parseInt(document.getElementById('mockDelayInput').value || '0', 10) || 0);
        if (delay > 0) obj.response.fixedDelayMilliseconds = delay;
        else delete obj.response.fixedDelayMilliseconds;

        const headers = collectResponseHeaders();
        if (Object.keys(headers).length > 0) {
            obj.response.headers = headers;
        } else {
            delete obj.response.headers;
        }

        const rawBody = document.getElementById('mockResponseBodyTextarea').value;
        updateBodyModeBadge(rawBody);
        syncJsonHighlight('mockResponseBodyTextarea', 'mockResponseBodyHighlight', true);
        const reqOp = document.getElementById('reqBodyMatchTypeSelect').value;
        const reqBodyRaw = document.getElementById('reqBodyPatternTextarea').value;
        syncJsonHighlight('reqBodyPatternTextarea', 'reqBodyPatternHighlight', reqOp === 'equalToJson');
        if (reqOp === 'equalToJson') updateJsonStatusBadge('reqBodyJsonBadge', reqBodyRaw);
        const trimmedBody = rawBody.trim();
        delete obj.response.jsonBody;
        delete obj.response.body;

        const hasHeaderTemplate = Object.values(headers).some(v => String(v).includes('{{'));
        const hasBodyTemplate = rawBody.includes('{{');

        if (trimmedBody) {
            if (hasBodyTemplate) {
                obj.response.body = rawBody;
            } else {
                try {
                    obj.response.jsonBody = JSON.parse(trimmedBody);
                } catch (_) {
                    obj.response.body = rawBody;
                }
            }
        }

        if (hasHeaderTemplate || hasBodyTemplate) {
            const transformers = Array.isArray(obj.response.transformers) ? [...obj.response.transformers] : [];
            if (!transformers.includes('response-template')) {
                transformers.push('response-template');
            }
            obj.response.transformers = transformers;
        } else if (Array.isArray(obj.response.transformers)) {
            const filtered = obj.response.transformers.filter(t => t !== 'response-template');
            if (filtered.length > 0) obj.response.transformers = filtered;
            else delete obj.response.transformers;
        }

        renderMappingJsonPreview(JSON.stringify(obj, null, 2));
    } finally {
        state.syncLock = false;
    }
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

function bindHeaderSuggestions() {
    let menu = document.getElementById('headerSuggestMenu');
    if (!menu) {
        menu = document.createElement('ul');
        menu.id = 'headerSuggestMenu';
        menu.className = 'dropdown-menu shadow-sm';
        menu.style.cssText = 'position:fixed; z-index:1085; max-height:200px; overflow-y:auto; font-size:12.5px; display:none;';
        document.body.appendChild(menu);
    }

    let activeInput = null;

    function hideMenu() {
        menu.style.display = 'none';
        menu.innerHTML = '';
        activeInput = null;
    }

    function getSuggestionsForInput(input) {
        if (input.classList.contains('rh-key') || input.classList.contains('resp-header-key')) {
            return HEADER_NAME_SUGGESTIONS;
        }
        if (input.classList.contains('rh-val') || input.classList.contains('resp-header-val')) {
            const row = input.closest('.req-header-row, .resp-header-row');
            const keyInput = row ? row.querySelector('.rh-key, .resp-header-key') : null;
            if (keyInput && keyInput.value.trim().toLowerCase() === 'content-type') {
                return CONTENT_TYPE_VALUE_SUGGESTIONS;
            }
        }
        return [];
    }

    function showSuggestions(input) {
        if (input.disabled) {
            hideMenu();
            return;
        }
        const all = getSuggestionsForInput(input);
        if (all.length === 0) {
            hideMenu();
            return;
        }
        const q = (input.value || '').trim().toLowerCase();
        const filtered = q ? all.filter(item => item.toLowerCase().includes(q)) : all;
        if (filtered.length === 0) {
            hideMenu();
            return;
        }

        activeInput = input;
        menu.innerHTML = filtered.map(item =>
            `<li><button type="button" class="dropdown-item mono py-1" style="font-size:12.5px;" data-suggest-val="${escapeHtml(item)}">${escapeHtml(item)}</button></li>`
        ).join('');

        const rect = input.getBoundingClientRect();
        menu.style.left = `${rect.left}px`;
        menu.style.minWidth = `${Math.max(rect.width, 200)}px`;
        menu.style.display = 'block';

        const menuHeight = menu.offsetHeight || 160;
        const spaceBelow = window.innerHeight - rect.bottom - 8;
        if (spaceBelow < menuHeight && rect.top > menuHeight) {
            menu.style.top = `${Math.max(8, rect.top - menuHeight - 2)}px`;
        } else {
            menu.style.top = `${rect.bottom + 2}px`;
        }
    }

    menu.addEventListener('mousedown', (e) => {
        const btn = e.target.closest('[data-suggest-val]');
        if (!btn || !activeInput) return;
        e.preventDefault();
        activeInput.value = btn.dataset.suggestVal;
        activeInput.dispatchEvent(new Event('input', { bubbles: true }));
        hideMenu();
    });

    ['requestHeadersList', 'responseHeadersList'].forEach(listId => {
        const listEl = document.getElementById(listId);
        if (!listEl) return;
        listEl.addEventListener('focusin', (e) => {
            const input = e.target.closest('.rh-key, .rh-val, .resp-header-key, .resp-header-val');
            if (input) showSuggestions(input);
        });
        listEl.addEventListener('click', (e) => {
            const input = e.target.closest('.rh-key, .rh-val, .resp-header-key, .resp-header-val');
            if (input) showSuggestions(input);
        });
        listEl.addEventListener('input', (e) => {
            const input = e.target.closest('.rh-key, .rh-val, .resp-header-key, .resp-header-val');
            if (input) showSuggestions(input);
        });
        listEl.addEventListener('focusout', () => {
            setTimeout(() => {
                if (activeInput && document.activeElement === activeInput) return;
                if (!menu.matches(':hover')) hideMenu();
            }, 120);
        });
    });

    document.addEventListener('scroll', (e) => {
        if (e.target === menu || menu.contains(e.target)) return;
        hideMenu();
    }, true);
}
