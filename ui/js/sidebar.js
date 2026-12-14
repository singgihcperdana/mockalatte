import {
    db,
    state,
    isAdmin,
    getAccessibleProjects,
    getProjectById
} from './state.js';
import { escapeHtml, openConfirmModal, showToast } from './utils.js';
import { ensureProjectStubsLoaded, apiFetch, loadProjectStubs, loadProjectsAndStubs } from './api.js';

export function renderSidebarTree() {
    document.getElementById('openNewProjectBtn').classList.toggle('hidden', !isAdmin());

    const accessible = getAccessibleProjects();
    const search = state.treeSearch.trim().toLowerCase();
    const container = document.getElementById('projectTreeContainer');

    if (accessible.length === 0) {
        container.innerHTML = `<div class="tree-empty-child">${isAdmin() ? 'No projects created yet.' : 'No projects assigned yet.'}</div>`;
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
                const dotClass = !s.enabled ? 'stopped' : (isProjectRunning ? 'running' : 'paused');
                const dotStyle = !s.enabled
                    ? ''
                    : (isProjectRunning ? '' : ' style="background: var(--sem-amber-text);"');
                const pillTitle = !s.enabled
                    ? 'Mock is inactive'
                    : (isProjectRunning ? 'Mock is active' : 'Mock is enabled, but paused while project is inactive');
                return `
                    <div class="tree-mock-item ${isSelected ? 'selected' : ''} ${(!s.enabled || !isProjectRunning) ? 'disabled-mock' : ''}"
                         data-stub-id="${escapeHtml(s.id)}" data-project-id="${proj.id}"
                         title="${escapeHtml(s.name)}&#10;${escapeHtml(s.urlPattern)}">
                        <span class="status-dot ${dotClass} flex-shrink-0 align-self-start" style="margin-top: 8px;${dotStyle ? ' ' + dotStyle.replace(/^ style="|"/g, '') : ''}" title="${pillTitle}"></span>
                        <div class="tree-mock-main">
                            <div class="tree-mock-top">
                                <span class="method-badge method-${escapeHtml(s.method)}">${escapeHtml(s.method)}</span>
                                <span class="tree-mock-name">${escapeHtml(s.name)}</span>
                            </div>
                            <div class="tree-mock-url">${escapeHtml(s.urlPattern)}</div>
                        </div>
                        <div class="dropdown tree-mock-actions flex-shrink-0">
                            <button type="button" class="tree-icon-btn tree-mock-menu-btn d-inline-flex align-items-center justify-content-center" style="width: 24px; height: 24px; padding: 0;" data-bs-toggle="dropdown" aria-expanded="false" title="Mock actions" aria-label="Mock actions">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <circle cx="12" cy="5" r="2.2"/>
                                    <circle cx="12" cy="12" r="2.2"/>
                                    <circle cx="12" cy="19" r="2.2"/>
                                </svg>
                            </button>
                            <ul class="dropdown-menu dropdown-menu-end shadow-sm" style="min-width: 150px; font-size: 12.5px;">
                                <li><button type="button" class="dropdown-item" data-mock-action="duplicate" data-stub-id="${escapeHtml(s.id)}" data-project-id="${proj.id}">Duplicate</button></li>
                                <li><button type="button" class="dropdown-item" data-mock-action="toggle" data-stub-id="${escapeHtml(s.id)}" data-project-id="${proj.id}">${s.enabled ? 'Deactivate' : 'Activate'}</button></li>
                                <li><hr class="dropdown-divider"></li>
                                <li><button type="button" class="dropdown-item text-danger" data-mock-action="delete" data-stub-id="${escapeHtml(s.id)}" data-project-id="${proj.id}">Delete</button></li>
                            </ul>
                        </div>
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
                        <span class="status-dot ${proj.running ? 'running' : 'stopped'}" style="margin-left: -4.5px;" title="${proj.running ? 'Running' : 'Stopped'}"></span>
                        <span class="project-name" title="${escapeHtml(proj.name)}">${escapeHtml(proj.name)}</span>
                        <span class="port-badge">:${proj.port}</span>
                    </div>
                    <div class="tree-project-actions d-flex align-items-center gap-1">
                        <button type="button" class="tree-icon-btn" data-add-mock-project="${proj.id}" title="Create New Mock in ${escapeHtml(proj.name)}">+ Mock</button>
                        ${isAdmin() ? `
                        <div class="dropdown">
                            <button type="button" class="tree-icon-btn tree-project-menu-btn d-inline-flex align-items-center justify-content-center" style="width: 24px; height: 24px; padding: 0;" data-bs-toggle="dropdown" aria-expanded="false" title="Project actions" aria-label="Project actions">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <circle cx="12" cy="5" r="2.2"/>
                                    <circle cx="12" cy="12" r="2.2"/>
                                    <circle cx="12" cy="19" r="2.2"/>
                                </svg>
                            </button>
                            <ul class="dropdown-menu dropdown-menu-end shadow-sm" style="min-width: 150px; font-size: 12.5px;">
                                <li><button type="button" class="dropdown-item" data-project-action="toggle" data-project-id="${proj.id}">${proj.enabled ? 'Deactivate' : 'Activate'}</button></li>
                                <li><hr class="dropdown-divider"></li>
                                <li><button type="button" class="dropdown-item text-danger" data-project-action="delete" data-project-id="${proj.id}">Delete</button></li>
                            </ul>
                        </div>` : ''}
                    </div>
                </div>
                ${isExpanded ? `<div class="tree-children">${childrenHtml}</div>` : ''}
            </div>
        `;
    }).join('');

    container.innerHTML = html || `<div class="tree-empty-child">No results matching "${escapeHtml(state.treeSearch)}"</div>`;
}

export function bindSidebarEvents({ renderWorkspace }) {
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

    document.getElementById('projectTreeContainer').addEventListener('click', async (e) => {
        const chevronBtn = e.target.closest('[data-chevron-project]');
        if (chevronBtn) {
            e.stopPropagation();
            const pid = chevronBtn.dataset.chevronProject;
            const proj = getProjectById(pid);
            if (proj) {
                proj.expanded = !proj.expanded;
                renderSidebarTree();
                if (proj.expanded) {
                    await ensureProjectStubsLoaded(pid).catch(() => {});
                    renderSidebarTree();
                }
            }
            return;
        }

        const addMockBtn = e.target.closest('[data-add-mock-project]');
        if (addMockBtn) {
            e.stopPropagation();
            const pid = addMockBtn.dataset.addMockProject;
            const proj = getProjectById(pid);
            if (proj) proj.expanded = true;
            await ensureProjectStubsLoaded(pid).catch(() => {});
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

        const projMenuBtn = e.target.closest('.tree-project-menu-btn');
        if (projMenuBtn) {
            return;
        }

        const projActionBtn = e.target.closest('[data-project-action]');
        if (projActionBtn) {
            e.stopPropagation();
            const action = projActionBtn.dataset.projectAction;
            const pid = projActionBtn.dataset.projectId;
            const proj = getProjectById(pid);
            if (!proj) return;

            if (action === 'toggle') {
                try {
                    const updated = await apiFetch(`/projects/${pid}`, {
                        method: 'PUT',
                        body: JSON.stringify({
                            name: proj.name,
                            port: proj.port,
                            description: proj.description || '',
                            enabled: !proj.enabled
                        })
                    });
                    await loadProjectsAndStubs();
                    renderSidebarTree();
                    renderWorkspace();
                    showToast(`Project "${updated.name}" ${updated.enabled ? 'activated' : 'deactivated'}`);
                } catch (err) {
                    showToast(err.message, true);
                }
                return;
            }

            if (action === 'delete') {
                openConfirmModal({
                    title: 'Delete Project',
                    message: `Delete project "${proj.name}" (:${proj.port}) and all its mocks?`,
                    confirmLabel: 'Delete Project',
                    onConfirm: async () => {
                        try {
                            await apiFetch(`/projects/${pid}`, { method: 'DELETE' });
                            await loadProjectsAndStubs();
                            if (state.activeProjectId === pid) {
                                state.activeProjectId = null;
                                state.editingStubId = null;
                                state.contextLevel = 'project';
                                state.activeWsTab = 'detail';
                                state.logFilter = 'all';
                            }
                            renderSidebarTree();
                            renderWorkspace();
                            showToast(`Project "${proj.name}" deleted`);
                        } catch (err) {
                            showToast(err.message, true);
                        }
                    }
                });
                return;
            }
        }

        const menuBtn = e.target.closest('.tree-mock-menu-btn');
        if (menuBtn) {
            return;
        }

        const actionBtn = e.target.closest('[data-mock-action]');
        if (actionBtn) {
            e.stopPropagation();
            const action = actionBtn.dataset.mockAction;
            const stubId = actionBtn.dataset.stubId;
            const pid = actionBtn.dataset.projectId;
            const stub = db.stubs.find(s => s.id === stubId);
            if (!stub) return;

            if (action === 'toggle') {
                try {
                    const updated = await apiFetch(`/projects/${pid}/stubs/${stubId}/toggle`, { method: 'PATCH' });
                    await loadProjectStubs(pid);
                    renderSidebarTree();
                    renderWorkspace();
                    showToast(`Mock "${updated.name}" ${updated.enabled ? 'activated' : 'deactivated'}`);
                } catch (err) {
                    showToast(err.message, true);
                }
                return;
            }

            if (action === 'duplicate') {
                state.activeProjectId = pid;
                state.editingStubId = stubId;
                state.contextLevel = 'mock';
                state.activeWsTab = 'editor';
                state.logFilter = 'mock';
                renderSidebarTree();
                renderWorkspace();

                const nameInput = document.getElementById('mockNameInput');
                const currentName = (nameInput.value || '').trim();
                state.editingStubId = null;
                nameInput.value = currentName ? `${currentName} (Copy)` : 'New Mock (Copy)';
                const priorityInput = document.getElementById('mockPriorityInput');
                if (priorityInput) {
                    const currentPriority = Math.max(1, parseInt(priorityInput.value || '1', 10) || 1);
                    priorityInput.value = currentPriority + 1;
                }
                const breadcrumbLabel = document.getElementById('breadcrumbMockLabel');
                if (breadcrumbLabel) breadcrumbLabel.textContent = 'New Mock';
                nameInput.focus();
                nameInput.select();
                showToast('Mock duplicated into form — edit and click Save');
                return;
            }

            if (action === 'delete') {
                openConfirmModal({
                    title: 'Delete Mock',
                    message: `Delete mock "${stub.name}" (${stub.method} ${stub.urlPattern})?`,
                    confirmLabel: 'Delete Mock',
                    onConfirm: async () => {
                        try {
                            await apiFetch(`/projects/${pid}/stubs/${stubId}`, { method: 'DELETE' });
                            await loadProjectStubs(pid);
                            if (state.editingStubId === stubId) {
                                state.editingStubId = null;
                                state.contextLevel = 'project';
                                state.activeWsTab = 'detail';
                                state.logFilter = 'all';
                            }
                            renderSidebarTree();
                            renderWorkspace();
                            showToast(`Mock "${stub.name}" deleted`);
                        } catch (err) {
                            showToast(err.message, true);
                        }
                    }
                });
                return;
            }
        }

        const mockItem = e.target.closest('.tree-mock-item');
        if (mockItem) {
            state.activeProjectId = mockItem.dataset.projectId;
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
            const pid = projHeader.dataset.selectProject;
            const proj = getProjectById(pid);
            if (!proj) return;
            state.activeProjectId = pid;
            state.editingStubId = null;
            state.contextLevel = 'project';
            state.activeWsTab = 'detail';
            state.logFilter = 'all';
            state.playgroundDirty = false;
            await ensureProjectStubsLoaded(pid).catch(() => {});
            renderSidebarTree();
            renderWorkspace();
        }
    });
}
