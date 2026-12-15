import { state } from './state.js';
import {
    escapeHtml,
    highlightJson,
    syncJsonHighlight,
    updateJsonStatusBadge
} from './utils.js';

export function getQueryParamValPlaceholder(op) {
    if (op === 'absent') return '(must be absent)';
    if (op === 'matches' || op === 'doesNotMatch') return 'regex e.g. ^[0-9]+$';
    return 'value';
}

export function createQueryParamRowHtml(key = '', op = 'equalTo', value = '') {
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

export function updateRegexHelperUI() {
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

export function updateReqHeadersCountChip(headerCount) {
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

export function createRequestHeaderRowHtml(key = '', op = 'equalTo', value = '') {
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

export function collectRequestHeaders() {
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

export function getBodyPatternPlaceholder(op) {
    if (op === 'matchesJsonPath') return '$[?(@.amount <= 0)] or $.user.id';
    if (op === 'equalToJson') return '{"amount": 10000}';
    if (op === 'matches' || op === 'doesNotMatch') return 'regex e.g. .*"status"\\s*:\\s*"FAILED".*';
    return 'substring e.g. FAILED';
}

export function updateReqBodyPatternUI(op) {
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

export function collectBodyPatterns() {
    const select = document.getElementById('reqBodyMatchTypeSelect');
    const textarea = document.getElementById('reqBodyPatternTextarea');
    const op = select ? select.value : 'none';
    const val = textarea ? textarea.value : '';
    const active = op !== 'none' && val.trim().length > 0;
    const dot = document.getElementById('reqBodyActiveDot');
    if (dot) dot.classList.toggle('hidden', !active);
    return active ? [{ [op]: val }] : [];
}

export function createHeaderRowHtml(key = '', value = '') {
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

export function syncResponseFieldsFromJsonString(jsonStr) {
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

export function renderMappingJsonPreview(jsonStr) {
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
