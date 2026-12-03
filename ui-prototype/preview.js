(function () {
    'use strict';

    // ==================== HTTP STATUS CODES (Spring HttpStatus style) ====================
    const HTTP_STATUS_GROUPS = [
        {
            group: '1xx Informational',
            items: [
                [100, 'CONTINUE'],
                [101, 'SWITCHING_PROTOCOLS'],
                [102, 'PROCESSING'],
                [103, 'EARLY_HINTS']
            ]
        },
        {
            group: '2xx Success',
            items: [
                [200, 'OK'],
                [201, 'CREATED'],
                [202, 'ACCEPTED'],
                [203, 'NON_AUTHORITATIVE_INFORMATION'],
                [204, 'NO_CONTENT'],
                [205, 'RESET_CONTENT'],
                [206, 'PARTIAL_CONTENT'],
                [207, 'MULTI_STATUS'],
                [208, 'ALREADY_REPORTED'],
                [226, 'IM_USED']
            ]
        },
        {
            group: '3xx Redirection',
            items: [
                [300, 'MULTIPLE_CHOICES'],
                [301, 'MOVED_PERMANENTLY'],
                [302, 'FOUND'],
                [303, 'SEE_OTHER'],
                [304, 'NOT_MODIFIED'],
                [307, 'TEMPORARY_REDIRECT'],
                [308, 'PERMANENT_REDIRECT']
            ]
        },
        {
            group: '4xx Client Error',
            items: [
                [400, 'BAD_REQUEST'],
                [401, 'UNAUTHORIZED'],
                [402, 'PAYMENT_REQUIRED'],
                [403, 'FORBIDDEN'],
                [404, 'NOT_FOUND'],
                [405, 'METHOD_NOT_ALLOWED'],
                [406, 'NOT_ACCEPTABLE'],
                [407, 'PROXY_AUTHENTICATION_REQUIRED'],
                [408, 'REQUEST_TIMEOUT'],
                [409, 'CONFLICT'],
                [410, 'GONE'],
                [411, 'LENGTH_REQUIRED'],
                [412, 'PRECONDITION_FAILED'],
                [413, 'PAYLOAD_TOO_LARGE'],
                [414, 'URI_TOO_LONG'],
                [415, 'UNSUPPORTED_MEDIA_TYPE'],
                [416, 'REQUESTED_RANGE_NOT_SATISFIABLE'],
                [417, 'EXPECTATION_FAILED'],
                [418, 'I_AM_A_TEAPOT'],
                [422, 'UNPROCESSABLE_ENTITY'],
                [423, 'LOCKED'],
                [424, 'FAILED_DEPENDENCY'],
                [425, 'TOO_EARLY'],
                [426, 'UPGRADE_REQUIRED'],
                [428, 'PRECONDITION_REQUIRED'],
                [429, 'TOO_MANY_REQUESTS'],
                [431, 'REQUEST_HEADER_FIELDS_TOO_LARGE'],
                [451, 'UNAVAILABLE_FOR_LEGAL_REASONS']
            ]
        },
        {
            group: '5xx Server Error',
            items: [
                [500, 'INTERNAL_SERVER_ERROR'],
                [501, 'NOT_IMPLEMENTED'],
                [502, 'BAD_GATEWAY'],
                [503, 'SERVICE_UNAVAILABLE'],
                [504, 'GATEWAY_TIMEOUT'],
                [505, 'HTTP_VERSION_NOT_SUPPORTED'],
                [506, 'VARIANT_ALSO_NEGOTIATES'],
                [507, 'INSUFFICIENT_STORAGE'],
                [508, 'LOOP_DETECTED'],
                [509, 'BANDWIDTH_LIMIT_EXCEEDED'],
                [510, 'NOT_EXTENDED'],
                [511, 'NETWORK_AUTHENTICATION_REQUIRED']
            ]
        }
    ];

    const HTTP_STATUS_NAME_MAP = new Map(
        HTTP_STATUS_GROUPS.flatMap(g => g.items)
    );

    function getHttpStatusName(code) {
        return HTTP_STATUS_NAME_MAP.get(Number(code)) || '';
    }

    function populateHttpStatusSelect() {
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

    // ==================== SEEDED DEMO DATA ====================
    const db = {
        projects: [
            {
                id: 1,
                name: 'product',
                port: 9001,
                description: 'Mock API service for product catalog & inventory',
                enabled: true,
                running: true,
                expanded: true
            },
            {
                id: 2,
                name: 'finance',
                port: 9002,
                description: 'Mock API service for invoicing & payments',
                enabled: true,
                running: true,
                expanded: true
            },
            {
                id: 3,
                name: 'notif',
                port: 9003,
                description: 'Mock API service for email, push & WhatsApp gateway',
                enabled: false,
                running: false,
                expanded: false
            }
        ],
        users: [
            {
                id: 1,
                username: 'admin',
                role: 'ADMIN',
                enabled: true,
                projectIds: []
            },
            {
                id: 2,
                username: 'singgih',
                role: 'DEVELOPER',
                enabled: true,
                projectIds: [1, 2] // product & finance
            },
            {
                id: 3,
                username: 'tono',
                role: 'DEVELOPER',
                enabled: true,
                projectIds: [1, 3] // product & notif
            }
        ],
        stubs: [
            {
                id: 'a1b2c3d4-1111-4000-8000-000000000001',
                projectId: 1,
                name: 'Get Product List',
                priority: 1,
                method: 'GET',
                urlMatchType: 'urlPath',
                urlPattern: '/api/v1/products',
                statusCode: 200,
                delayMs: 0,
                enabled: true,
                mappingJson: JSON.stringify({
                    name: 'Get Product List',
                    priority: 1,
                    request: { method: 'GET', urlPath: '/api/v1/products' },
                    response: {
                        status: 200,
                        headers: { 'Content-Type': 'application/json' },
                        jsonBody: {
                            data: [
                                { id: 'PRD-01', name: 'Espresso Beans 250g', price: 95000 },
                                { id: 'PRD-02', name: 'Caramel Syrup', price: 65000 }
                            ]
                        }
                    }
                }, null, 2)
            },
            {
                id: 'a1b2c3d4-1111-4000-8000-000000000002',
                projectId: 1,
                name: 'Create Product',
                priority: 1,
                method: 'POST',
                urlMatchType: 'urlPath',
                urlPattern: '/api/v1/products',
                statusCode: 201,
                delayMs: 120,
                enabled: true,
                mappingJson: JSON.stringify({
                    name: 'Create Product',
                    priority: 1,
                    request: { method: 'POST', urlPath: '/api/v1/products' },
                    response: {
                        status: 201,
                        fixedDelayMilliseconds: 120,
                        headers: { 'Content-Type': 'application/json' },
                        jsonBody: { status: 'created', id: 'PRD-99' }
                    }
                }, null, 2)
            },
            {
                id: 'a1b2c3d4-1111-4000-8000-000000000003',
                projectId: 1,
                name: 'Delete Product (Draft)',
                priority: 2,
                method: 'DELETE',
                urlMatchType: 'urlPathPattern',
                urlPattern: '/api/v1/products/.*',
                statusCode: 204,
                delayMs: 0,
                enabled: false,
                mappingJson: JSON.stringify({
                    name: 'Delete Product (Draft)',
                    priority: 2,
                    request: { method: 'DELETE', urlPathPattern: '/api/v1/products/.*' },
                    response: { status: 204 }
                }, null, 2)
            },
            {
                id: 'b2c3d4e5-2222-4000-8000-000000000001',
                projectId: 2,
                name: 'Get Invoice Summary',
                priority: 1,
                method: 'GET',
                urlMatchType: 'urlPathPattern',
                urlPattern: '/api/v1/invoices/INV-[0-9]+',
                statusCode: 200,
                delayMs: 0,
                enabled: true,
                mappingJson: JSON.stringify({
                    name: 'Get Invoice Summary',
                    priority: 1,
                    request: { method: 'GET', urlPathPattern: '/api/v1/invoices/INV-[0-9]+' },
                    response: {
                        status: 200,
                        headers: { 'Content-Type': 'application/json' },
                        jsonBody: { invoiceNo: 'INV-2026-001', total: 250000, paid: true }
                    }
                }, null, 2)
            },
            {
                id: 'b2c3d4e5-2222-4000-8000-000000000002',
                projectId: 2,
                name: 'Approve Settlement',
                priority: 1,
                method: 'PUT',
                urlMatchType: 'urlPath',
                urlPattern: '/api/v1/settlements/approve',
                statusCode: 200,
                delayMs: 250,
                enabled: true,
                mappingJson: JSON.stringify({
                    name: 'Approve Settlement',
                    priority: 1,
                    request: { method: 'PUT', urlPath: '/api/v1/settlements/approve' },
                    response: {
                        status: 200,
                        fixedDelayMilliseconds: 250,
                        jsonBody: { approved: true }
                    }
                }, null, 2)
            },
            {
                id: 'c3d4e5f6-3333-4000-8000-000000000001',
                projectId: 3,
                name: 'Send WhatsApp OTP',
                priority: 1,
                method: 'POST',
                urlMatchType: 'urlPath',
                urlPattern: '/api/v1/notif/whatsapp',
                statusCode: 200,
                delayMs: 0,
                enabled: true,
                mappingJson: JSON.stringify({
                    name: 'Send WhatsApp OTP',
                    priority: 1,
                    request: { method: 'POST', urlPath: '/api/v1/notif/whatsapp' },
                    response: {
                        status: 200,
                        jsonBody: { queued: true, provider: 'mock-wa' }
                    }
                }, null, 2)
            }
        ],
        logs: {
            1: [
                {
                    id: 'log-1',
                    time: new Date(Date.now() - 5 * 60000).toISOString(),
                    method: 'GET',
                    url: '/api/v1/products',
                    matched: true,
                    matchedStubId: 'a1b2c3d4-1111-4000-8000-000000000001',
                    matchedName: 'Get Product List',
                    status: 200,
                    reqHeaders: { Accept: ['application/json'], 'User-Agent': ['OrderService/1.0'] },
                    reqBody: '',
                    respHeaders: { 'Content-Type': ['application/json'] },
                    respBody: '{"data":[{"id":"PRD-01","name":"Espresso Beans 250g","price":95000}]}'
                },
                {
                    id: 'log-2',
                    time: new Date(Date.now() - 26 * 3600000).toISOString(),
                    method: 'GET',
                    url: '/api/v1/products/unknown',
                    matched: false,
                    matchedStubId: null,
                    matchedName: null,
                    status: 404,
                    reqHeaders: { Accept: ['application/json'] },
                    reqBody: '',
                    respHeaders: {},
                    respBody: 'Request was not matched'
                }
            ],
            2: [
                {
                    id: 'log-3',
                    time: new Date(Date.now() - 28 * 3600000).toISOString(),
                    method: 'GET',
                    url: '/api/v1/invoices/INV-202601',
                    matched: true,
                    matchedStubId: 'b2c3d4e5-2222-4000-8000-000000000001',
                    matchedName: 'Get Invoice Summary',
                    status: 200,
                    reqHeaders: { Authorization: ['Bearer ***'] },
                    reqBody: '',
                    respHeaders: { 'Content-Type': ['application/json'] },
                    respBody: '{"invoiceNo":"INV-2026-001","total":250000,"paid":true}'
                }
            ],
            3: []
        }
    };

    const state = {
        currentUsername: localStorage.getItem('mockalatte_proto_user') || 'admin',
        activeView: 'projects', // 'projects' | 'users'
        contextLevel: 'mock',   // 'project' | 'mock'
        activeWsTab: 'editor',  // 'detail' | 'editor' | 'playground' | 'logs'
        activeProjectId: 1,
        editingStubId: 'a1b2c3d4-1111-4000-8000-000000000001',
        logFilter: 'mock',      // 'all' | 'matched' | 'unmatched' | 'mock'
        activeEditorTab: 'body', // 'params' | 'reqHeaders' | 'reqBody' | 'body' | 'headers'
        lastFocusedHeaderValueInput: null,
        urlInputTouched: false,
        playgroundDirty: false,
        currentMappingJson: '',
        editingUserId: null,
        treeSearch: '',
        treeFilter: 'all',
        userSearch: '',
        syncLock: false
    };

    // ==================== HELPERS ====================
    function getCurrentUser() {
        return db.users.find(u => u.username === state.currentUsername) || db.users[0];
    }

    function isAdmin() {
        return getCurrentUser().role === 'ADMIN';
    }

    function getAccessibleProjects() {
        const user = getCurrentUser();
        if (user.role === 'ADMIN') return db.projects;
        return db.projects.filter(p => user.projectIds.includes(p.id));
    }

    function getProjectById(id) {
        return db.projects.find(p => p.id === id) || null;
    }

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function generateUuid() {
        if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = Math.random() * 16 | 0;
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
    }

    function showToast(msg, isError = false) {
        const toastEl = document.getElementById('appToast');
        const toastBody = document.getElementById('toastBody');
        toastBody.textContent = msg;
        toastEl.className = isError
            ? 'toast toast-coffee error align-items-center border-0'
            : 'toast toast-coffee align-items-center border-0';
        bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 3000 }).show();
    }

    let pendingConfirmAction = null;
    function openConfirmModal({ title, message, confirmLabel = 'Confirm', confirmBtnClass = 'btn-danger', onConfirm }) {
        document.getElementById('confirmModalTitle').textContent = title;
        document.getElementById('confirmModalMessage').textContent = message;
        const okBtn = document.getElementById('confirmModalOkBtn');
        okBtn.textContent = confirmLabel;
        okBtn.className = `btn ${confirmBtnClass}`;
        pendingConfirmAction = onConfirm;
        bootstrap.Modal.getOrCreateInstance(document.getElementById('confirmModal')).show();
    }

    // ==================== RENDER TOP BAR ====================
    function renderTopbar() {
        const user = getCurrentUser();
        const chip = document.getElementById('currentUserChip');
        chip.innerHTML = `
            <span>${escapeHtml(user.username)}</span>
            <span class="role-tag ${user.role === 'ADMIN' ? 'admin' : 'user'}">${user.role}</span>
        `;

        const navUsersBtn = document.getElementById('navUsersBtn');
        navUsersBtn.classList.toggle('hidden', !isAdmin());
        if (!isAdmin() && state.activeView === 'users') {
            state.activeView = 'projects';
        }

        const isUsersView = state.activeView === 'users';
        navUsersBtn.classList.toggle('btn-primary', isUsersView);
        navUsersBtn.classList.toggle('btn-outline-secondary', !isUsersView);

        document.getElementById('workspaceView').classList.toggle('hidden', isUsersView);
        document.getElementById('usersView').classList.toggle('hidden', !isUsersView);
    }

    // ==================== RENDER SIDEBAR TREE ====================
    function renderSidebarTree() {
        document.getElementById('openNewProjectBtn').classList.toggle('hidden', !isAdmin());

        const accessible = getAccessibleProjects();
        const search = state.treeSearch.trim().toLowerCase();
        const container = document.getElementById('projectTreeContainer');

        if (accessible.length === 0) {
            container.innerHTML = `<div class="tree-empty-child">No projects assigned yet.</div>`;
            return;
        }

        const html = accessible.map(proj => {
            const projectStubs = db.stubs.filter(s => s.projectId === proj.id);
            const filteredStubs = projectStubs.filter(s => {
                if (state.treeFilter === 'enabled' && !s.enabled) return false;
                if (state.treeFilter === 'disabled' && s.enabled) return false;
                if (!search) return true;
                return (
                    proj.name.toLowerCase().includes(search) ||
                    String(proj.port).includes(search) ||
                    s.name.toLowerCase().includes(search) ||
                    s.urlPattern.toLowerCase().includes(search) ||
                    s.method.toLowerCase().includes(search)
                );
            });

            if (search && !proj.name.toLowerCase().includes(search) && !String(proj.port).includes(search) && filteredStubs.length === 0) {
                return '';
            }

            const isExpanded = search ? true : proj.expanded;
            const isActiveProject = proj.id === state.activeProjectId;
            const isProjectRunning = proj.enabled && proj.running;

            const childrenHtml = filteredStubs.length === 0
                ? `<div class="tree-empty-child">No mocks match the current filter</div>`
                : filteredStubs.map(s => {
                    const isSelected = s.id === state.editingStubId;
                    const pillClass = !s.enabled ? 'off' : (isProjectRunning ? 'on' : 'paused');
                    const pillLabel = !s.enabled ? 'Inactive' : (isProjectRunning ? 'Active' : 'Paused');
                    const pillTitle = !s.enabled
                        ? 'Mock is inactive'
                        : (isProjectRunning ? 'Mock is active' : 'Mock is enabled, but paused while project is inactive');
                    return `
                        <div class="tree-mock-item ${isSelected ? 'selected' : ''} ${(!s.enabled || !isProjectRunning) ? 'disabled-mock' : ''}"
                             data-stub-id="${escapeHtml(s.id)}" data-project-id="${proj.id}">
                            <div class="tree-mock-main">
                                <div class="tree-mock-top">
                                    <span class="method-badge method-${escapeHtml(s.method)}">${escapeHtml(s.method)}</span>
                                    <span class="tree-mock-name">${escapeHtml(s.name)}</span>
                                </div>
                                <div class="tree-mock-url">${escapeHtml(s.urlPattern)}</div>
                            </div>
                            <span class="onoff-pill ${pillClass}" title="${pillTitle}">${pillLabel}</span>
                        </div>
                    `;
                }).join('');

            return `
                <div class="tree-project ${isActiveProject ? 'active-project' : ''} ${!isProjectRunning ? 'inactive-project' : ''}" data-project-id="${proj.id}">
                    <div class="tree-project-header" data-select-project="${proj.id}">
                        <div class="tree-project-left">
                            <span class="chevron ${isExpanded ? 'expanded' : ''}" data-chevron-project="${proj.id}" title="Expand / Collapse mock list">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                            </span>
                            <span class="status-dot ${proj.running ? 'running' : 'stopped'}" title="${proj.running ? 'Running' : 'Stopped'}"></span>
                            <span class="project-name">${escapeHtml(proj.name)}</span>
                            <span class="port-badge">:${proj.port}</span>
                        </div>
                        <div class="tree-project-actions">
                            <button type="button" class="tree-icon-btn" data-add-mock-project="${proj.id}" title="Create New Mock in ${escapeHtml(proj.name)}">+ Mock</button>
                        </div>
                    </div>
                    ${isExpanded ? `<div class="tree-children">${childrenHtml}</div>` : ''}
                </div>
            `;
        }).join('');

        container.innerHTML = html || `<div class="tree-empty-child">No results matching "${escapeHtml(state.treeSearch)}"</div>`;
    }

    // ==================== RENDER RIGHT WORKSPACE ====================
    function ensureValidSelection() {
        const accessible = getAccessibleProjects();
        if (accessible.length === 0) {
            state.activeProjectId = null;
            state.editingStubId = null;
            state.contextLevel = 'project';
            state.logFilter = 'all';
            return;
        }
        if (!accessible.some(p => p.id === state.activeProjectId)) {
            state.activeProjectId = accessible[0].id;
            state.editingStubId = null;
            state.contextLevel = 'project';
            state.activeWsTab = 'detail';
            state.logFilter = 'all';
        }
    }

    function renderWorkspace() {
        ensureValidSelection();
        const accessible = getAccessibleProjects();
        const emptyBox = document.getElementById('emptyProjectWorkspace');
        const activeBox = document.getElementById('activeProjectWorkspace');

        if (!state.activeProjectId || accessible.length === 0) {
            emptyBox.classList.remove('hidden');
            activeBox.classList.add('hidden');
            document.getElementById('emptyProjectMsg').textContent = isAdmin()
                ? 'Click "+ New Project" in the sidebar to create your first mock project.'
                : 'No projects are assigned to your account yet. Contact an Admin for access.';
            return;
        }

        emptyBox.classList.add('hidden');
        activeBox.classList.remove('hidden');

        const proj = getProjectById(state.activeProjectId);
        const currentStub = state.editingStubId ? db.stubs.find(s => s.id === state.editingStubId) : null;

        // Context-aware tabs:
        // - Project level: Project Details | Request Logs (+ New Mock button)
        // - Mock level (edit): Mock Editor | Request Logs (with breadcrumb back to Project)
        // - Mock level (new): Mock Editor only (with breadcrumb back to Project)
        const isProjectCtx = state.contextLevel === 'project';
        const showLogsTab = isProjectCtx || Boolean(currentStub);

        document.getElementById('wsDetailTabItem').classList.toggle('hidden', !isProjectCtx);
        document.getElementById('wsEditorTabItem').classList.toggle('hidden', isProjectCtx);
        document.getElementById('wsLogsTabItem').classList.toggle('hidden', !showLogsTab);
        document.getElementById('detailProjectMockCount').classList.toggle('hidden', !isProjectCtx);
        document.getElementById('wsHeaderNewMockBtn').classList.toggle('hidden', !isProjectCtx && !currentStub);

        const breadcrumb = document.getElementById('wsBreadcrumb');
        breadcrumb.classList.toggle('hidden', isProjectCtx);
        if (!isProjectCtx) {
            document.getElementById('breadcrumbProjectBtn').textContent = proj.name;
            document.getElementById('breadcrumbMockLabel').textContent = currentStub ? currentStub.name : 'New Mock';
        }

        const baseUrlBtn = document.getElementById('wsBaseUrlCopyBtn');
        const baseUrlText = document.getElementById('wsBaseUrlText');
        if (baseUrlBtn && baseUrlText) {
            const baseUrl = `http://localhost:${proj.port}`;
            const isRunning = proj.enabled && proj.running;
            baseUrlText.textContent = baseUrl;
            baseUrlBtn.dataset.baseUrl = baseUrl;
            baseUrlBtn.style.opacity = isRunning ? '1' : '0.6';
            baseUrlBtn.title = isRunning
                ? `Click to copy Base URL (${baseUrl})`
                : `Base URL (${baseUrl}) — port stopped. Click to copy`;
        }

        if (isProjectCtx && state.activeWsTab === 'editor') {
            state.activeWsTab = 'detail';
        } else if (!isProjectCtx && state.activeWsTab === 'detail') {
            state.activeWsTab = 'editor';
        }
        if (!showLogsTab && state.activeWsTab === 'logs') {
            state.activeWsTab = 'editor';
        }

        document.querySelectorAll('[data-ws-tab]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.wsTab === state.activeWsTab);
        });
        document.getElementById('wsDetailPane').classList.toggle('hidden', !isProjectCtx || state.activeWsTab !== 'detail');
        document.getElementById('wsEditorPane').classList.toggle('hidden', isProjectCtx || state.activeWsTab !== 'editor');
        document.getElementById('wsPlaygroundPane').classList.toggle('hidden', state.activeWsTab !== 'playground');
        document.getElementById('wsLogsPane').classList.toggle('hidden', !showLogsTab || state.activeWsTab !== 'logs');

        renderProjectDetail();
        renderMockEditor();
        populatePlaygroundPresetSelect();
        if (state.activeWsTab === 'playground' && !state.playgroundDirty) {
            syncPlaygroundDefaults(false);
        }
        renderRequestLogs();
    }

    function renderProjectDetail() {
        const proj = getProjectById(state.activeProjectId);
        if (!proj) return;

        const stubCount = db.stubs.filter(s => s.projectId === proj.id).length;
        const activeStubCount = db.stubs.filter(s => s.projectId === proj.id && s.enabled).length;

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

        const assignedUsers = db.users.filter(u => u.role === 'ADMIN' || u.projectIds.includes(proj.id));
        document.getElementById('detailAssignedUsersRow').innerHTML = assignedUsers.map(u => `
            <span class="user-chip">
                ${escapeHtml(u.username)}
                <span class="role-tag ${u.role === 'ADMIN' ? 'admin' : 'user'}">${u.role}</span>
            </span>
        `).join('');
    }

    function checkPortAvailability(port, excludeProjectId = null) {
        if (!port || port < 1024 || port > 65535) {
            return { ok: false, message: 'Enter a valid port number between 1024 – 65535.' };
        }
        if (port === 8080) {
            return { ok: false, message: 'Conflict: Port 8080 is reserved for the Mockalatte management app.' };
        }
        const usedBy = db.projects.find(p => p.port === port && p.id !== excludeProjectId);
        if (usedBy) {
            return { ok: false, message: `Conflict: Port ${port} is already assigned to project "${usedBy.name}".` };
        }
        const simulatedOsBusy = [3306, 5432, 9999];
        if (simulatedOsBusy.includes(port)) {
            return { ok: false, message: `OS Conflict (simulated): Port ${port} is already in use by another process.` };
        }
        if (excludeProjectId) {
            const self = getProjectById(excludeProjectId);
            if (self && self.port === port) {
                return { ok: true, message: `Port ${port} is currently used by project "${self.name}" (no conflict).` };
            }
        }
        return { ok: true, message: `Available: Port ${port} is free and ready to use.` };
    }

    function renderMockEditor() {
        const proj = getProjectById(state.activeProjectId);
        if (!proj) return;

        const stub = state.editingStubId ? db.stubs.find(s => s.id === state.editingStubId) : null;
        state.syncLock = true;
        try {
            if (stub) {
                document.getElementById('deleteSingleMockBtn').classList.remove('hidden');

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
                document.getElementById('deleteSingleMockBtn').classList.add('hidden');

                document.getElementById('mockNameInput').value = 'New Mock Endpoint';
                document.getElementById('mockPriorityInput').value = 1;
                document.getElementById('mockMethodSelect').value = 'GET';
                document.getElementById('mockMatchTypeSelect').value = 'urlPath';
                document.getElementById('mockUrlInput').value = `/api/v1/${proj.name}/sample`;
                setMockStatusSelectValue(200);
                document.getElementById('mockDelayInput').value = 0;
                document.getElementById('mockEnabledCheckbox').checked = true;
                const defaultJson = JSON.stringify({
                    name: 'New Mock Endpoint',
                    priority: 1,
                    request: { method: 'GET', urlPath: `/api/v1/${proj.name}/sample` },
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
            document.getElementById('mockFormError').classList.add('hidden');
        } finally {
            state.syncLock = false;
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
        if (op === 'matchesJsonPath') return "$[?(@.amount <= 0)] or $.user.id";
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

    function syncFormToJson() {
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

            // Sync Response Headers
            const headers = collectResponseHeaders();
            if (Object.keys(headers).length > 0) {
                obj.response.headers = headers;
            } else {
                delete obj.response.headers;
            }

            // Sync Response Body (jsonBody for static JSON, body + response-template for dynamic/text)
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
            if (state.activeWsTab === 'playground' && !state.playgroundDirty) {
                syncPlaygroundDefaults(false);
            }
        } finally {
            state.syncLock = false;
        }
    }

    function populatePlaygroundPresetSelect() {
        const select = document.getElementById('playgroundPresetSelect');
        if (!select) return;
        const prevVal = select.value;
        const projStubs = db.stubs.filter(s => s.projectId === state.activeProjectId);
        const options = [`<option value="">-- Custom / Manual --</option>`];
        projStubs.forEach(s => {
            const statusSuffix = s.enabled ? '' : ' [Inactive]';
            options.push(`<option value="${escapeHtml(s.id)}">${escapeHtml(`${s.method} ${s.urlPattern} — ${s.name}${statusSuffix}`)}</option>`);
        });
        select.innerHTML = options.join('');
        if (prevVal && projStubs.some(s => s.id === prevVal)) {
            select.value = prevVal;
        } else if (state.editingStubId && projStubs.some(s => s.id === state.editingStubId)) {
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
        if (state.contextLevel === 'mock' && state.editingStubId === presetStubId) {
            try {
                return JSON.parse(state.currentMappingJson || '{}');
            } catch (_) {
                // fallback to saved stub
            }
        }
        const stub = db.stubs.find(s => s.id === presetStubId && s.projectId === state.activeProjectId);
        if (!stub) return null;
        try {
            return JSON.parse(stub.mappingJson || '{}');
        } catch (_) {
            return null;
        }
    }

    function syncPlaygroundDefaults(resetResult = true, explicitPresetId = undefined) {
        const proj = getProjectById(state.activeProjectId);
        const baseEl = document.getElementById('playgroundBaseUrl');
        const methodEl = document.getElementById('playgroundMethodSelect');
        const urlEl = document.getElementById('playgroundUrlInput');
        const presetSelect = document.getElementById('playgroundPresetSelect');
        if (!baseEl || !methodEl || !urlEl) return;

        baseEl.textContent = `http://localhost:${proj ? proj.port : 8080}`;

        if (explicitPresetId !== undefined && presetSelect) {
            presetSelect.value = explicitPresetId;
        } else if (presetSelect && !presetSelect.value) {
            populatePlaygroundPresetSelect();
        }

        const presetId = presetSelect ? presetSelect.value : '';
        const mapping = getPlaygroundPresetMapping(presetId) ||
            (state.contextLevel === 'mock' && !state.editingStubId ? (() => {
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

    function syncJsonHighlight(textareaId, backdropId, asJson = true) {
        const textarea = document.getElementById(textareaId);
        const backdrop = document.getElementById(backdropId);
        if (!textarea || !backdrop) return;
        const val = textarea.value || '';
        const rendered = asJson ? highlightJson(val) : escapeHtml(val);
        backdrop.innerHTML = val.endsWith('\n') ? `${rendered}\n` : rendered;
        backdrop.scrollTop = textarea.scrollTop;
        backdrop.scrollLeft = textarea.scrollLeft;
    }

    function updateJsonStatusBadge(badgeId, rawText) {
        const badge = document.getElementById(badgeId);
        if (!badge) return;
        const trimmed = (rawText || '').trim();
        if (!trimmed) {
            badge.textContent = 'Empty';
            badge.className = 'sem-badge badge-muted';
            return;
        }
        try {
            JSON.parse(trimmed);
            badge.textContent = 'Valid JSON';
            badge.className = 'sem-badge badge-ok';
        } catch (_) {
            badge.textContent = 'Invalid JSON';
            badge.className = 'sem-badge badge-error';
        }
    }

    function formatJsonTextarea(textareaId, backdropId, badgeId, onFormatted) {
        const textarea = document.getElementById(textareaId);
        if (!textarea) return;
        const raw = textarea.value.trim();
        if (!raw) return;
        try {
            textarea.value = JSON.stringify(JSON.parse(raw), null, 2);
            syncJsonHighlight(textareaId, backdropId, true);
            if (badgeId) updateJsonStatusBadge(badgeId, textarea.value);
            if (typeof onFormatted === 'function') onFormatted();
        } catch (err) {
            if (badgeId) updateJsonStatusBadge(badgeId, textarea.value);
            showToast(`Invalid JSON: ${err.message}`, true);
        }
    }

    function bindJsonHighlightEvents(textareaId, backdropId, isJsonModeFn) {
        const textarea = document.getElementById(textareaId);
        if (!textarea) return;
        const sync = () => {
            const asJson = typeof isJsonModeFn === 'function' ? isJsonModeFn() : true;
            syncJsonHighlight(textareaId, backdropId, asJson);
        };
        textarea.addEventListener('input', sync);
        textarea.addEventListener('scroll', sync);
    }

    function updatePlaygroundCurl() {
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

    function formatDateWithPattern(dateObj, pattern) {
        const pad = n => String(n).padStart(2, '0');
        const map = {
            yyyy: String(dateObj.getFullYear()),
            MM: pad(dateObj.getMonth() + 1),
            dd: pad(dateObj.getDate()),
            HH: pad(dateObj.getHours()),
            mm: pad(dateObj.getMinutes()),
            ss: pad(dateObj.getSeconds())
        };
        return (pattern || 'yyyy-MM-dd HH:mm:ss').replace(/yyyy|MM|dd|HH|mm|ss/g, m => map[m]);
    }

    function parseHandlebarsArgs(argStr) {
        const args = {};
        const regex = /([a-zA-Z0-9_]+)\s*=\s*(?:'([^']*)'|"([^"]*)"|([^\s}]+))/g;
        let m;
        while ((m = regex.exec(argStr)) !== null) {
            args[m[1]] = m[2] ?? m[3] ?? m[4] ?? '';
        }
        return args;
    }

    function evaluateWireMockTemplate(rawText) {
        if (typeof rawText !== 'string' || !rawText.includes('{{')) return rawText;
        return rawText.replace(/\{\{\s*([a-zA-Z0-9_]+)([^}]*)\}\}/g, (full, fn, argStr) => {
            const args = parseHandlebarsArgs(argStr || '');
            if (fn === 'randomValue') {
                if ((args.type || '').toUpperCase() === 'UUID') return generateUuid();
                const len = Math.max(1, parseInt(args.length || '8', 10) || 8);
                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
                let out = '';
                for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
                return out;
            }
            if (fn === 'randomString') {
                const min = Math.max(1, parseInt(args.min || '5', 10) || 5);
                const max = Math.max(min, parseInt(args.max || String(min), 10) || min);
                const len = min + Math.floor(Math.random() * (max - min + 1));
                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
                let out = '';
                for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
                return out;
            }
            if (fn === 'randomInt') {
                const lower = parseInt(args.lower ?? '0', 10);
                const upper = parseInt(args.upper ?? '100', 10);
                const lo = Number.isNaN(lower) ? 0 : lower;
                const hi = Number.isNaN(upper) || upper < lo ? lo : upper;
                return String(lo + Math.floor(Math.random() * (hi - lo + 1)));
            }
            if (fn === 'randomDate') {
                const minMs = Date.parse((args.min || '2026-01-01 00:00:00').replace(' ', 'T'));
                const maxMs = Date.parse((args.max || '2026-12-31 23:59:59').replace(' ', 'T'));
                const lo = Number.isNaN(minMs) ? Date.now() - 86400000 * 30 : minMs;
                const hi = Number.isNaN(maxMs) || maxMs < lo ? lo : maxMs;
                const rnd = new Date(lo + Math.random() * (hi - lo));
                return formatDateWithPattern(rnd, args.format || 'yyyy-MM-dd HH:mm:ss');
            }
            if (fn === 'randomTime') {
                const toSec = (str, fallback) => {
                    const parts = String(str || '').split(':').map(n => parseInt(n, 10));
                    if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
                        return (parts[0] * 3600) + (parts[1] * 60) + (Number.isNaN(parts[2]) ? 0 : parts[2]);
                    }
                    return fallback;
                };
                const lo = toSec(args.min, 8 * 3600);
                const hi = Math.max(lo, toSec(args.max, 17 * 3600));
                const sec = lo + Math.floor(Math.random() * (hi - lo + 1));
                const d = new Date(2026, 0, 1, Math.floor(sec / 3600) % 24, Math.floor((sec % 3600) / 60), sec % 60);
                return formatDateWithPattern(d, args.format || 'HH:mm:ss');
            }
            if (fn === 'now') {
                return formatDateWithPattern(new Date(), args.format || 'yyyy-MM-dd HH:mm:ss');
            }
            return full;
        });
    }

    function evaluateWireMockRule(rule, hasKey, actualVal, label) {
        if (!rule || typeof rule !== 'object') return { ok: true };
        if (rule.absent) {
            if (hasKey) return { ok: false, reason: `${label} must be absent.` };
        } else if (rule.equalTo !== undefined) {
            if (!hasKey || actualVal !== String(rule.equalTo)) {
                return { ok: false, reason: `${label} expected equalTo "${rule.equalTo}", got ${hasKey ? `"${actualVal}"` : '(missing)'}.` };
            }
        } else if (rule.contains !== undefined) {
            if (!hasKey || !actualVal.includes(String(rule.contains))) {
                return { ok: false, reason: `${label} expected to contain "${rule.contains}".` };
            }
        } else if (rule.matches !== undefined) {
            try {
                const re = new RegExp(`^(?:${rule.matches})$`);
                if (!hasKey || !re.test(actualVal)) {
                    return { ok: false, reason: `${label} failed regex "${rule.matches}".` };
                }
            } catch (_) {
                return { ok: false, reason: `Invalid regex in ${label}.` };
            }
        } else if (rule.doesNotMatch !== undefined) {
            try {
                const re = new RegExp(`^(?:${rule.doesNotMatch})$`);
                if (hasKey && re.test(actualVal)) {
                    return { ok: false, reason: `${label} must not match regex "${rule.doesNotMatch}".` };
                }
            } catch (_) {
                return { ok: false, reason: `Invalid regex in ${label}.` };
            }
        }
        return { ok: true };
    }

    function stableJsonEqual(a, b) {
        if (a === b) return true;
        if (a === null || b === null || typeof a !== typeof b) return false;
        if (Array.isArray(a) || Array.isArray(b)) {
            if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
            return a.every((item, idx) => stableJsonEqual(item, b[idx]));
        }
        if (typeof a === 'object') {
            const keysA = Object.keys(a);
            const keysB = Object.keys(b);
            if (keysA.length !== keysB.length) return false;
            return keysA.every(k => Object.prototype.hasOwnProperty.call(b, k) && stableJsonEqual(a[k], b[k]));
        }
        return false;
    }

    function readJsonPathField(obj, pathStr) {
        if (!obj || typeof obj !== 'object') return undefined;
        const parts = pathStr.replace(/^\$\.?/, '').split('.').filter(Boolean);
        let cur = obj;
        for (const p of parts) {
            const arrMatch = p.match(/^([^\[]+)\[(\d+)\]$/);
            if (arrMatch) {
                cur = cur && typeof cur === 'object' ? cur[arrMatch[1]] : undefined;
                cur = Array.isArray(cur) ? cur[parseInt(arrMatch[2], 10)] : undefined;
            } else {
                cur = cur && typeof cur === 'object' ? cur[p] : undefined;
            }
            if (cur === undefined) return undefined;
        }
        return cur;
    }

    function evaluateJsonPathExpr(jsonObj, expr) {
        const trimmed = String(expr || '').trim();
        if (!trimmed.startsWith('$')) return false;

        // Filter expression e.g. $[?(@.amount <= 0)] or $.items[?(@.status == 'FAILED')]
        const filterMatch = trimmed.match(/^(\$[^[]*)\[\?\(\s*@\.([a-zA-Z0-9_.\[\]]+)\s*(==|!=|<=|>=|<|>)\s*(.+?)\s*\)\]$/);
        if (filterMatch) {
            const [, basePath, fieldPath, op, rawLit] = filterMatch;
            const target = basePath === '$' ? jsonObj : readJsonPathField(jsonObj, basePath);
            const candidates = Array.isArray(target) ? target : (target !== undefined ? [target] : []);
            let lit = rawLit.trim();
            if ((lit.startsWith("'") && lit.endsWith("'")) || (lit.startsWith('"') && lit.endsWith('"'))) {
                lit = lit.slice(1, -1);
            } else if (lit === 'true') {
                lit = true;
            } else if (lit === 'false') {
                lit = false;
            } else if (lit === 'null') {
                lit = null;
            } else if (!Number.isNaN(Number(lit))) {
                lit = Number(lit);
            }
            return candidates.some(item => {
                const actual = readJsonPathField(item, fieldPath);
                if (actual === undefined) return false;
                if (op === '==') return actual == lit;
                if (op === '!=') return actual != lit;
                if (op === '<=') return Number(actual) <= Number(lit);
                if (op === '>=') return Number(actual) >= Number(lit);
                if (op === '<') return Number(actual) < Number(lit);
                if (op === '>') return Number(actual) > Number(lit);
                return false;
            });
        }

        // Existence / truthiness check e.g. $.user.id
        const val = readJsonPathField(jsonObj, trimmed);
        return val !== undefined && val !== null && val !== false && (!Array.isArray(val) || val.length > 0);
    }

    function evaluateBodyPattern(rule, rawBody) {
        if (!rule || typeof rule !== 'object') return { ok: true };
        if (rule.contains !== undefined) {
            if (!rawBody.includes(String(rule.contains))) {
                return { ok: false, reason: `Request body expected to contain "${rule.contains}".` };
            }
        } else if (rule.matches !== undefined) {
            try {
                const re = new RegExp(`^(?:${rule.matches})$`, 's');
                if (!re.test(rawBody)) {
                    return { ok: false, reason: `Request body failed regex "${rule.matches}".` };
                }
            } catch (_) {
                return { ok: false, reason: 'Invalid regex in bodyPatterns.' };
            }
        } else if (rule.doesNotMatch !== undefined) {
            try {
                const re = new RegExp(`^(?:${rule.doesNotMatch})$`, 's');
                if (re.test(rawBody)) {
                    return { ok: false, reason: `Request body must not match regex "${rule.doesNotMatch}".` };
                }
            } catch (_) {
                return { ok: false, reason: 'Invalid regex in bodyPatterns.' };
            }
        } else if (rule.equalToJson !== undefined) {
            let expectedObj;
            let actualObj;
            try {
                expectedObj = typeof rule.equalToJson === 'string' ? JSON.parse(rule.equalToJson) : rule.equalToJson;
            } catch (_) {
                return { ok: false, reason: 'Invalid JSON in equalToJson rule.' };
            }
            try {
                actualObj = JSON.parse(rawBody || '');
            } catch (_) {
                return { ok: false, reason: 'Request body is not valid JSON (required by equalToJson).' };
            }
            if (!stableJsonEqual(expectedObj, actualObj)) {
                return { ok: false, reason: 'Request body JSON did not match equalToJson.' };
            }
        } else if (rule.matchesJsonPath !== undefined) {
            let actualObj;
            try {
                actualObj = JSON.parse(rawBody || '');
            } catch (_) {
                return { ok: false, reason: 'Request body is not valid JSON (required by matchesJsonPath).' };
            }
            if (!evaluateJsonPathExpr(actualObj, rule.matchesJsonPath)) {
                return { ok: false, reason: `Request body did not match JSONPath "${rule.matchesJsonPath}".` };
            }
        }
        return { ok: true };
    }

    function evaluateSingleStubMatch(mapping, reqCtx) {
        const reqSpec = (mapping && mapping.request) || {};
        const expectedMethod = (reqSpec.method || 'GET').toUpperCase();

        if (expectedMethod !== 'ANY' && expectedMethod !== reqCtx.method) {
            return { ok: false, reason: `Method mismatch: expects ${expectedMethod}, got ${reqCtx.method}.` };
        }
        if (typeof reqSpec.urlPathPattern === 'string') {
            try {
                const re = new RegExp(`^(?:${reqSpec.urlPathPattern})$`);
                if (!re.test(reqCtx.path)) {
                    return { ok: false, reason: `Path "${reqCtx.path}" did not match regex "${reqSpec.urlPathPattern}".` };
                }
            } catch (_) {
                return { ok: false, reason: `Invalid regex pattern "${reqSpec.urlPathPattern}".` };
            }
        } else if (typeof reqSpec.urlPath === 'string' && reqCtx.path !== reqSpec.urlPath) {
            return { ok: false, reason: `Path mismatch: expects "${reqSpec.urlPath}", got "${reqCtx.path}".` };
        }

        if (reqSpec.queryParameters && typeof reqSpec.queryParameters === 'object') {
            for (const [key, rule] of Object.entries(reqSpec.queryParameters)) {
                const res = evaluateWireMockRule(rule, reqCtx.searchParams.has(key), reqCtx.searchParams.get(key), `Query param "${key}"`);
                if (!res.ok) return res;
            }
        }

        if (reqSpec.headers && typeof reqSpec.headers === 'object') {
            for (const [key, rule] of Object.entries(reqSpec.headers)) {
                const lKey = key.toLowerCase();
                const res = evaluateWireMockRule(rule, reqCtx.headersLower.has(lKey), reqCtx.headersLower.get(lKey), `Header "${key}"`);
                if (!res.ok) return res;
            }
        }

        if (reqSpec.basicAuthCredentials && typeof reqSpec.basicAuthCredentials === 'object') {
            const authVal = reqCtx.headersLower.get('authorization');
            const expUser = String(reqSpec.basicAuthCredentials.username ?? '');
            const expPass = String(reqSpec.basicAuthCredentials.password ?? '');
            if (!authVal || !/^Basic\s+/i.test(authVal)) {
                return { ok: false, reason: 'Missing Basic Authorization header (basicAuthCredentials).' };
            }
            try {
                const decoded = atob(authVal.replace(/^Basic\s+/i, '').trim());
                const colonIdx = decoded.indexOf(':');
                const gotUser = colonIdx >= 0 ? decoded.slice(0, colonIdx) : decoded;
                const gotPass = colonIdx >= 0 ? decoded.slice(colonIdx + 1) : '';
                if (gotUser !== expUser || gotPass !== expPass) {
                    return { ok: false, reason: 'Basic Auth credentials mismatch.' };
                }
            } catch (_) {
                return { ok: false, reason: 'Invalid Base64 in Basic Authorization header.' };
            }
        }

        if (Array.isArray(reqSpec.bodyPatterns) && reqSpec.bodyPatterns.length > 0) {
            for (const rule of reqSpec.bodyPatterns) {
                const res = evaluateBodyPattern(rule, reqCtx.body);
                if (!res.ok) return res;
            }
        }

        return { ok: true, reason: 'Matched' };
    }

    function executePlaygroundTest() {
        const proj = getProjectById(state.activeProjectId);
        if (!proj) return;

        const sendBtn = document.getElementById('playgroundSendBtn');
        const resultBox = document.getElementById('playgroundResultBox');
        const reqMethod = document.getElementById('playgroundMethodSelect').value;
        let fullInput = (document.getElementById('playgroundUrlInput').value || '/').trim() || '/';
        if (!fullInput.startsWith('/')) fullInput = '/' + fullInput;

        const qIdx = fullInput.indexOf('?');
        const reqPath = qIdx >= 0 ? fullInput.slice(0, qIdx) : fullInput;
        const searchParams = new URLSearchParams(qIdx >= 0 ? fullInput.slice(qIdx + 1) : '');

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

        const sentHeaderPairs = collectEffectivePlaygroundHeaders();
        const headersLower = new Map();
        const sentHeadersObj = {};
        sentHeaderPairs.forEach(([k, v]) => {
            headersLower.set(k.toLowerCase(), v);
            sentHeadersObj[k] = [v];
        });

        const pgBodyEl = document.getElementById('playgroundBodyInput');
        const reqBody = pgBodyEl ? pgBodyEl.value : '';
        const reqCtx = {
            method: reqMethod,
            path: reqPath,
            searchParams,
            headersLower,
            body: reqBody
        };

        // Gather all stubs in the project; if a mock is open in Mock Editor, evaluate its live unsaved edits too
        const rawCandidates = db.stubs
            .filter(s => s.projectId === proj.id)
            .map(s => {
                if (state.contextLevel === 'mock' && state.editingStubId === s.id) {
                    syncFormToJson();
                    try {
                        return {
                            id: s.id,
                            name: document.getElementById('mockNameInput').value.trim() || s.name,
                            priority: Math.max(1, parseInt(document.getElementById('mockPriorityInput').value || '1', 10)),
                            enabled: document.getElementById('mockEnabledCheckbox').checked,
                            mapping: JSON.parse(state.currentMappingJson || '{}')
                        };
                    } catch (_) {
                        // fallback to saved
                    }
                }
                let mapping = {};
                try { mapping = JSON.parse(s.mappingJson || '{}'); } catch (_) { mapping = {}; }
                return { id: s.id, name: s.name, priority: s.priority || 1, enabled: s.enabled, mapping };
            });

        if (state.contextLevel === 'mock' && !state.editingStubId) {
            syncFormToJson();
            try {
                rawCandidates.unshift({
                    id: 'draft-new-mock',
                    name: (document.getElementById('mockNameInput').value.trim() || 'New Mock') + ' (Unsaved)',
                    priority: Math.max(1, parseInt(document.getElementById('mockPriorityInput').value || '1', 10)),
                    enabled: document.getElementById('mockEnabledCheckbox').checked,
                    mapping: JSON.parse(state.currentMappingJson || '{}')
                });
            } catch (_) {
                // ignore
            }
        }

        const activeCandidates = rawCandidates
            .filter(c => c.enabled)
            .sort((a, b) => (a.priority || 1) - (b.priority || 1));

        let winningCandidate = null;
        const mismatchNotes = [];
        for (const cand of activeCandidates) {
            const res = evaluateSingleStubMatch(cand.mapping, reqCtx);
            if (res.ok) {
                winningCandidate = cand;
                break;
            }
            mismatchNotes.push(`${cand.name}: ${res.reason}`);
        }

        const matched = Boolean(winningCandidate);
        const respSpec = winningCandidate ? (winningCandidate.mapping.response || {}) : {};
        const configuredDelay = matched ? Math.max(0, parseInt(respSpec.fixedDelayMilliseconds || 0, 10) || 0) : 0;
        const waitMs = Math.min(configuredDelay, 1500);

        sendBtn.disabled = true;
        sendBtn.textContent = 'Sending...';

        setTimeout(() => {
            sendBtn.disabled = false;
            sendBtn.textContent = 'Send Request';

            let statusCode = 404;
            let evalHeaders = { 'Content-Type': 'text/plain' };
            let evalBody = 'Request was not matched.';

            if (matched) {
                statusCode = respSpec.status || 200;
                evalHeaders = {};
                if (respSpec.headers && typeof respSpec.headers === 'object') {
                    Object.entries(respSpec.headers).forEach(([hk, hv]) => {
                        evalHeaders[hk] = evaluateWireMockTemplate(String(hv));
                    });
                }
                if (respSpec.jsonBody !== undefined) {
                    evalBody = JSON.stringify(respSpec.jsonBody, null, 2);
                } else if (typeof respSpec.body === 'string') {
                    evalBody = evaluateWireMockTemplate(respSpec.body);
                } else {
                    evalBody = '';
                }
            }

            const statusBadgeClass = !matched ? 'badge-error' : (statusCode >= 500 ? 'badge-error' : (statusCode >= 400 ? 'badge-warn' : 'badge-ok'));
            const statusName = getHttpStatusName(statusCode);
            const statusLabel = statusName ? `${statusName} (${statusCode})` : `HTTP ${statusCode}`;
            const headersJson = Object.keys(evalHeaders).length > 0 ? JSON.stringify(evalHeaders, null, 2) : '';
            const latencyDisplay = configuredDelay > 0 ? `${configuredDelay + 3} ms (simulated delay: ${configuredDelay} ms)` : '4 ms';

            const summaryText = matched
                ? `Matched Mock: ${winningCandidate.name} (Priority ${winningCandidate.priority || 1})`
                : (activeCandidates.length === 0
                    ? `No active mocks in project "${proj.name}".`
                    : `No active mock matched (checked ${activeCandidates.length} active mock${activeCandidates.length > 1 ? 's' : ''}).`);

            const diagnosticHtml = !matched && mismatchNotes.length > 0
                ? `<div class="mb-3 px-2 py-2 rounded small" style="background: #FBF7F3; border: 1px solid var(--border);"><div class="fw-semibold text-secondary mb-1">Closest checks:</div><ul class="mb-0 ps-3 text-secondary">${mismatchNotes.slice(0, 5).map(n => `<li>${escapeHtml(n)}</li>`).join('')}</ul></div>`
                : '';

            resultBox.classList.remove('hidden');
            resultBox.innerHTML = `
                <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3 pb-2 border-bottom">
                    <div class="d-flex align-items-center gap-2 flex-wrap">
                        <span class="sem-badge ${statusBadgeClass}">${escapeHtml(statusLabel)}</span>
                        <span class="small ${matched ? 'text-success fw-medium' : 'text-danger fw-medium'}">${escapeHtml(summaryText)}</span>
                    </div>
                    <span class="small text-secondary mono">${escapeHtml(latencyDisplay)}</span>
                </div>
                ${diagnosticHtml}
                <div class="row g-3">
                    <div class="col-md-5">
                        <div class="log-detail-label">Response Headers</div>
                        ${renderCodeBox(headersJson ? { text: headersJson, isJson: true, isEmpty: false } : { text: '(empty)', isJson: false, isEmpty: true })}
                    </div>
                    <div class="col-md-7">
                        <div class="log-detail-label">Response Body</div>
                        ${renderCodeBox(formatBodyForViewer(evalBody))}
                    </div>
                </div>
            `;

            if (!db.logs[proj.id]) db.logs[proj.id] = [];
            db.logs[proj.id].unshift({
                id: 'pg-' + Date.now(),
                time: new Date().toISOString(),
                method: reqMethod,
                url: fullInput,
                matched,
                matchedStubId: matched && winningCandidate.id !== 'draft-new-mock' ? winningCandidate.id : null,
                matchedName: matched ? winningCandidate.name : null,
                status: statusCode,
                latencyMs: configuredDelay > 0 ? configuredDelay + 3 : 4,
                reqHeaders: { Host: [`localhost:${proj.port}`], 'User-Agent': ['Mockalatte-Playground'], ...sentHeadersObj },
                reqBody,
                respHeaders: evalHeaders,
                respBody: evalBody
            });
            renderRequestLogs();
        }, waitMs);
    }

    function insertAtCursor(el, snippet) {
        const start = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
        const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : el.value.length;
        el.value = el.value.slice(0, start) + snippet + el.value.slice(end);
        const nextPos = start + snippet.length;
        el.focus();
        el.setSelectionRange(nextPos, nextPos);
    }

    function formatBodyForViewer(raw) {
        if (!raw || !String(raw).trim()) return { text: '(empty)', isJson: false, isEmpty: true };
        try {
            const parsed = JSON.parse(raw);
            return { text: JSON.stringify(parsed, null, 2), isJson: true, isEmpty: false };
        } catch (_) {
            return { text: String(raw), isJson: false, isEmpty: false };
        }
    }

    function highlightJson(text) {
        const tokenRegex = /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|[{}\[\],:])/g;
        let result = '';
        let lastIndex = 0;
        let match;
        while ((match = tokenRegex.exec(text)) !== null) {
            if (match.index > lastIndex) {
                result += escapeHtml(text.slice(lastIndex, match.index));
            }
            const token = match[0];
            if (token.startsWith('"') && token.endsWith(':')) {
                const colonIdx = token.lastIndexOf(':');
                result += `<span class="json-key">${escapeHtml(token.slice(0, colonIdx))}</span><span class="json-punct">${escapeHtml(token.slice(colonIdx))}</span>`;
            } else if (token.startsWith('"')) {
                result += `<span class="json-str">${escapeHtml(token)}</span>`;
            } else if (token === 'true' || token === 'false') {
                result += `<span class="json-bool">${escapeHtml(token)}</span>`;
            } else if (token === 'null') {
                result += `<span class="json-null">${escapeHtml(token)}</span>`;
            } else if (/^-?\d/.test(token)) {
                result += `<span class="json-num">${escapeHtml(token)}</span>`;
            } else {
                result += `<span class="json-punct">${escapeHtml(token)}</span>`;
            }
            lastIndex = tokenRegex.lastIndex;
        }
        if (lastIndex < text.length) {
            result += escapeHtml(text.slice(lastIndex));
        }
        return result;
    }

    function renderCodeBox(input) {
        const info = typeof input === 'string'
            ? { text: input, isJson: true, isEmpty: false }
            : input;
        const innerHtml = info.isEmpty
            ? `<span class="json-empty">(empty)</span>`
            : (info.isJson ? highlightJson(info.text) : escapeHtml(info.text));
        return `
            <div class="code-box">
                ${info.isEmpty ? '' : '<button type="button" class="code-copy-btn" title="Copy to clipboard">Copy</button>'}
                <pre class="code-viewer">${innerHtml}</pre>
            </div>
        `;
    }

    function copyTextToClipboard(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise((resolve, reject) => {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            try {
                document.execCommand('copy');
                resolve();
            } catch (err) {
                reject(err);
            } finally {
                document.body.removeChild(ta);
            }
        });
    }

    function formatLogTimestamp(isoString) {
        if (!isoString) return { display: '', full: '' };
        const d = new Date(isoString);
        if (Number.isNaN(d.getTime())) return { display: String(isoString), full: String(isoString) };

        const pad = n => String(n).padStart(2, '0');
        const datePart = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        const timePart = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        const full = `${datePart} ${timePart}`;

        const now = new Date();
        const isSameDay = d.getFullYear() === now.getFullYear()
            && d.getMonth() === now.getMonth()
            && d.getDate() === now.getDate();

        return { display: isSameDay ? timePart : full, full };
    }

    function renderRequestLogs() {
        const proj = getProjectById(state.activeProjectId);
        if (!proj) return;
        const currentStub = (state.contextLevel === 'mock' && state.editingStubId)
            ? db.stubs.find(s => s.id === state.editingStubId)
            : null;

        const filterSelect = document.getElementById('logFilterSelect');
        if (currentStub) {
            filterSelect.innerHTML = `
                <option value="mock">This Mock: ${escapeHtml(currentStub.name)}</option>
                <option value="all">All Requests</option>
                <option value="matched">Matched Only</option>
                <option value="unmatched">Unmatched Only</option>
            `;
            if (!['mock', 'all', 'matched', 'unmatched'].includes(state.logFilter)) {
                state.logFilter = 'mock';
            }
        } else {
            filterSelect.innerHTML = `
                <option value="all">All Requests</option>
                <option value="matched">Matched Only</option>
                <option value="unmatched">Unmatched Only</option>
            `;
            if (state.logFilter === 'mock') {
                state.logFilter = 'all';
            }
        }
        filterSelect.value = state.logFilter;

        const allProjectLogs = db.logs[proj.id] || [];
        const logs = allProjectLogs.filter(item => {
            if (state.logFilter === 'mock' && currentStub) {
                return item.matched && item.matchedStubId === currentStub.id;
            }
            if (state.logFilter === 'matched') return item.matched;
            if (state.logFilter === 'unmatched') return !item.matched;
            return true;
        });

        const chipCount = currentStub
            ? allProjectLogs.filter(item => item.matched && item.matchedStubId === currentStub.id).length
            : allProjectLogs.length;
        document.getElementById('logsCountChip').textContent = String(chipCount);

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
            return `
            <article class="card p-3">
                <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
                    <div class="d-flex align-items-center flex-wrap gap-2">
                        <span class="method-badge method-${escapeHtml(log.method)}">${escapeHtml(log.method)}</span>
                        <code>${escapeHtml(log.url)}</code>
                        ${log.matched
                            ? `<span class="sem-badge badge-ok">MATCHED: ${escapeHtml(log.matchedName)}</span>`
                            : `<span class="sem-badge badge-warn">UNMATCHED</span>`}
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

    // ==================== RENDER USERS VIEW (ADMIN) ====================
    function renderUsersView() {
        const q = state.userSearch.trim().toLowerCase();
        const filtered = db.users.filter(u => !q || u.username.toLowerCase().includes(q));

        const listContainer = document.getElementById('userListContainer');
        if (filtered.length === 0) {
            listContainer.innerHTML = `<div class="empty-box py-4">No users found.</div>`;
        } else {
            listContainer.innerHTML = filtered.map(u => {
                const assignedHtml = u.role === 'ADMIN'
                    ? `<span class="sem-badge badge-ok">All Projects</span>`
                    : (u.projectIds.length === 0
                        ? `<span class="sem-badge badge-muted">No projects assigned</span>`
                        : u.projectIds.map(pid => {
                            const p = getProjectById(pid);
                            return p ? `<span class="port-badge">${escapeHtml(p.name)} :${p.port}</span>` : '';
                        }).join(' '));

                return `
                    <article class="user-card ${state.editingUserId === u.id ? 'selected' : ''}" data-select-user="${u.id}">
                        <div class="d-flex align-items-center justify-content-between">
                            <div class="d-flex align-items-center gap-2">
                                <strong style="font-size:14px;">${escapeHtml(u.username)}</strong>
                                <span class="role-tag ${u.role === 'ADMIN' ? 'admin' : 'user'}">${u.role}</span>
                            </div>
                            <span class="sem-badge ${u.enabled ? 'badge-ok' : 'badge-stopped'}">${u.enabled ? 'Active' : 'Inactive'}</span>
                        </div>
                        <div class="d-flex flex-wrap gap-1 mt-2">
                            ${assignedHtml}
                        </div>
                    </article>
                `;
            }).join('');
        }

        renderUserForm();
    }

    function renderUserForm() {
        const editingUser = state.editingUserId ? db.users.find(u => u.id === state.editingUserId) : null;

        const nameInput = document.getElementById('userNameInput');
        const passInput = document.getElementById('userPasswordInput');
        const roleSelect = document.getElementById('userRoleSelect');
        const enabledInput = document.getElementById('userEnabledCheckbox');
        const deleteUserBtn = document.getElementById('deleteUserBtn');

        document.getElementById('userFormError').classList.add('hidden');

        if (editingUser) {
            const isProtected = editingUser.username === 'admin' || editingUser.username === state.currentUsername;
            nameInput.value = editingUser.username;
            nameInput.disabled = editingUser.username === 'admin';
            passInput.value = '';
            passInput.placeholder = 'Leave blank to keep current password';
            roleSelect.value = editingUser.role;
            roleSelect.disabled = isProtected;
            enabledInput.checked = editingUser.enabled;
            enabledInput.disabled = isProtected;
            deleteUserBtn.classList.toggle('hidden', isProtected);
        } else {
            nameInput.value = '';
            nameInput.disabled = false;
            passInput.value = '';
            passInput.placeholder = 'Enter password';
            roleSelect.value = 'DEVELOPER';
            roleSelect.disabled = false;
            enabledInput.checked = true;
            enabledInput.disabled = false;
            deleteUserBtn.classList.add('hidden');
        }

        const selectedIds = editingUser ? editingUser.projectIds : [];
        const grid = document.getElementById('projectCheckboxGrid');
        grid.innerHTML = db.projects.map(p => `
            <div class="col-sm-6">
                <label class="assign-tile">
                    <div class="d-flex align-items-center gap-2">
                        <input type="checkbox" class="form-check-input mt-0 assign-proj-cb" value="${p.id}" ${selectedIds.includes(p.id) ? 'checked' : ''}>
                        <strong>${escapeHtml(p.name)}</strong>
                    </div>
                    <span class="port-badge">:${p.port}</span>
                </label>
            </div>
        `).join('');

        updateRoleAssignmentNotice();
    }

    function updateRoleAssignmentNotice() {
        const isRoleAdmin = document.getElementById('userRoleSelect').value === 'ADMIN';
        document.getElementById('adminAllAccessNotice').classList.toggle('hidden', !isRoleAdmin);
        document.getElementById('projectCheckboxGrid').classList.toggle('hidden', isRoleAdmin);
    }

    // ==================== EVENTS ====================
    function bindEvents() {
        document.getElementById('brandHomeLink').addEventListener('click', (e) => {
            if (state.activeView === 'users') {
                e.preventDefault();
                state.activeView = 'projects';
                renderAll();
            }
        });

        document.getElementById('navUsersBtn').addEventListener('click', () => {
            state.activeView = state.activeView === 'users' ? 'projects' : 'users';
            renderAll();
        });

        document.getElementById('backToProjectsBtn').addEventListener('click', () => {
            state.activeView = 'projects';
            renderAll();
        });

        document.getElementById('treeSearchInput').addEventListener('input', (e) => {
            state.treeSearch = e.target.value;
            renderSidebarTree();
        });

        document.getElementById('treeFilterMenu').addEventListener('click', (e) => {
            const item = e.target.closest('.dropdown-item[data-filter]');
            if (!item) return;
            state.treeFilter = item.dataset.filter;
            document.querySelectorAll('#treeFilterMenu .dropdown-item').forEach(p => p.classList.remove('active'));
            item.classList.add('active');

            const filterBtn = document.getElementById('treeFilterBtn');
            const filterDot = document.getElementById('treeFilterDot');
            const isFiltered = state.treeFilter !== 'all';
            filterDot.classList.toggle('hidden', !isFiltered);
            if (state.treeFilter === 'enabled') {
                filterDot.style.background = 'var(--sem-green-text)';
            } else if (state.treeFilter === 'disabled') {
                filterDot.style.background = 'var(--sem-red-text)';
            }
            filterBtn.classList.toggle('btn-soft', isFiltered);
            filterBtn.classList.toggle('btn-outline-secondary', !isFiltered);
            filterBtn.title = `Filter status mock (${item.textContent.trim()})`;
            renderSidebarTree();
        });

        // Sidebar Tree Click Delegation
        document.getElementById('projectTreeContainer').addEventListener('click', (e) => {
            const chevronBtn = e.target.closest('[data-chevron-project]');
            if (chevronBtn) {
                e.stopPropagation();
                const pid = parseInt(chevronBtn.dataset.chevronProject, 10);
                const proj = getProjectById(pid);
                if (proj) {
                    proj.expanded = !proj.expanded;
                    renderSidebarTree();
                }
                return;
            }

            const addMockBtn = e.target.closest('[data-add-mock-project]');
            if (addMockBtn) {
                e.stopPropagation();
                const pid = parseInt(addMockBtn.dataset.addMockProject, 10);
                const proj = getProjectById(pid);
                if (proj) proj.expanded = true;
                state.activeProjectId = pid;
                state.editingStubId = null;
                state.contextLevel = 'mock';
                state.activeWsTab = 'editor';
                state.logFilter = 'all';
                renderSidebarTree();
                renderWorkspace();
                document.getElementById('mockNameInput').focus();
                return;
            }

            const mockItem = e.target.closest('.tree-mock-item');
            if (mockItem) {
                state.activeProjectId = parseInt(mockItem.dataset.projectId, 10);
                state.editingStubId = mockItem.dataset.stubId;
                state.contextLevel = 'mock';
                state.activeWsTab = 'editor';
                state.logFilter = 'mock';
                state.playgroundDirty = false;
                renderSidebarTree();
                renderWorkspace();
                return;
            }

            const projHeader = e.target.closest('[data-select-project]');
            if (projHeader) {
                const pid = parseInt(projHeader.dataset.selectProject, 10);
                const proj = getProjectById(pid);
                if (!proj) return;
                state.activeProjectId = pid;
                state.editingStubId = null;
                state.contextLevel = 'project';
                state.activeWsTab = 'detail';
                state.logFilter = 'all';
                state.playgroundDirty = false;
                renderSidebarTree();
                renderWorkspace();
            }
        });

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
        document.getElementById('wsBaseUrlCopyBtn').addEventListener('click', () => {
            const btn = document.getElementById('wsBaseUrlCopyBtn');
            const url = btn.dataset.baseUrl || '';
            if (!url) return;
            copyTextToClipboard(url)
                .then(() => showToast(`Copied Base URL: ${url}`))
                .catch(() => showToast('Unable to copy Base URL', true));
        });

        // Workspace Tabs
        document.querySelectorAll('[data-ws-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.activeWsTab = btn.dataset.wsTab;
                renderWorkspace();
            });
        });

        // Detail Project Form & Port Check
        const detailPortInput = document.getElementById('detailProjectPortInput');
        const detailPortCheckResult = document.getElementById('detailPortCheckResult');
        detailPortInput.addEventListener('input', () => {
            detailPortCheckResult.className = 'alert py-2 px-3 mt-2 mb-0 small hidden';
            detailPortCheckResult.textContent = '';
        });

        document.getElementById('detailTestPortBtn').addEventListener('click', () => {
            const port = parseInt(detailPortInput.value, 10);
            const result = checkPortAvailability(port, state.activeProjectId);
            detailPortCheckResult.textContent = result.message;
            detailPortCheckResult.className = `alert py-2 px-3 mt-2 mb-0 small ${result.ok ? 'alert-coffee-ok' : 'alert-coffee-err'}`;
        });

        document.getElementById('detailProjectForm').addEventListener('submit', (e) => {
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
            if (db.projects.some(p => p.id !== proj.id && p.name.toLowerCase() === newName.toLowerCase())) {
                errBox.textContent = `Project name "${newName}" is already used by another project.`;
                errBox.classList.remove('hidden');
                return;
            }
            const portCheck = checkPortAvailability(newPort, proj.id);
            if (!portCheck.ok) {
                errBox.textContent = portCheck.message;
                errBox.classList.remove('hidden');
                return;
            }

            proj.name = newName;
            proj.port = newPort;
            proj.description = newDesc;
            proj.enabled = newEnabled;
            proj.running = newEnabled;
            renderAll();
            showToast(`Project "${proj.name}" (:${proj.port}) saved`);
        });

        document.getElementById('confirmModalOkBtn').addEventListener('click', () => {
            bootstrap.Modal.getOrCreateInstance(document.getElementById('confirmModal')).hide();
            if (typeof pendingConfirmAction === 'function') {
                const action = pendingConfirmAction;
                pendingConfirmAction = null;
                action();
            }
        });

        document.getElementById('deleteProjectBtn').addEventListener('click', () => {
            const proj = getProjectById(state.activeProjectId);
            if (!proj) return;
            openConfirmModal({
                title: 'Delete Project',
                message: `Delete project "${proj.name}" (port ${proj.port}) and all its mocks?`,
                confirmLabel: 'Delete Project',
                onConfirm: () => {
                    db.stubs = db.stubs.filter(s => s.projectId !== proj.id);
                    db.users.forEach(u => {
                        u.projectIds = u.projectIds.filter(id => id !== proj.id);
                    });
                    db.projects = db.projects.filter(p => p.id !== proj.id);
                    state.activeProjectId = null;
                    state.editingStubId = null;
                    state.contextLevel = 'project';
                    state.activeWsTab = 'detail';
                    state.logFilter = 'all';
                    renderAll();
                    showToast(`Project "${proj.name}" deleted`);
                }
            });
        });

        // Two-way JSON sync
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

        document.getElementById('mockResponseBodyTextarea').addEventListener('input', syncFormToJson);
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
        bindJsonHighlightEvents('mockResponseBodyTextarea', 'mockResponseBodyHighlight');
        bindJsonHighlightEvents(
            'reqBodyPatternTextarea',
            'reqBodyPatternHighlight',
            () => document.getElementById('reqBodyMatchTypeSelect').value === 'equalToJson'
        );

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
                    }, 1500);
                })
                .catch(() => {
                    showToast('Unable to copy to clipboard', true);
                });
        });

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

        document.getElementById('mockForm').addEventListener('submit', (e) => {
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

            syncFormToJson();
            const parsed = JSON.parse(state.currentMappingJson || '{}');

            const payload = {
                projectId,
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

            if (state.editingStubId) {
                const idx = db.stubs.findIndex(s => s.id === state.editingStubId);
                if (idx >= 0) {
                    db.stubs[idx] = { ...db.stubs[idx], ...payload };
                }
                showToast(`Mock "${payload.name}" updated`);
            } else {
                const newId = generateUuid();
                db.stubs.unshift({ id: newId, ...payload });
                state.editingStubId = newId;
                showToast(`Mock "${payload.name}" added`);
            }

            state.activeProjectId = projectId;
            state.contextLevel = 'mock';
            state.logFilter = 'mock';
            const proj = getProjectById(projectId);
            if (proj) proj.expanded = true;
            renderSidebarTree();
            renderWorkspace();
        });

        document.getElementById('deleteSingleMockBtn').addEventListener('click', () => {
            const stub = db.stubs.find(s => s.id === state.editingStubId);
            if (!stub) return;
            openConfirmModal({
                title: 'Delete Mock',
                message: `Delete mock "${stub.name}" (${stub.method} ${stub.urlPattern})?`,
                confirmLabel: 'Delete Mock',
                onConfirm: () => {
                    db.stubs = db.stubs.filter(s => s.id !== stub.id);
                    state.editingStubId = null;
                    state.contextLevel = 'project';
                    state.activeWsTab = 'detail';
                    state.logFilter = 'all';
                    renderSidebarTree();
                    renderWorkspace();
                    showToast(`Mock "${stub.name}" deleted`);
                }
            });
        });

        // Logs Events
        let autoRefreshTimer = null;
        let isRefreshingLogs = false;
        const autoRefreshCb = document.getElementById('autoRefreshLogsCheckbox');
        const autoRefreshSpinner = document.getElementById('autoRefreshSpinner');
        const refreshLogsBtn = document.getElementById('refreshLogsBtn');
        const logsOverlay = document.getElementById('logsLoadingOverlay');

        function triggerLogsRefresh(isManual = false) {
            if (isRefreshingLogs || state.activeWsTab !== 'logs') return;
            isRefreshingLogs = true;
            if (isManual) {
                logsOverlay.classList.remove('hidden');
            } else {
                autoRefreshSpinner.classList.remove('hidden');
            }
            refreshLogsBtn.disabled = true;

            setTimeout(() => {
                renderRequestLogs();
                logsOverlay.classList.add('hidden');
                autoRefreshSpinner.classList.add('hidden');
                refreshLogsBtn.disabled = autoRefreshCb.checked;
                isRefreshingLogs = false;
                if (isManual) {
                    showToast('Request logs refreshed');
                }
            }, 450);
        }

        autoRefreshCb.addEventListener('change', () => {
            clearInterval(autoRefreshTimer);
            autoRefreshTimer = null;
            refreshLogsBtn.disabled = autoRefreshCb.checked || isRefreshingLogs;
            if (autoRefreshCb.checked) {
                triggerLogsRefresh(false);
                autoRefreshTimer = setInterval(() => {
                    if (state.activeWsTab === 'logs') {
                        triggerLogsRefresh(false);
                    }
                }, 5000);
            }
        });

        refreshLogsBtn.addEventListener('click', () => {
            triggerLogsRefresh(true);
        });

        document.getElementById('logFilterSelect').addEventListener('change', (e) => {
            state.logFilter = e.target.value;
            renderRequestLogs();
        });

        document.getElementById('logListContainer').addEventListener('click', (e) => {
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
        document.getElementById('clearLogsBtn').addEventListener('click', () => {
            const proj = getProjectById(state.activeProjectId);
            if (!proj) return;
            openConfirmModal({
                title: 'Clear Request Logs',
                message: `Clear all request logs for project "${proj.name}" (:${proj.port})?`,
                confirmLabel: 'Clear Logs',
                onConfirm: () => {
                    db.logs[proj.id] = [];
                    renderWorkspace();
                    showToast(`Request logs for "${proj.name}" cleared`);
                }
            });
        });

        // New Project Modal (Bootstrap Modal)
        const modalEl = document.getElementById('newProjectModal');
        const projectModal = bootstrap.Modal.getOrCreateInstance(modalEl);
        const portCheckResult = document.getElementById('portCheckResult');
        const newPortInput = document.getElementById('newProjectPortInput');

        function clearPortCheckResult() {
            portCheckResult.className = 'alert py-2 px-3 mt-2 mb-0 small hidden';
            portCheckResult.textContent = '';
        }

        document.getElementById('openNewProjectBtn').addEventListener('click', () => {
            document.getElementById('newProjectError').classList.add('hidden');
            clearPortCheckResult();
            document.getElementById('newProjectForm').reset();
            document.getElementById('newProjectEnabledInput').checked = true;
            projectModal.show();
            modalEl.addEventListener('shown.bs.modal', () => {
                document.getElementById('newProjectNameInput').focus();
            }, { once: true });
        });
        newPortInput.addEventListener('input', clearPortCheckResult);

        document.getElementById('testPortConnectionBtn').addEventListener('click', () => {
            const port = parseInt(newPortInput.value, 10);
            const result = checkPortAvailability(port, null);
            portCheckResult.textContent = result.message;
            portCheckResult.className = `alert py-2 px-3 mt-2 mb-0 small ${result.ok ? 'alert-coffee-ok' : 'alert-coffee-err'}`;
        });

        document.getElementById('newProjectForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const errBox = document.getElementById('newProjectError');
            errBox.classList.add('hidden');

            const name = document.getElementById('newProjectNameInput').value.trim();
            const port = parseInt(document.getElementById('newProjectPortInput').value, 10);
            const description = document.getElementById('newProjectDescInput').value.trim();
            const enabled = document.getElementById('newProjectEnabledInput').checked;

            if (!name || !port) {
                errBox.textContent = 'Project and Port are required.';
                errBox.classList.remove('hidden');
                return;
            }
            if (db.projects.some(p => p.port === port)) {
                errBox.textContent = `Port ${port} is already used by another project.`;
                errBox.classList.remove('hidden');
                return;
            }
            if (db.projects.some(p => p.name.toLowerCase() === name.toLowerCase())) {
                errBox.textContent = `Project name "${name}" already exists.`;
                errBox.classList.remove('hidden');
                return;
            }

            const newId = Math.max(0, ...db.projects.map(p => p.id)) + 1;
            db.projects.push({
                id: newId,
                name,
                port,
                description,
                enabled,
                running: enabled,
                expanded: true
            });
            db.logs[newId] = [];
            state.activeProjectId = newId;
            state.editingStubId = null;
            state.contextLevel = 'project';
            state.activeWsTab = 'detail';
            state.logFilter = 'all';
            projectModal.hide();
            renderAll();
            showToast(`Project "${name}" (:${port}) created`);
        });

        // Users & Project Assignment Events
        document.getElementById('userSearchInput').addEventListener('input', (e) => {
            state.userSearch = e.target.value;
            renderUsersView();
        });
        document.getElementById('newUserBtn').addEventListener('click', () => {
            state.editingUserId = null;
            renderUsersView();
            document.getElementById('userNameInput').focus();
        });
        document.getElementById('userRoleSelect').addEventListener('change', updateRoleAssignmentNotice);

        document.getElementById('userListContainer').addEventListener('click', (e) => {
            const card = e.target.closest('.user-card[data-select-user]');
            if (!card) return;
            state.editingUserId = parseInt(card.dataset.selectUser, 10);
            renderUsersView();
        });

        document.getElementById('deleteUserBtn').addEventListener('click', () => {
            const u = state.editingUserId ? db.users.find(x => x.id === state.editingUserId) : null;
            if (!u || u.username === state.currentUsername || u.username === 'admin') return;
            openConfirmModal({
                title: 'Delete User',
                message: `Delete user "${u.username}" and remove their project access?`,
                confirmLabel: 'Delete User',
                onConfirm: () => {
                    db.users = db.users.filter(x => x.id !== u.id);
                    state.editingUserId = null;
                    renderAll();
                    showToast(`User "${u.username}" deleted`);
                }
            });
        });

        document.getElementById('userForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const errBox = document.getElementById('userFormError');
            errBox.classList.add('hidden');

            const username = document.getElementById('userNameInput').value.trim();
            const password = document.getElementById('userPasswordInput').value;
            const role = document.getElementById('userRoleSelect').value;
            const enabled = document.getElementById('userEnabledCheckbox').checked;
            const projectIds = role === 'ADMIN'
                ? []
                : [...document.querySelectorAll('.assign-proj-cb:checked')].map(cb => parseInt(cb.value, 10));

            if (!username) {
                errBox.textContent = 'Username is required.';
                errBox.classList.remove('hidden');
                return;
            }
            if (!state.editingUserId && !password) {
                errBox.textContent = 'Password is required for a new user.';
                errBox.classList.remove('hidden');
                return;
            }

            if (state.editingUserId) {
                const user = db.users.find(u => u.id === state.editingUserId);
                if (user) {
                    const isProtected = user.username === 'admin' || user.username === state.currentUsername;
                    if (isProtected && (role !== user.role || !enabled)) {
                        errBox.textContent = 'Default admin or the currently signed-in account cannot be demoted or disabled.';
                        errBox.classList.remove('hidden');
                        return;
                    }
                    const remainingActiveAdmins = db.users.filter(
                        u => u.id !== user.id && u.role === 'ADMIN' && u.enabled
                    ).length;
                    if (user.role === 'ADMIN' && (role !== 'ADMIN' || !enabled) && remainingActiveAdmins === 0) {
                        errBox.textContent = 'At least one active ADMIN account is required.';
                        errBox.classList.remove('hidden');
                        return;
                    }
                    user.username = username;
                    user.role = role;
                    user.enabled = enabled;
                    user.projectIds = projectIds;
                    showToast(`User "${username}" & project access updated`);
                }
            } else {
                if (db.users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
                    errBox.textContent = `Username "${username}" is already taken.`;
                    errBox.classList.remove('hidden');
                    return;
                }
                const newId = Math.max(0, ...db.users.map(u => u.id)) + 1;
                db.users.push({ id: newId, username, role, enabled, projectIds });
                state.editingUserId = newId;
                showToast(`User "${username}" added`);
            }

            renderAll();
        });
    }

    function renderAll() {
        renderTopbar();
        renderSidebarTree();
        renderWorkspace();
        if (isAdmin()) renderUsersView();
    }

    document.addEventListener('DOMContentLoaded', () => {
        populateHttpStatusSelect();
        bindEvents();
        renderAll();
    });
})();
