export const HTTP_STATUS_GROUPS = [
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

export const HTTP_STATUS_NAME_MAP = new Map(
    HTTP_STATUS_GROUPS.flatMap(g => g.items)
);

export const db = {
    projects: [],
    users: [],
    stubs: [],
    logs: {}
};

export const state = {
    currentUser: null,
    currentUsername: '',
    activeView: 'projects', // 'projects' | 'logs' | 'users'
    contextLevel: 'project', // 'project' | 'mock'
    activeWsTab: 'detail',   // 'detail' | 'editor'
    activeProjectId: null,
    globalLogProjectId: null,
    globalLogStubId: '',
    playgroundProjectId: null,
    editingStubId: null,
    logFilter: 'all',        // 'all' | 'matched' | 'unmatched'
    activeEditorTab: 'body', // 'params' | 'reqHeaders' | 'reqBody' | 'body' | 'headers'
    lastFocusedHeaderValueInput: null,
    urlInputTouched: false,
    playgroundDirty: false,
    currentMappingJson: '',
    editingUserId: null,
    treeSearch: '',
    treeFilter: 'all',
    userSearch: '',
    loadedStubProjects: new Set(),
    usersLoaded: false,
    portRange: { minPort: 9000, maxPort: 9009 },
    syncLock: false
};

const SELECTION_STORAGE_PREFIX = 'mockalatte:lastSelection:';
const SELECTION_TTL_MS = 24 * 60 * 60 * 1000;

export function getSelectionStorageKey() {
    return state.currentUsername ? `${SELECTION_STORAGE_PREFIX}${state.currentUsername}` : null;
}

export function saveLastSelection() {
    const key = getSelectionStorageKey();
    if (!key) return;
    try {
        if (!state.activeProjectId) {
            localStorage.removeItem(key);
            return;
        }
        localStorage.setItem(key, JSON.stringify({
            projectId: state.activeProjectId,
            stubId: state.contextLevel === 'mock' ? state.editingStubId : null,
            contextLevel: state.contextLevel,
            savedAt: Date.now()
        }));
    } catch (_) {
        // ignore storage quota/privacy errors
    }
}

export function loadLastSelection() {
    const key = getSelectionStorageKey();
    if (!key) return null;
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed.savedAt !== 'number' || (Date.now() - parsed.savedAt) > SELECTION_TTL_MS) {
            localStorage.removeItem(key);
            return null;
        }
        return parsed;
    } catch (_) {
        localStorage.removeItem(key);
        return null;
    }
}

export function getProjectHostUrl(port) {
    const proto = window.location.protocol === 'https:' ? 'https:' : 'http:';
    const host = window.location.hostname || 'localhost';
    return `${proto}//${host}:${port}`;
}

export function getCurrentUser() {
    return state.currentUser || { username: state.currentUsername || 'user', role: 'DEVELOPER', projectIds: [] };
}

export function isAdmin() {
    return getCurrentUser().role === 'ADMIN';
}

export function getAccessibleProjects() {
    return db.projects;
}

export function getProjectById(id) {
    return db.projects.find(p => p.id === id) || null;
}

export function slugifyProjectName(name) {
    return String(name || 'service')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'service';
}

export const HEADER_NAME_SUGGESTIONS = [
    'Content-Type',
    'Authorization',
    'Accept',
    'Cache-Control',
    'X-Request-Id',
    'X-Correlation-Id',
    'X-Api-Key',
    'Location'
];

export const CONTENT_TYPE_VALUE_SUGGESTIONS = [
    'application/json',
    'application/json; charset=utf-8',
    'text/plain',
    'text/plain; charset=utf-8',
    'text/xml; charset=utf-8',
    'application/xml',
    'text/html; charset=utf-8'
];
