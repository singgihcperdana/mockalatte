export function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export function generateUuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0;
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
}

export function showToast(msg, isError = false) {
    const toastEl = document.getElementById('appToast');
    const toastBody = document.getElementById('toastBody');
    toastBody.textContent = msg;
    toastEl.className = isError
        ? 'toast toast-coffee error align-items-center border-0'
        : 'toast toast-coffee align-items-center border-0';
    bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 3000 }).show();
}

let pendingConfirmAction = null;

export function openConfirmModal({ title, message, confirmLabel = 'Confirm', confirmBtnClass = 'btn-danger', onConfirm }) {
    document.getElementById('confirmModalTitle').textContent = title;
    document.getElementById('confirmModalMessage').textContent = message;
    const okBtn = document.getElementById('confirmModalOkBtn');
    okBtn.textContent = confirmLabel;
    okBtn.className = `btn ${confirmBtnClass}`;
    pendingConfirmAction = onConfirm;
    bootstrap.Modal.getOrCreateInstance(document.getElementById('confirmModal')).show();
}

export function bindConfirmModal() {
    document.getElementById('confirmModalOkBtn').addEventListener('click', () => {
        bootstrap.Modal.getOrCreateInstance(document.getElementById('confirmModal')).hide();
        if (typeof pendingConfirmAction === 'function') {
            const action = pendingConfirmAction;
            pendingConfirmAction = null;
            action();
        }
    });
}

export function insertAtCursor(el, snippet) {
    const start = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
    const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : el.value.length;
    el.value = el.value.slice(0, start) + snippet + el.value.slice(end);
    const nextPos = start + snippet.length;
    el.focus();
    el.setSelectionRange(nextPos, nextPos);
}

export function formatBodyForViewer(raw) {
    if (!raw || !String(raw).trim()) return { text: '(empty)', isJson: false, isEmpty: true };
    try {
        const parsed = JSON.parse(raw);
        return { text: JSON.stringify(parsed, null, 2), isJson: true, isEmpty: false };
    } catch (_) {
        return { text: String(raw), isJson: false, isEmpty: false };
    }
}

export function highlightJson(text) {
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

export function renderCodeBox(input) {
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

export function copyTextToClipboard(text) {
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

export function formatLogTimestamp(isoString) {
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

export function syncJsonHighlight(textareaId, backdropId, asJson = true) {
    const textarea = document.getElementById(textareaId);
    const backdrop = document.getElementById(backdropId);
    if (!textarea || !backdrop) return;
    const val = textarea.value || '';
    const rendered = asJson ? highlightJson(val) : escapeHtml(val);
    backdrop.innerHTML = val.endsWith('\n') ? `${rendered}\n` : rendered;
    backdrop.scrollTop = textarea.scrollTop;
    backdrop.scrollLeft = textarea.scrollLeft;
}

export function updateJsonStatusBadge(badgeId, rawText) {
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

export function formatJsonTextarea(textareaId, backdropId, badgeId, onFormatted) {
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

export function bindJsonHighlightEvents(textareaId, backdropId, isJsonModeFn) {
    const textarea = document.getElementById(textareaId);
    if (!textarea) return;
    const sync = () => {
        const asJson = typeof isJsonModeFn === 'function' ? isJsonModeFn() : true;
        syncJsonHighlight(textareaId, backdropId, asJson);
    };
    textarea.addEventListener('input', sync);
    textarea.addEventListener('scroll', sync);
}
