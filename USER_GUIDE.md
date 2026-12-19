# Mockalatte - User Guide

Step-by-step guide to creating mock projects, defining endpoints, testing responses in the API Playground, inspecting request logs, and managing user access.

## 1. Sign In

1. Open `http://localhost:9090` in your browser.
2. Sign in with the default admin credentials on first startup:
   - **Username:** `admin`
   - **Password:** `admin`
3. Change the default password immediately under **Users & Access**.

![Sign In](./.github/assets/tutorial/01-login.png)

## 2. Create and Manage a Project

Each project runs its own isolated WireMock server on a dedicated port (default range `9000-9009`, excluding `9090`).

1. Click **+ New Project** in the left sidebar.
2. Enter a **Project** name, **Port** (e.g., `9001`), optional **Description**, and keep **Active** checked.
3. Click **Test Connection** to verify the port is available and not used by another project or OS process, then click **Create Project**.
4. Select any project in the sidebar to edit its name, port, description, or toggle **Active** on/off, then click **Save**.
5. Use the sidebar search box and status filter (`All`, `Active`, `Inactive`) to find projects or mocks, and use the three-dot (`⋮`) menu on a project row to **New Mock**, **Activate** / **Deactivate**, or **Delete** it.

![Project Detail](./.github/assets/tutorial/02-project-detail.png)

## 3. Create a Mock Endpoint

1. Click **+ New Mock** in the workspace header (or open **New Mock** from a project's `⋮` menu in the left sidebar).
2. Configure the request matching rules:
   - **Mock Name**: descriptive label (unique per project).
   - **Priority**: lower numbers match first (useful when you have a specific rule at priority `1` and a fallback rule at priority `2` or `10`).
   - **HTTP Method**, **URL Match Type** (`Exact Path (urlPath)` or `Regex Path (urlPathPattern)`), and **Endpoint URL**.
   - **Query Params**, **Request Headers** (including **+ Auth Preset** for Bearer, Basic Auth, or API Key), and **Request Body** matchers.
3. Configure the response:
   - Set **HTTP Status** and optional **Fixed Delay (ms)**.
   - Edit **Response Body** (the badge automatically shows **Static JSON** or **Dynamic Template**) and use **+ Insert Dynamic** for Handlebars expressions like `{{randomValue type='UUID'}}` or `{{now format='yyyy-MM-dd HH:mm:ss'}}`.
   - Add custom **Response Headers** or click `{}` in the tab bar to view and copy the generated **Mapping JSON** modal.
4. Click **Save**. Changes sync to the project's live WireMock port immediately without restarting. Use a mock's `⋮` menu in the sidebar to **Duplicate**, **Activate** / **Deactivate**, or **Delete** it.
5. To clone an existing mock, open it and click **Duplicate** — this pre-fills a new mock form with ` (Copy)` and `Priority + 1` so you can adjust and click **Save**.

![Mock Endpoint Editor](./.github/assets/tutorial/03-mock-editor.png)

> **Tip on Regex Escaping:** Type regular expressions with a single backslash in visual inputs (e.g., `^Bearer\s+.+$`). The **Mapping JSON** tab automatically escapes it to `"^Bearer\\s+.+$"`.

## 4. Dynamic Responses (Handlebars Templates)

Both **Response Body** and **Response Headers** support dynamic Handlebars templates via the **+ Insert Dynamic** menu:

| Preset | Template Snippet | Example Output |
|---|---|---|
| Random UUID | `{{randomValue type='UUID'}}` | `550e8400-e29b-41d4-a716-446655440000` |
| Random String (min-max) | `{{randomString min=5 max=12}}` | `aB9kQx2M` |
| Random Int (min-max) | `{{randomInt lower=10 upper=999}}` | `427` |
| Random Decimal (BigDecimal) | `{{randomInt lower=1000 upper=999999}}.{{randomInt lower=10 upper=99}}` | `482910.47` |
| Random Datetime (min-max) | `{{randomDate min='2026-01-01 00:00:00' max='2026-12-31 23:59:59' format='yyyy-MM-dd HH:mm:ss'}}` | `2026-06-14 15:22:09` |
| Random Time (min-max) | `{{randomTime min='08:00:00' max='17:00:00' format='HH:mm:ss'}}` | `11:45:12` |
| Current Datetime (now) | `{{now format='yyyy-MM-dd HH:mm:ss'}}` | `2026-12-12 11:05:30` |

Global WireMock response templating is enabled, so you can also reference incoming request data directly (for example `{{request.path}}`, `{{request.headers.Authorization}}`, or `{{jsonPath request.body '$.id'}}`).

## 5. Test Endpoints in the API Playground

1. Click the **Playground** tab on the right edge of the screen.
2. Select a **Project** and optionally pick a **Load Mock Preset** to pre-fill the method, URL, headers, and body.
3. Adjust **Authorization**, **Request Headers**, or **Request Body** as needed, or click **Copy cURL** to run the request from your terminal.
4. Click **Send Request** to inspect the HTTP status, matched mock name, latency, response headers, and response body.

> **Note:** The Playground has a 5-second request timeout. To test mocks with a delay longer than 5s, click **Copy cURL** and run it from your terminal.

![API Playground](./.github/assets/tutorial/04-api-playground.png)

## 6. Inspect Request Logs

1. Click **Request Logs** in the top bar (or middle-click / right-click to open it in a new tab).
2. Filter logs by **Project**, **Mock**, or match status (**All Requests**, **Matched Only**, **Unmatched Only**).
3. Enable **Auto-refresh (5s)** for live traffic monitoring, or click **Refresh** / **Clear Logs** manually.
4. Click **View Request & Response Details** on any entry to inspect headers and bodies.
5. On `MATCHED` entries, click **Open in Editor** to jump straight to that mock stub.

![Request Logs](./.github/assets/tutorial/05-request-logs.png)

## 7. Manage Users and Project Access (`ADMIN`)

1. Click **Users & Access** in the top bar.
2. Click **+ New User** (or select an existing user from the list).
3. Set **Username**, **Password**, **Role**, and **Active** status:
   - `ADMIN`: full access to all projects, mocks, logs, and user management.
   - `DEVELOPER`: can manage mocks, use Playground, and view logs only for checked projects under **Assign Project Access**.
4. Click **Save**.

![Users & Access](./.github/assets/tutorial/06-users-access.png)
