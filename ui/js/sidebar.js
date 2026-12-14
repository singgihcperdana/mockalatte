import {
    db,
    state,
    isAdmin,
    getAccessibleProjects,
    getProjectById
} from './state.js';
import { escapeHtml } from './utils.js';
import { ensureProjectStubsLoaded } from './api.js';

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
                const pillClass = !s.enabled ? 'off' : (isProjectRunning ? 'on' : 'paused');
                const pillLabel = !s.enabled ? 'Inactive' : (isProjectRunning ? 'Active' : 'Paused');
                const pillTitle = !s.enabled
                    ? 'Mock is inactive'
                    : (isProjectRunning ? 'Mock is active' : 'Mock is enabled, but paused while project is inactive');
                return `
                    <div class="tree-mock-item ${isSelected ? 'selected' : ''} ${(!s.enabled || !isProjectRunning) ? 'disabled-mock' : ''}"
                         data-stub-id="${escapeHtml(s.id)}" data-project-id="${proj.id}"
                         title="${escapeHtml(s.name)}&#10;${escapeHtml(s.urlPattern)}">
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
