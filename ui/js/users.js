import { db, state, getProjectById } from './state.js';
import { escapeHtml, showToast, openConfirmModal } from './utils.js';
import { apiFetch, loadUsers } from './api.js';

export function renderUsersView() {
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

export function renderUserForm() {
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

export function updateRoleAssignmentNotice() {
    const isRoleAdmin = document.getElementById('userRoleSelect').value === 'ADMIN';
    document.getElementById('adminAllAccessNotice').classList.toggle('hidden', !isRoleAdmin);
    document.getElementById('projectCheckboxGrid').classList.toggle('hidden', isRoleAdmin);
}

export function bindUsersEvents({ renderAll }) {
    document.getElementById('backToProjectsBtn').addEventListener('click', () => {
        state.activeView = 'projects';
        renderAll();
    });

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
        state.editingUserId = card.dataset.selectUser;
        renderUsersView();
    });

    document.getElementById('deleteUserBtn').addEventListener('click', () => {
        const u = state.editingUserId ? db.users.find(x => x.id === state.editingUserId) : null;
        if (!u || u.username === state.currentUsername || u.username === 'admin') return;
        openConfirmModal({
            title: 'Delete User',
            message: `Delete user "${u.username}" and remove their project access?`,
            confirmLabel: 'Delete User',
            onConfirm: async () => {
                try {
                    await apiFetch(`/users/${u.id}`, { method: 'DELETE' });
                    state.editingUserId = null;
                    await loadUsers();
                    renderAll();
                    showToast(`User "${u.username}" deleted`);
                } catch (err) {
                    showToast(err.message, true);
                }
            }
        });
    });

    document.getElementById('userForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('userFormError');
        errBox.classList.add('hidden');

        const username = document.getElementById('userNameInput').value.trim();
        const password = document.getElementById('userPasswordInput').value;
        const role = document.getElementById('userRoleSelect').value;
        const enabled = document.getElementById('userEnabledCheckbox').checked;
        const projectIds = role === 'ADMIN'
            ? []
            : [...document.querySelectorAll('.assign-proj-cb:checked')].map(cb => cb.value);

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

        try {
            if (state.editingUserId) {
                const updated = await apiFetch(`/users/${state.editingUserId}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        username,
                        password: password || null,
                        role,
                        enabled,
                        projectIds
                    })
                });
                state.editingUserId = updated.id;
                showToast(`User "${updated.username}" & project access updated`);
            } else {
                const created = await apiFetch('/users', {
                    method: 'POST',
                    body: JSON.stringify({
                        username,
                        password,
                        role,
                        enabled,
                        projectIds
                    })
                });
                state.editingUserId = created.id;
                showToast(`User "${created.username}" added`);
            }
            await loadUsers();
            renderAll();
        } catch (err) {
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
        }
    });
}
