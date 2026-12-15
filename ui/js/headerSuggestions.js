import { HEADER_NAME_SUGGESTIONS, CONTENT_TYPE_VALUE_SUGGESTIONS } from './state.js';
import { escapeHtml } from './utils.js';

export function bindHeaderSuggestions() {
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
