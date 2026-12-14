import {
    db,
    state,
    isAdmin,
    getCurrentUser,
    getAccessibleProjects,
    getProjectById
} from './state.js';
import { escapeHtml, showToast, bindConfirmModal } from './utils.js';
import {
    apiFetch,
    loadInitialData,
    loadProjectsAndStubs,
    loadUsers,
    checkPortAvailability
} from './api.js';
import { renderSidebarTree, bindSidebarEvents } from './sidebar.js';
import {
    populateHttpStatusSelect,
    renderWorkspace,
    bindEditorEvents
} from './editor.js';
import { bindPlaygroundEvents } from './playground.js';
import {
    renderLogsView,
    openGlobalLogsView,
    bindLogsEvents
} from './logs.js';
import { renderUsersView, bindUsersEvents } from './users.js';

export function renderTopbar() {
    const { minPort, maxPort } = state.portRange;
    ['detailProjectPortInput', 'newProjectPortInput'].forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            input.min = String(minPort);
            input.max = String(maxPort);
        }
    });
    const newPortInput = document.getElementById('newProjectPortInput');
    if (newPortInput) {
        const examplePort = (minPort <= 9004 && maxPort >= 9004) ? 9004 : minPort;
        newPortInput.placeholder = `e.g. ${examplePort}`;
    }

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

    const isLogsView = state.activeView === 'logs';
    const isUsersView = state.activeView === 'users';
    const hasProjects = getAccessibleProjects().length > 0;

    const wsOpenLogsBtn = document.getElementById('wsOpenLogsBtn');
    if (wsOpenLogsBtn) {
        wsOpenLogsBtn.classList.toggle('hidden', !hasProjects);
        wsOpenLogsBtn.classList.toggle('btn-primary', isLogsView);
        wsOpenLogsBtn.classList.toggle('btn-outline-secondary', !isLogsView);

        const logsParams = new URLSearchParams({ view: 'logs' });
        if (state.activeProjectId) {
            logsParams.set('projectId', state.activeProjectId);
            if (state.contextLevel === 'mock' && state.editingStubId) {
                logsParams.set('stubId', state.editingStubId);
            }
        }
        wsOpenLogsBtn.setAttribute('href', `./?${logsParams.toString()}`);
    }

    const pgDock = document.getElementById('playgroundEdgeDock');
    if (pgDock) {
        pgDock.classList.toggle('hidden', !hasProjects);
    }

    navUsersBtn.classList.toggle('btn-primary', isUsersView);
    navUsersBtn.classList.toggle('btn-outline-secondary', !isUsersView);

    document.getElementById('workspaceView').classList.toggle('hidden', state.activeView !== 'projects');
    document.getElementById('logsView').classList.toggle('hidden', !isLogsView);
    document.getElementById('usersView').classList.toggle('hidden', !isUsersView);

    if (!isLogsView && new URLSearchParams(window.location.search).get('view') === 'logs') {
        window.history.replaceState(null, '', './');
    }
}

export function renderAll() {
    renderTopbar();
    renderSidebarTree();
    renderWorkspace();
    if (state.activeView === 'logs') renderLogsView();
    if (isAdmin()) renderUsersView();
}

function bindTopbarAndModalEvents() {
    document.getElementById('logoutLink').addEventListener('click', async (e) => {
        e.preventDefault();
        try {
            await apiFetch('/auth/logout', { method: 'POST' });
        } catch (_) {
            // ignore
        }
        window.location.href = './login';
    });

    document.getElementById('brandHomeLink').addEventListener('click', (e) => {
        e.preventDefault();
        state.activeView = 'projects';
        state.activeProjectId = null;
        state.editingStubId = null;
        state.contextLevel = 'project';
        state.activeWsTab = 'detail';
        db.projects.forEach(p => { p.expanded = false; });
        renderAll();
    });

    document.getElementById('wsOpenLogsBtn').addEventListener('click', async (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
            return;
        }
        e.preventDefault();
        if (state.activeView === 'logs') {
            state.activeView = 'projects';
            renderAll();
            return;
        }
        const targetProjectId = state.activeProjectId || '__all__';
        const targetStubId = (state.contextLevel === 'mock' && state.editingStubId) ? state.editingStubId : '';
        await openGlobalLogsView({ renderAll }, targetProjectId, targetStubId);
    });

    document.getElementById('navUsersBtn').addEventListener('click', async () => {
        state.activeView = state.activeView === 'users' ? 'projects' : 'users';
        if (state.activeView === 'users' && isAdmin() && !state.usersLoaded) {
            await loadUsers().catch(err => showToast(err.message, true));
        }
        renderAll();
    });

    // New Project Modal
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

    document.getElementById('testPortConnectionBtn').addEventListener('click', async () => {
        const port = parseInt(newPortInput.value, 10);
        try {
            const result = await checkPortAvailability(port, null);
            portCheckResult.textContent = result.message;
            portCheckResult.className = `alert py-2 px-3 mt-2 mb-0 small ${result.available ? 'alert-coffee-ok' : 'alert-coffee-err'}`;
        } catch (err) {
            portCheckResult.textContent = err.message;
            portCheckResult.className = 'alert py-2 px-3 mt-2 mb-0 small alert-coffee-err';
        }
    });

    document.getElementById('newProjectForm').addEventListener('submit', async (e) => {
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

        try {
            const created = await apiFetch('/projects', {
                method: 'POST',
                body: JSON.stringify({ name, port, description, enabled })
            });
            await loadProjectsAndStubs();
            const createdProj = getProjectById(created.id);
            if (createdProj) createdProj.expanded = true;
            db.logs[created.id] = [];
            state.activeProjectId = created.id;
            state.editingStubId = null;
            state.contextLevel = 'project';
            state.activeWsTab = 'detail';
            state.logFilter = 'all';
            projectModal.hide();
            renderAll();
            showToast(`Project "${created.name}" (:${created.port}) created`);
        } catch (err) {
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
        }
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    populateHttpStatusSelect();
    bindConfirmModal();
    bindTopbarAndModalEvents();
    bindSidebarEvents({ renderWorkspace });
    bindEditorEvents({ renderAll });
    bindPlaygroundEvents({ renderAll });
    bindLogsEvents({ renderAll });
    bindUsersEvents({ renderAll });

    try {
        await loadInitialData();
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('view') === 'logs') {
            const projectIdParam = urlParams.get('projectId');
            const stubIdParam = urlParams.get('stubId') || '';
            await openGlobalLogsView({ renderAll }, projectIdParam, stubIdParam);
        } else {
            renderAll();
        }
    } catch (err) {
        console.error(err);
        if (err && err.message !== 'Session expired') {
            showToast(err.message || 'Failed to load data from server', true);
        }
    }
});
