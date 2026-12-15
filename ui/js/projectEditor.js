import {
    db,
    state,
    isAdmin,
    getCurrentUser,
    getProjectById
} from './state.js';
import { escapeHtml, showToast } from './utils.js';
import {
    apiFetch,
    loadProjectsAndStubs,
    checkPortAvailability
} from './api.js';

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
                <span class="role-tag user">${me.role}</span>
            </span>
        `;
    }
}

export function bindProjectEditorEvents({ renderAll }) {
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
}
