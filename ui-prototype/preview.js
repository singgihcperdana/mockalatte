(function () {
    'use strict';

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
                role: 'USER',
                enabled: true,
                projectIds: [1, 2] // product & finance
            },
            {
                id: 3,
                username: 'tono',
                role: 'USER',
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
                    id: 'a1b2c3d4-1111-4000-8000-000000000001',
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
                    id: 'a1b2c3d4-1111-4000-8000-000000000002',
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
                    id: 'a1b2c3d4-1111-4000-8000-000000000003',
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
                    id: 'b2c3d4e5-2222-4000-8000-000000000001',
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
                    id: 'b2c3d4e5-2222-4000-8000-000000000002',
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
                    id: 'c3d4e5f6-3333-4000-8000-000000000001',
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
                    time: '21:42:10',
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
                    time: '21:40:03',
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
                    time: '21:38:55',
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
        activeWsTab: 'editor',  // 'detail' | 'editor' | 'logs'
        activeProjectId: 1,
        editingStubId: 'a1b2c3d4-1111-4000-8000-000000000001',
        logFilter: 'mock',      // 'all' | 'matched' | 'unmatched' | 'mock'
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
        bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 5000 }).show();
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
        const simSelect = document.getElementById('simUserSelect');
        simSelect.innerHTML = db.users.map(u =>
            `<option value="${escapeHtml(u.username)}" ${u.username === state.currentUsername ? 'selected' : ''}>
                ${escapeHtml(u.username)} (${u.role})
            </option>`
        ).join('');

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

        document.getElementById('navProjectsBtn').classList.toggle('active', state.activeView === 'projects');
        document.getElementById('navUsersBtn').classList.toggle('active', state.activeView === 'users');

        document.getElementById('workspaceView').classList.toggle('hidden', state.activeView !== 'projects');
        document.getElementById('usersView').classList.toggle('hidden', state.activeView !== 'users');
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

            const childrenHtml = filteredStubs.length === 0
                ? `<div class="tree-empty-child">No mocks match the current filter</div>`
                : filteredStubs.map(s => {
                    const isSelected = s.id === state.editingStubId;
                    return `
                        <div class="tree-mock-item ${isSelected ? 'selected' : ''} ${!s.enabled ? 'disabled-mock' : ''}"
                             data-stub-id="${escapeHtml(s.id)}" data-project-id="${proj.id}">
                            <div class="tree-mock-main">
                                <div class="tree-mock-top">
                                    <span class="method-badge method-${escapeHtml(s.method)}">${escapeHtml(s.method)}</span>
                                    <span class="tree-mock-name">${escapeHtml(s.name)}</span>
                                </div>
                                <div class="tree-mock-url">${escapeHtml(s.urlPattern)}</div>
                            </div>
                            <span class="onoff-pill ${s.enabled ? 'on' : 'off'}">${s.enabled ? 'ON' : 'OFF'}</span>
                        </div>
                    `;
                }).join('');

            return `
                <div class="tree-project ${isActiveProject ? 'active-project' : ''}" data-project-id="${proj.id}">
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
        document.getElementById('wsHeaderNewMockBtn').classList.toggle('hidden', !isProjectCtx);

        const breadcrumb = document.getElementById('wsBreadcrumb');
        breadcrumb.classList.toggle('hidden', isProjectCtx);
        if (!isProjectCtx) {
            document.getElementById('breadcrumbProjectBtn').textContent = `${proj.name} (:${proj.port})`;
            document.getElementById('breadcrumbMockLabel').textContent = currentStub ? currentStub.name : 'New Mock';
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
        document.getElementById('wsLogsPane').classList.toggle('hidden', !showLogsTab || state.activeWsTab !== 'logs');

        renderProjectDetail();
        renderMockEditor();
        renderRequestLogs();
    }

    function renderProjectDetail() {
        const proj = getProjectById(state.activeProjectId);
        if (!proj) return;

        const stubCount = db.stubs.filter(s => s.projectId === proj.id).length;
        const activeStubCount = db.stubs.filter(s => s.projectId === proj.id && s.enabled).length;

        document.getElementById('detailProjectHeading').textContent = `Project Details: ${proj.name}`;
        document.getElementById('detailProjectBaseUrl').innerHTML =
            `Endpoint base URL: <code>http://localhost:${proj.port}</code>`;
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
        document.getElementById('detailUserReadonlyNotice').classList.toggle('hidden', admin);
        document.getElementById('toggleProjectBtn').textContent = proj.enabled ? 'Disable Port' : 'Enable Port';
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
        return { ok: true, message: `Available: Port ${port} is free and ready for WireMock.` };
    }

    function renderMockEditor() {
        const proj = getProjectById(state.activeProjectId);
        if (!proj) return;

        const stub = state.editingStubId ? db.stubs.find(s => s.id === state.editingStubId) : null;
        state.syncLock = true;
        try {
            if (stub) {
                document.getElementById('editorHeading').textContent = `Edit Mock: ${stub.name}`;
                document.getElementById('editorSubheading').innerHTML =
                    `Project <strong>${escapeHtml(proj.name)} (:${proj.port})</strong> · Live sync to WireMock`;
                document.getElementById('createNewMockTopBtn').classList.remove('hidden');
                document.getElementById('editOnlyActions').classList.remove('hidden');
                document.getElementById('toggleSingleMockBtn').textContent = stub.enabled ? 'Disable' : 'Enable';

                document.getElementById('mockNameInput').value = stub.name;
                document.getElementById('mockPriorityInput').value = stub.priority;
                document.getElementById('mockMethodSelect').value = stub.method;
                document.getElementById('mockMatchTypeSelect').value = stub.urlMatchType;
                document.getElementById('mockUrlInput').value = stub.urlPattern;
                document.getElementById('mockStatusInput').value = stub.statusCode;
                document.getElementById('mockDelayInput').value = stub.delayMs;
                document.getElementById('mockEnabledCheckbox').checked = stub.enabled;
                document.getElementById('mockJsonTextarea').value = stub.mappingJson;
            } else {
                document.getElementById('editorHeading').textContent = `New Mock in ${proj.name}`;
                document.getElementById('editorSubheading').innerHTML =
                    `Create a new stub for project <strong>${escapeHtml(proj.name)} (:${proj.port})</strong>`;
                document.getElementById('createNewMockTopBtn').classList.add('hidden');
                document.getElementById('editOnlyActions').classList.add('hidden');

                document.getElementById('mockNameInput').value = 'New Mock Endpoint';
                document.getElementById('mockPriorityInput').value = 1;
                document.getElementById('mockMethodSelect').value = 'GET';
                document.getElementById('mockMatchTypeSelect').value = 'urlPath';
                document.getElementById('mockUrlInput').value = `/api/v1/${proj.name}/sample`;
                document.getElementById('mockStatusInput').value = 200;
                document.getElementById('mockDelayInput').value = 0;
                document.getElementById('mockEnabledCheckbox').checked = true;
                document.getElementById('mockJsonTextarea').value = JSON.stringify({
                    name: 'New Mock Endpoint',
                    priority: 1,
                    request: { method: 'GET', urlPath: `/api/v1/${proj.name}/sample` },
                    response: {
                        status: 200,
                        headers: { 'Content-Type': 'application/json' },
                        jsonBody: { ok: true, service: proj.name }
                    }
                }, null, 2);
            }
            setJsonValidUI(true, '');
            document.getElementById('mockFormError').classList.add('hidden');
        } finally {
            state.syncLock = false;
        }
    }

    function setJsonValidUI(isValid, errMsg) {
        const badge = document.getElementById('jsonStatusBadge');
        const err = document.getElementById('jsonSyntaxError');
        if (isValid) {
            badge.textContent = 'JSON Valid';
            badge.className = 'sem-badge badge-ok';
            err.classList.add('hidden');
        } else {
            badge.textContent = 'Invalid JSON';
            badge.className = 'sem-badge badge-error';
            err.textContent = errMsg;
            err.classList.remove('hidden');
        }
    }

    function syncFormToJson() {
        if (state.syncLock) return;
        state.syncLock = true;
        try {
            const textarea = document.getElementById('mockJsonTextarea');
            let obj;
            try {
                obj = JSON.parse(textarea.value);
                if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('Must be a JSON object');
            } catch (_) {
                setJsonValidUI(false, 'Fix JSON syntax before syncing.');
                return;
            }

            obj.name = document.getElementById('mockNameInput').value.trim();
            obj.priority = Math.max(1, parseInt(document.getElementById('mockPriorityInput').value || '1', 10));
            obj.request = obj.request && typeof obj.request === 'object' ? obj.request : {};
            obj.request.method = document.getElementById('mockMethodSelect').value;
            delete obj.request.urlPath;
            delete obj.request.urlPathPattern;
            delete obj.request.url;
            obj.request[document.getElementById('mockMatchTypeSelect').value] = document.getElementById('mockUrlInput').value;

            obj.response = obj.response && typeof obj.response === 'object' ? obj.response : {};
            obj.response.status = parseInt(document.getElementById('mockStatusInput').value || '200', 10) || 200;
            const delay = Math.max(0, parseInt(document.getElementById('mockDelayInput').value || '0', 10) || 0);
            if (delay > 0) obj.response.fixedDelayMilliseconds = delay;
            else delete obj.response.fixedDelayMilliseconds;

            textarea.value = JSON.stringify(obj, null, 2);
            setJsonValidUI(true, '');
        } finally {
            state.syncLock = false;
        }
    }

    function syncJsonToForm() {
        if (state.syncLock) return;
        state.syncLock = true;
        try {
            const raw = document.getElementById('mockJsonTextarea').value;
            let obj;
            try {
                obj = JSON.parse(raw);
                if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
                    throw new Error('Mapping JSON must be a JSON object');
                }
            } catch (err) {
                setJsonValidUI(false, 'JSON Syntax Error: ' + err.message);
                return;
            }
            setJsonValidUI(true, '');

            if (typeof obj.name === 'string') document.getElementById('mockNameInput').value = obj.name;
            if (typeof obj.priority === 'number') document.getElementById('mockPriorityInput').value = obj.priority;
            if (obj.request && typeof obj.request === 'object') {
                if (typeof obj.request.method === 'string') {
                    document.getElementById('mockMethodSelect').value = obj.request.method.toUpperCase();
                }
                if (typeof obj.request.urlPath === 'string') {
                    document.getElementById('mockMatchTypeSelect').value = 'urlPath';
                    document.getElementById('mockUrlInput').value = obj.request.urlPath;
                } else if (typeof obj.request.urlPathPattern === 'string') {
                    document.getElementById('mockMatchTypeSelect').value = 'urlPathPattern';
                    document.getElementById('mockUrlInput').value = obj.request.urlPathPattern;
                } else if (typeof obj.request.url === 'string') {
                    document.getElementById('mockMatchTypeSelect').value = 'url';
                    document.getElementById('mockUrlInput').value = obj.request.url;
                }
            }
            if (obj.response && typeof obj.response === 'object') {
                if (typeof obj.response.status === 'number') {
                    document.getElementById('mockStatusInput').value = obj.response.status;
                }
                document.getElementById('mockDelayInput').value =
                    typeof obj.response.fixedDelayMilliseconds === 'number' ? obj.response.fixedDelayMilliseconds : 0;
            }
        } finally {
            state.syncLock = false;
        }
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
        if (logs.length === 0) {
            container.innerHTML = `
                <div class="empty-box">
                    <p style="margin:0 0 6px;"><strong>No request logs yet</strong> for project <code>${escapeHtml(proj.name)}</code>.</p>
                    <p class="small" style="margin:0;">Click <strong>+ Simulate Incoming Request</strong> above to preview log entries.</p>
                </div>`;
            return;
        }

        container.innerHTML = logs.map(log => `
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
                        <span class="small text-secondary mono">${escapeHtml(log.time)}</span>
                    </div>
                </div>
                <details class="mt-2 pt-2 border-top">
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
        `).join('');
    }

    // ==================== RENDER USERS VIEW (ADMIN) ====================
    function renderUsersView() {
        const q = state.userSearch.trim().toLowerCase();
        const filtered = db.users.filter(u => !q || u.username.toLowerCase().includes(q));

        const listContainer = document.getElementById('userListContainer');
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
                <article class="user-card ${state.editingUserId === u.id ? 'selected' : ''}">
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
                    <div class="d-flex gap-2 mt-2">
                        <button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" style="font-size:12px;" data-edit-user="${u.id}">Edit &amp; Assign Projects</button>
                        ${u.username !== state.currentUsername
                            ? `<button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" style="font-size:12px;" data-toggle-user="${u.id}">${u.enabled ? 'Disable' : 'Enable'}</button>
                               <button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" style="font-size:12px;" data-delete-user="${u.id}">Delete</button>`
                            : ''}
                    </div>
                </article>
            `;
        }).join('');

        renderUserForm();
    }

    function renderUserForm() {
        const editingUser = state.editingUserId ? db.users.find(u => u.id === state.editingUserId) : null;
        document.getElementById('userFormTitle').textContent = editingUser
            ? `Edit User: ${editingUser.username}`
            : 'Add New User';

        const nameInput = document.getElementById('userNameInput');
        const passInput = document.getElementById('userPasswordInput');
        const roleSelect = document.getElementById('userRoleSelect');
        const enabledInput = document.getElementById('userEnabledCheckbox');

        if (editingUser) {
            nameInput.value = editingUser.username;
            nameInput.disabled = editingUser.username === 'admin';
            passInput.value = '';
            roleSelect.value = editingUser.role;
            enabledInput.checked = editingUser.enabled;
        } else {
            nameInput.value = '';
            nameInput.disabled = false;
            passInput.value = '';
            roleSelect.value = 'USER';
            enabledInput.checked = true;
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
        document.getElementById('simUserSelect').addEventListener('change', (e) => {
            state.currentUsername = e.target.value;
            localStorage.setItem('mockalatte_proto_user', state.currentUsername);
            state.activeProjectId = null;
            state.editingStubId = null;
            state.contextLevel = 'project';
            state.activeWsTab = 'detail';
            state.logFilter = 'all';
            renderAll();
            showToast(`Signed in as ${state.currentUsername} (${getCurrentUser().role})`);
        });

        document.getElementById('navProjectsBtn').addEventListener('click', () => {
            state.activeView = 'projects';
            renderAll();
        });

        document.getElementById('navUsersBtn').addEventListener('click', () => {
            state.activeView = 'users';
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
                errBox.textContent = 'Project Name and WireMock Port are required.';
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

        document.getElementById('createNewMockTopBtn').addEventListener('click', openNewMockContext);

        // Admin Project Toggle / Delete
        document.getElementById('toggleProjectBtn').addEventListener('click', () => {
            const proj = getProjectById(state.activeProjectId);
            if (!proj) return;
            proj.enabled = !proj.enabled;
            proj.running = proj.enabled;
            renderSidebarTree();
            renderWorkspace();
            showToast(`Project ${proj.name} (:${proj.port}) ${proj.running ? 'enabled' : 'disabled'}`);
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
            'mockStatusInput',
            'mockDelayInput'
        ].forEach(id => {
            const elem = document.getElementById(id);
            elem.addEventListener('input', syncFormToJson);
            elem.addEventListener('change', syncFormToJson);
        });

        document.getElementById('mockJsonTextarea').addEventListener('input', syncJsonToForm);

        document.getElementById('formatJsonBtn').addEventListener('click', () => {
            const textarea = document.getElementById('mockJsonTextarea');
            try {
                textarea.value = JSON.stringify(JSON.parse(textarea.value), null, 2);
                syncJsonToForm();
            } catch (err) {
                setJsonValidUI(false, 'Unable to format JSON: ' + err.message);
            }
        });

        document.getElementById('resetMockBtn').addEventListener('click', () => renderMockEditor());

        document.getElementById('mockForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const errBox = document.getElementById('mockFormError');
            errBox.classList.add('hidden');

            const projectId = state.activeProjectId;
            const name = document.getElementById('mockNameInput').value.trim();
            const urlPattern = document.getElementById('mockUrlInput').value.trim();
            const jsonRaw = document.getElementById('mockJsonTextarea').value.trim();

            if (!name || !urlPattern) {
                errBox.textContent = 'Mock Name and Endpoint URL are required.';
                errBox.classList.remove('hidden');
                return;
            }

            let parsed;
            try {
                parsed = JSON.parse(jsonRaw);
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('JSON must be an object');
            } catch (err) {
                errBox.textContent = 'Invalid Mapping JSON: ' + err.message;
                errBox.classList.remove('hidden');
                return;
            }

            const payload = {
                projectId,
                name,
                priority: Math.max(1, parseInt(document.getElementById('mockPriorityInput').value || '1', 10)),
                method: document.getElementById('mockMethodSelect').value,
                urlMatchType: document.getElementById('mockMatchTypeSelect').value,
                urlPattern,
                statusCode: parseInt(document.getElementById('mockStatusInput').value || '200', 10) || 200,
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
                parsed.id = newId;
                payload.mappingJson = JSON.stringify(parsed, null, 2);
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

        document.getElementById('toggleSingleMockBtn').addEventListener('click', () => {
            const stub = db.stubs.find(s => s.id === state.editingStubId);
            if (!stub) return;
            stub.enabled = !stub.enabled;
            renderSidebarTree();
            renderWorkspace();
            showToast(`Mock "${stub.name}" ${stub.enabled ? 'enabled' : 'disabled'}`);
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
        const autoRefreshCb = document.getElementById('autoRefreshLogsCheckbox');
        const refreshLogsBtn = document.getElementById('refreshLogsBtn');

        autoRefreshCb.addEventListener('change', () => {
            clearInterval(autoRefreshTimer);
            autoRefreshTimer = null;
            refreshLogsBtn.disabled = autoRefreshCb.checked;
            if (autoRefreshCb.checked) {
                autoRefreshTimer = setInterval(() => {
                    if (state.activeWsTab === 'logs') {
                        renderRequestLogs();
                    }
                }, 3000);
            }
        });

        refreshLogsBtn.addEventListener('click', () => {
            renderRequestLogs();
            showToast('Request logs refreshed');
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
        document.getElementById('simulateTrafficBtn').addEventListener('click', () => {
            const proj = getProjectById(state.activeProjectId);
            if (!proj) return;
            const currentStub = (state.contextLevel === 'mock' && state.editingStubId)
                ? db.stubs.find(s => s.id === state.editingStubId && s.enabled)
                : null;
            const stubs = db.stubs.filter(s => s.projectId === proj.id && s.enabled);
            const hit = currentStub || (stubs.length > 0 ? stubs[0] : null);
            const now = new Date().toTimeString().slice(0, 8);
            db.logs[proj.id] = db.logs[proj.id] || [];
            db.logs[proj.id].unshift({
                id: 'log-' + Date.now(),
                time: now,
                method: hit ? hit.method : 'GET',
                url: hit ? hit.urlPattern : `/api/v1/${proj.name}/ping`,
                matched: Boolean(hit),
                matchedStubId: hit ? hit.id : null,
                matchedName: hit ? hit.name : null,
                status: hit ? hit.statusCode : 404,
                reqHeaders: { Accept: ['application/json'] },
                reqBody: '',
                respHeaders: { 'Content-Type': ['application/json'] },
                respBody: hit ? '{"simulated":true}' : 'Request was not matched'
            });
            renderWorkspace();
            showToast(`Simulated incoming request on :${proj.port}`);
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
                errBox.textContent = 'Project Name and Port are required.';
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
        document.getElementById('resetUserFormBtn').addEventListener('click', () => {
            state.editingUserId = null;
            renderUsersView();
        });
        document.getElementById('userRoleSelect').addEventListener('change', updateRoleAssignmentNotice);

        document.getElementById('userListContainer').addEventListener('click', (e) => {
            const editBtn = e.target.closest('[data-edit-user]');
            if (editBtn) {
                state.editingUserId = parseInt(editBtn.dataset.editUser, 10);
                renderUsersView();
                return;
            }
            const toggleBtn = e.target.closest('[data-toggle-user]');
            if (toggleBtn) {
                const u = db.users.find(x => x.id === parseInt(toggleBtn.dataset.toggleUser, 10));
                if (u) {
                    u.enabled = !u.enabled;
                    renderUsersView();
                    showToast(`User "${u.username}" ${u.enabled ? 'enabled' : 'disabled'}`);
                }
                return;
            }
            const delBtn = e.target.closest('[data-delete-user]');
            if (delBtn) {
                const uid = parseInt(delBtn.dataset.deleteUser, 10);
                const u = db.users.find(x => x.id === uid);
                if (!u) return;
                openConfirmModal({
                    title: 'Delete User',
                    message: `Delete user "${u.username}" and remove their project access?`,
                    confirmLabel: 'Delete User',
                    onConfirm: () => {
                        db.users = db.users.filter(x => x.id !== uid);
                        if (state.editingUserId === uid) state.editingUserId = null;
                        renderAll();
                        showToast(`User "${u.username}" deleted`);
                    }
                });
            }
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
        bindEvents();
        renderAll();
    });
})();
