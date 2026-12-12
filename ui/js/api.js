import {
    db,
    state,
    isAdmin,
    getProjectById,
    loadLastSelection,
    saveLastSelection
} from './state.js';

export async function apiFetch(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(`./api${path}`, {
        credentials: 'same-origin',
        ...options,
        headers
    });
    if (res.status === 401) {
        window.location.href = './login';
        throw new Error('Session expired');
    }
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(payload.error || `Request failed (${res.status})`);
    }
    return payload.data;
}

export async function loadProjectStubs(projectId) {
    if (!projectId) return;
    const stubs = await apiFetch(`/projects/${projectId}/stubs`);
    db.stubs = [
        ...db.stubs.filter(s => s.projectId !== projectId),
        ...(stubs || [])
    ];
    state.loadedStubProjects.add(projectId);
}

export async function ensureProjectStubsLoaded(projectId, force = false) {
    if (!projectId) return;
    if (!force && state.loadedStubProjects.has(projectId)) return;
    await loadProjectStubs(projectId);
}

export async function loadProjectLogs(projectId, filter = null, stubId = null) {
    if (!projectId) return;
    if (projectId === '__all__') {
        const f = filter || state.logFilter || 'all';
        const params = new URLSearchParams({ filter: f });
        const logs = await apiFetch(`/logs?${params.toString()}`);
        db.logs['__all__'] = logs || [];
        return;
    }
    const effectiveStubId = stubId !== null ? stubId : state.globalLogStubId;
    const f = effectiveStubId ? 'mock' : (filter || state.logFilter || 'all');
    const params = new URLSearchParams({ filter: f });
    if (effectiveStubId) {
        params.set('stubId', effectiveStubId);
    }
    const logs = await apiFetch(`/projects/${projectId}/logs?${params.toString()}`);
    db.logs[projectId] = logs || [];
}

export async function loadProjectsAndStubs() {
    const prevExpanded = new Map(db.projects.map(p => [p.id, p.expanded]));
    const projects = await apiFetch('/projects');
    db.projects = (projects || []).map(p => ({
        ...p,
        expanded: prevExpanded.has(p.id) ? prevExpanded.get(p.id) : false
    }));

    const validIds = new Set(db.projects.map(p => p.id));
    db.stubs = db.stubs.filter(s => validIds.has(s.projectId));
    for (const id of [...state.loadedStubProjects]) {
        if (!validIds.has(id)) state.loadedStubProjects.delete(id);
    }

    if (state.activeProjectId && validIds.has(state.activeProjectId)) {
        await ensureProjectStubsLoaded(state.activeProjectId, true).catch(() => {});
    }
}

export async function loadUsers() {
    if (!isAdmin()) {
        db.users = [];
        state.usersLoaded = false;
        return;
    }
    const users = await apiFetch('/users');
    db.users = (users || []).map(u => ({
        ...u,
        projectIds: Array.isArray(u.projectIds) ? u.projectIds : []
    }));
    state.usersLoaded = true;
}

export async function loadInitialData() {
    const me = await apiFetch('/auth/me');
    state.currentUser = me;
    state.currentUsername = me.username;

    await loadProjectsAndStubs();
    const range = await apiFetch('/projects/port-range').catch(() => null);
    if (range && Number.isInteger(range.minPort) && Number.isInteger(range.maxPort)) {
        state.portRange = { minPort: range.minPort, maxPort: range.maxPort };
    }

    state.activeProjectId = null;
    state.editingStubId = null;
    state.contextLevel = 'project';
    state.activeWsTab = 'detail';
    state.logFilter = 'all';

    const saved = loadLastSelection();
    if (saved && saved.projectId) {
        const restoredProj = getProjectById(saved.projectId);
        if (restoredProj) {
            restoredProj.expanded = true;
            state.activeProjectId = restoredProj.id;
            await ensureProjectStubsLoaded(restoredProj.id).catch(() => {});
            if (saved.contextLevel === 'mock' && saved.stubId && db.stubs.some(s => s.id === saved.stubId && s.projectId === restoredProj.id)) {
                state.contextLevel = 'mock';
                state.editingStubId = saved.stubId;
                state.activeWsTab = 'editor';
            }
        } else {
            saveLastSelection();
        }
    }
}

export async function checkPortAvailability(port, excludeProjectId = null) {
    const { minPort, maxPort } = state.portRange;
    if (!port || port < minPort || port > maxPort) {
        return { available: false, message: `Enter a valid port number between ${minPort} – ${maxPort}.` };
    }
    const params = new URLSearchParams({ port: String(port) });
    if (excludeProjectId) params.set('excludeProjectId', excludeProjectId);
    return apiFetch(`/projects/check-port?${params.toString()}`);
}
