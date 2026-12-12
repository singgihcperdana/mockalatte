# Mockalatte - System & Database Architecture

This document gives a quick overview of how **Mockalatte** works under the hood - from the web UI in [`ui/`](./ui/index.html) to the Spring Boot backend, multi-port WireMock servers, and request logging.

## 1. High-Level Overview

Mockalatte runs as a central management app (default port **`9090`**) that manages separate **`WireMockServer`** instances on dedicated ports per project (e.g., `:9001`, `:9002`, `:9003`).

```mermaid
flowchart LR
    UI["Web UI (Browser)"] -->|REST API :9090| API["Mockalatte Backend (Java / Spring Boot)"]
    API --> DB[("Relational DB (4 Tables)")]
    API --> WM["WireMockManager (Map&lt;UUID, WireMockServer&gt;)"]
    WM --> P1["WireMockServer :9001 (product)"]
    WM --> P2["WireMockServer :9002 (finance)"]
    Client["Client / QA / App"] -->|HTTP Mock Traffic| P1
    Client -->|HTTP Mock Traffic| P2
    P1 -->|ServeEventListener| LS["RequestLogService"]
    P2 -->|ServeEventListener| LS
    LS --> RAM["In-Memory Ring Buffer (Deque per Project)"]
    LS --> FILE["Rolling .jsonl Files (/data/logs/)"]
    API -->|Read / Filter / Lazy-load| LS
```

## 2. Database Design (UUID-Based)

All primary keys and foreign keys use **`UUID` (`VARCHAR(36)`)** instead of `AUTO_INCREMENT`, matching WireMock's native stub IDs.

### Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ user_project_access : "has"
    projects ||--o{ user_project_access : "assigned to"
    projects ||--o{ mock_stubs : "contains"

    projects {
        uuid id PK
        varchar name UK
        int port UK
        varchar description
        boolean enabled
        timestamp created_at
        timestamp updated_at
        varchar created_by
        varchar updated_by
    }

    users {
        uuid id PK
        varchar username UK
        varchar password_hash
        varchar role
        boolean enabled
        timestamp created_at
        timestamp updated_at
        varchar created_by
        varchar updated_by
    }

    user_project_access {
        uuid user_id PK,FK
        uuid project_id PK,FK
        timestamp assigned_at
        varchar assigned_by
    }

    mock_stubs {
        uuid id PK
        uuid project_id FK
        varchar name
        int priority
        varchar method
        varchar url_match_type
        varchar url_pattern
        int status_code
        int delay_ms
        boolean enabled
        text mapping_json
        timestamp created_at
        timestamp updated_at
        varchar created_by
        varchar updated_by
    }
```

### Tables & Columns

#### 2.1 `projects`
Stores each mock project and its WireMock server port settings.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| `id` | `UUID` / `VARCHAR(36)` | `PK` | Unique project ID |
| `name` | `VARCHAR(100)` | `NOT NULL, UNIQUE` | Project name (e.g., `product`, `finance`) |
| `port` | `INT` | `NOT NULL, UNIQUE` | WireMock port (default `9000–9009`, configurable via `WIREMOCK_MIN_PORT`/`WIREMOCK_MAX_PORT` within `1024–65535`, excluding `reserved-ports` `9090`) |
| `description` | `VARCHAR(500)` | `NULL` | Short project description |
| `enabled` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Active flag (controls whether the mock server runs) |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Created timestamp |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | Last updated timestamp |
| `created_by` | `VARCHAR(100)` | `NULL` | Creator username (or `SYSTEM`) |
| `updated_by` | `VARCHAR(100)` | `NULL` | Last modifier username (or `SYSTEM`) |

> **Note:** `running` is not stored in the DB - it reflects the live runtime state of the `WireMockServer` instance in memory.

#### 2.2 `users`
Stores user accounts and roles for access control (RBAC).

| Column | Type | Constraint | Notes |
|---|---|---|---|
| `id` | `UUID` / `VARCHAR(36)` | `PK` | Unique user ID |
| `username` | `VARCHAR(100)` | `NOT NULL, UNIQUE` | Login username |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | BCrypt-hashed password |
| `role` | `VARCHAR(20)` | `NOT NULL` | `ADMIN` or `DEVELOPER` |
| `enabled` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Account active flag |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Created timestamp |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | Last updated timestamp |
| `created_by` | `VARCHAR(100)` | `NULL` | Creator username (or `SYSTEM`) |
| `updated_by` | `VARCHAR(100)` | `NULL` | Last modifier username (or `SYSTEM`) |

#### 2.3 `user_project_access`
Many-to-many join table linking `users` (specifically `DEVELOPER` accounts) to `projects`.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| `user_id` | `UUID` / `VARCHAR(36)` | `PK, FK -> users.id (ON DELETE CASCADE)` | User ID |
| `project_id` | `UUID` / `VARCHAR(36)` | `PK, FK -> projects.id (ON DELETE CASCADE)` | Assigned project ID |
| `assigned_at` | `TIMESTAMP` | `NOT NULL` | Assignment timestamp |
| `assigned_by` | `VARCHAR(100)` | `NULL` | Assigner username (or `SYSTEM`) |

#### 2.4 `mock_stubs`
Stores mock endpoint definitions for each project.

| Column | Type | Constraint | Notes |
|---|---|---|---|
| `id` | `UUID` / `VARCHAR(36)` | `PK` | Stub UUID (matches WireMock's stub ID) |
| `project_id` | `UUID` / `VARCHAR(36)` | `NOT NULL, FK -> projects.id (ON DELETE CASCADE)` | Owner project |
| `name` | `VARCHAR(150)` | `NOT NULL` | Mock name (unique per project, case-insensitive) |
| `priority` | `INT` | `NOT NULL, DEFAULT 1` | WireMock matching priority (lower numbers run first) |
| `method` | `VARCHAR(10)` | `NOT NULL` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `ANY` |
| `url_match_type` | `VARCHAR(20)` | `NOT NULL` | `urlPath` or `urlPathPattern` |
| `url_pattern` | `VARCHAR(500)` | `NOT NULL` | Exact path or URL regex |
| `status_code` | `INT` | `NOT NULL, DEFAULT 200` | HTTP response status |
| `delay_ms` | `INT` | `NOT NULL, DEFAULT 0` | `fixedDelayMilliseconds` |
| `enabled` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Active flag |
| `mapping_json` | `TEXT` / `JSONB` | `NOT NULL` | Minified WireMock `StubMapping` JSON |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Created timestamp |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | Last updated timestamp |
| `created_by` | `VARCHAR(100)` | `NULL` | Creator username (or `SYSTEM`) |
| `updated_by` | `VARCHAR(100)` | `NULL` | Last modifier username (or `SYSTEM`) |

**Why store summary columns alongside `mapping_json`?**
- Summary columns (`name`, `method`, `url_pattern`, `enabled`, `priority`) keep sidebar tree queries, search, and filtering fast without parsing JSON.
- `mapping_json` holds the full WireMock mapping (`queryParameters`, `headers`, `basicAuthCredentials`, `bodyPatterns`, `response.headers`, `response.jsonBody` / `response.body`, response templating) so it can be loaded straight into `WireMockServer`.

## 3. Multi-Port WireMock Lifecycle

1. **On App Startup:**
   - Loads all `projects` with `enabled = true`.
   - Starts a `WireMockServer` on each project's `port` with:
     - `disableRequestJournal()` (logging is handled by `RequestLogService` so traffic isn't stored twice in RAM).
     - Global response templating enabled (plus custom Handlebars helpers).
     - A `ServeEventListener` that forwards every incoming request/response to `RequestLogService`.
   - Loads all enabled `mock_stubs` for each project into its `WireMockServer`.
2. **Runtime Updates:**
   - **Enabling/disabling a project or changing its port:** stops the old server instance (if running) and starts it on the new port if `enabled = true`.
   - **Adding, editing, toggling, or deleting a stub:** syncs immediately (`addStubMapping` / `editStubMapping` / `removeStubMapping`) with the project's `WireMockServer` without restarting the port.
   - **Port Validation:** `9090` is reserved (`reserved-ports`); default allowed range is `9000–9009` (configurable via `WIREMOCK_MIN_PORT` / `WIREMOCK_MAX_PORT`); checked against the DB and a live `ServerSocket` bind test before saving.

## 4. Request Logs Architecture (In-Memory Ring Buffer + Rolling Files)

Request logs are **not stored in the relational database**, keeping high mock traffic from slowing down DB writes. Instead, Mockalatte uses two layers:

### 4.1 Layer 1 - In-Memory Ring Buffer (Fast UI & Auto-Refresh)
- Stored in `RequestLogService` as `ConcurrentHashMap<UUID, ConcurrentLinkedDeque<RequestLogEntry>>` (keyed by `projectId`).
- **Memory Limits:**
  - Keeps up to **300 recent entries** per project by default (`addFirst`, trimming oldest with `pollLast`).
  - `reqBody` and `respBody` previews in RAM are capped at **16 KB** per field with a `truncated = true/false` flag.
- **UI Actions:**
  - The global **Request Logs** page filters across `All Projects`, a specific project, a specific mock, and match status (`All Requests`, `Matched Only`, `Unmatched Only`) straight from memory - fast enough for the 5-second auto-refresh.
  - **Clear Logs** clears the in-memory `Deque` for the selected project (or all accessible projects in `All Projects` mode) without deleting the log archive files.

### 4.2 Layer 2 - Daily `.jsonl` Files (Persistence)
- Every `ServeEvent` is also written to daily **JSON Lines (`.jsonl`)** files under `./data/logs/<project-id>/requests-YYYY-MM-DD.jsonl` (`data/` is git-ignored).
- **Startup Hydration:** When the app starts and logs are first requested for a project, `RequestLogService` reads the latest entries from today's `.jsonl` file back into the in-memory `Deque`.
- **Lazy-Loading Full Payloads:** When a user expands `View Request & Response Details` on a truncated log entry, the UI calls `GET /api/projects/{projectId}/logs/{logId}` to fetch the full untruncated payload from `.jsonl`.

## 5. Role-Based Access Control (RBAC)

| Capability | `ADMIN` | `DEVELOPER` |
|---|---|---|
| Manage Users & Project Access | Yes | No |
| Create / Edit / Delete Projects & Ports | Yes | No |
| View Projects | All projects | Assigned projects in `user_project_access` |
| Manage Mock Stubs, Playground & Logs | All projects | Assigned projects only |

## 6. REST API Overview (Management Backend `:9090`)

All endpoints below run on the management port (`:9090`) using session-based authentication and RBAC checks.

### 6.1 Authentication
| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Sign in with `username` & `password` |
| `POST` | `/api/auth/logout` | Authenticated | Sign out and invalidate session |
| `GET` | `/api/auth/me` | Authenticated | Get current user profile (`id`, `username`, `role`, `projectIds`) |

### 6.2 Projects, Ports & Playground
| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `GET` | `/api/projects` | Authenticated | List accessible projects (with runtime `running` state & mock counts) |
| `POST` | `/api/projects` | `ADMIN` | Create project and start `WireMockServer` if `enabled = true` |
| `PUT` | `/api/projects/{projectId}` | `ADMIN` | Update name, port, description, or `enabled` (restarts/stops server port) |
| `DELETE` | `/api/projects/{projectId}` | `ADMIN` | Stop `WireMockServer` and delete project + its `mock_stubs` |
| `GET` | `/api/projects/port-range` | Authenticated | Get configured `minPort` and `maxPort` range for UI validation |
| `GET` | `/api/projects/check-port` | `ADMIN` | Check port availability (`?port=9004&excludeProjectId=...`) against DB, `reserved-ports`, and OS socket |
| `POST` | `/api/projects/{projectId}/playground` | Assigned / `ADMIN` | Proxy a test request from the API Playground to the project's `WireMockServer` and return matched stub info |

### 6.3 Mock Stubs
*(For `DEVELOPER`, the backend checks that `projectId` is assigned in `user_project_access`.)*

| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `GET` | `/api/projects/{projectId}/stubs` | Assigned / `ADMIN` | List stubs for a project |
| `POST` | `/api/projects/{projectId}/stubs` | Assigned / `ADMIN` | Save new stub to DB and register in `WireMockServer` if enabled |
| `PUT` | `/api/projects/{projectId}/stubs/{stubId}` | Assigned / `ADMIN` | Update stub in DB and sync with `WireMockServer` |
| `DELETE` | `/api/projects/{projectId}/stubs/{stubId}` | Assigned / `ADMIN` | Remove stub from `WireMockServer` and DB |
| `PATCH` | `/api/projects/{projectId}/stubs/{stubId}/toggle` | Assigned / `ADMIN` | Quickly enable/disable a stub without resending the full mapping |

### 6.4 Request Logs
| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `GET` | `/api/logs` | Authenticated | Fetch merged logs from RAM across accessible projects (supports `?projectId=...&filter=...&stubId=...`) |
| `DELETE` | `/api/logs` | Authenticated | Clear RAM log cache for all accessible projects (or `?projectId=...`) |
| `GET` | `/api/projects/{projectId}/logs` | Assigned / `ADMIN` | Fetch project logs from RAM (`?filter=all\|matched\|unmatched\|mock&stubId=...`) |
| `GET` | `/api/projects/{projectId}/logs/{logId}` | Assigned / `ADMIN` | Lazy-load full log payload from `.jsonl` (when truncated) |
| `DELETE` | `/api/projects/{projectId}/logs` | Assigned / `ADMIN` | Clear RAM log cache for the project (keeps `.jsonl` files) |

### 6.5 Users & Project Access
| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `GET` | `/api/users` | `ADMIN` | List users and their assigned `projectIds` |
| `POST` | `/api/users` | `ADMIN` | Create user (`ADMIN` / `DEVELOPER`) and assign projects |
| `PUT` | `/api/users/{userId}` | `ADMIN` | Update user, optional password, role, `enabled`, and `projectIds` |
| `DELETE` | `/api/users/{userId}` | `ADMIN` | Delete user (built-in `admin` and self-deletion are protected) |
