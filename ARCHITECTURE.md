# Mockalatte — System & Database Architecture

Dokumen ini merangkum rancangan arsitektur **Mockalatte** (UI & backend manajemen WireMock multi-port) berdasarkan kebutuhan yang sudah didefinisikan pada UI prototype di [`ui-prototype/`](./ui-prototype/index.html).

---

## 1. Gambaran Umum & Komponen Utama

Mockalatte adalah aplikasi manajemen terpusat (berjalan di port **`8080`**) yang mengelola beberapa instance **`WireMockServer`** pada port terpisah per project (mis. `:9001`, `:9002`, `:9003`).

```mermaid
flowchart LR
    UI["Web UI (Browser)"] -->|REST API :8080| API["Mockalatte Management Backend (Java / Spring Boot)"]
    API --> DB[("Relational DB (4 Tabel)")]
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

---

## 2. Desain Database (UUID-Based)

Semua primary key dan foreign key menggunakan **`UUID` (`VARCHAR(36)`)** (tanpa `AUTO_INCREMENT`), selaras dengan ID stub bawaan WireMock.

### Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ user_project_access : "has"
    projects ||--o{ user_project_access : "assigned to"
    projects ||--o{ mock_stubs : "contains"
    users ||--o{ mock_stubs : "created by"

    projects {
        uuid id PK
        varchar name UK
        int port UK
        varchar description
        boolean enabled
        timestamp created_at
        timestamp updated_at
    }

    users {
        uuid id PK
        varchar username UK
        varchar password_hash
        varchar role
        boolean enabled
        timestamp created_at
        timestamp updated_at
    }

    user_project_access {
        uuid user_id PK,FK
        uuid project_id PK,FK
        timestamp assigned_at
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
        uuid created_by FK
        timestamp created_at
        timestamp updated_at
    }
```

### Detail Tabel & Kolom

#### 2.1 `projects`
Menyimpan konfigurasi setiap project / instance server WireMock.

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `VARCHAR(36)` | `PK` | ID unik project |
| `name` | `VARCHAR(100)` | `NOT NULL, UNIQUE` | Nama project (mis. `product`, `finance`) |
| `port` | `INT` | `NOT NULL, UNIQUE` | Port WireMock (`1024–65535`, selain `8080`) |
| `description` | `VARCHAR(500)` | `NULL` | Deskripsi service |
| `enabled` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Status aktif/nonaktif (menentukan server port jalan/berhenti) |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Waktu dibuat |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | Waktu terakhir diubah |

> **Catatan:** Status `running` tidak disimpan di DB karena merupakan *runtime state* dari instance `WireMockServer` yang aktif di memori.

---

#### 2.2 `users`
Menyimpan akun pengguna dan role untuk kontrol akses (RBAC).

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `VARCHAR(36)` | `PK` | ID unik user |
| `username` | `VARCHAR(100)` | `NOT NULL, UNIQUE` | Username login |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Password ter-hash (BCrypt) |
| `role` | `VARCHAR(20)` | `NOT NULL` | `ADMIN` atau `DEVELOPER` |
| `enabled` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Status aktif/nonaktif user |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Waktu dibuat |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | Waktu terakhir diubah |

---

#### 2.3 `user_project_access`
Tabel relasi *many-to-many* antara `users` (khususnya `DEVELOPER`) dan `projects`.

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| `user_id` | `UUID` / `VARCHAR(36)` | `PK, FK -> users.id (ON DELETE CASCADE)` | ID user |
| `project_id` | `UUID` / `VARCHAR(36)` | `PK, FK -> projects.id (ON DELETE CASCADE)` | ID project yang di-assign |
| `assigned_at` | `TIMESTAMP` | `NOT NULL` | Waktu assignment |

---

#### 2.4 `mock_stubs`
Menyimpan definisi endpoint mock untuk masing-masing project.

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `VARCHAR(36)` | `PK` | UUID stub (sama dengan ID stub di WireMock) |
| `project_id` | `UUID` / `VARCHAR(36)` | `NOT NULL, FK -> projects.id (ON DELETE CASCADE)` | Pemilik project |
| `name` | `VARCHAR(150)` | `NOT NULL` | Nama mock |
| `priority` | `INT` | `NOT NULL, DEFAULT 1` | Prioritas evaluasi WireMock (angka lebih kecil dicek lebih dulu) |
| `method` | `VARCHAR(10)` | `NOT NULL` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `ANY` |
| `url_match_type` | `VARCHAR(20)` | `NOT NULL` | `urlPath` atau `urlPathPattern` |
| `url_pattern` | `VARCHAR(500)` | `NOT NULL` | Path eksak atau regex URL |
| `status_code` | `INT` | `NOT NULL, DEFAULT 200` | HTTP status response |
| `delay_ms` | `INT` | `NOT NULL, DEFAULT 0` | `fixedDelayMilliseconds` |
| `enabled` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Status aktif/nonaktif stub |
| `mapping_json` | `TEXT` / `JSONB` | `NOT NULL` | Full WireMock StubMapping JSON |
| `created_by` | `UUID` / `VARCHAR(36)` | `NULL, FK -> users.id (ON DELETE SET NULL)` | Pembuat mock |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Waktu dibuat |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | Waktu terakhir diubah |

**Kenapa memakai kolom ringkasan + `mapping_json`?**
- Kolom ringkasan (`name`, `method`, `url_pattern`, `enabled`, `priority`) membuat query sidebar tree, pencarian, dan filter sangat cepat tanpa parsing JSON.
- `mapping_json` menyimpan struktur lengkap WireMock secara 1:1 (`queryParameters`, `headers`, `basicAuthCredentials`, `bodyPatterns`, `response.headers`, `response.jsonBody` / `response.body`, `transformers: ["response-template"]`) sehingga siap di-load langsung ke `WireMockServer`.

---

## 3. Siklus Hidup Multi-Port WireMock

1. **Startup Aplikasi:**
   - Membaca seluruh `projects` dengan `enabled = true`.
   - Untuk tiap project, membuat dan menyalakan `WireMockServer` pada `project.port` dengan konfigurasi:
     - `disableRequestJournal()` (karena pencatatan log ditangani oleh `RequestLogService` agar tidak dobel di RAM).
     - Mengaktifkan global/local `response-template` transformer.
     - Mendaftarkan `ServeEventListener` yang meneruskan setiap request/response masuk ke `RequestLogService`.
   - Memuat seluruh `mock_stubs` milik project tersebut dengan `enabled = true` ke instance `WireMockServer`.
2. **Perubahan Runtime:**
   - **Project di-enable/disable atau ubah port:** stop instance lama (jika ada) dan start ulang pada port baru jika `enabled = true`.
   - **Stub ditambah/diubah/dihapus/toggle:** langsung sinkronisasi (`addStubMapping` / `editStubMapping` / `removeStubMapping`) ke `WireMockServer` yang sesuai tanpa mematikan port.
   - **Validasi Port:** port `8080` direservasikan untuk management app; range valid `1024–65535`; pengecekan konflik DB + socket test (`ServerSocket` bind test) sebelum menyimpan.

---

## 4. Arsitektur Request Logs (In-Memory Ring Buffer + Rolling File)

Log request **tidak disimpan di database relasional** agar tidak membebani DB dengan operasi tulis pada trafik mock tinggi. Sebagai gantinya digunakan kombinasi 2 lapis:

### 4.1 Lapis 1 — In-Memory Ring Buffer (untuk UI & Auto-Refresh)
- Struktur di `RequestLogService`:
  `ConcurrentHashMap<UUID, ConcurrentLinkedDeque<RequestLogEntry>>` (per `projectId`).
- **Pembatasan RAM:**
  - Maksimal **200–300 entry terbaru** per project (`addFirst`, lalu `pollLast` jika melebihi batas).
  - `reqBody` dan `respBody` di cache RAM dipotong (*truncated*) maksimal **16 KB** per field dengan flag `truncated = true/false`.
- **Operasi UI:**
  - Filter `This Mock: <name>` (`matched && matchedStubId == stubId`), `All Requests`, `Matched Only`, dan `Unmatched Only` dieksekusi langsung di memori (instan untuk *auto-refresh 5 detik*).
  - Tombol **Clear Logs** mengosongkan `Deque` milik project tersebut tanpa menghapus file arsip.

### 4.2 Lapis 2 — Rolling File `.jsonl` (Persistensi & Versioning)
- Setiap `ServeEvent` juga ditulis secara asinkron ke file **JSON Lines (`.jsonl`)** per project di bawah folder `/data/logs/<project-id>/requests.jsonl` (folder `/data/` sudah masuk `.gitignore`).
- **Versioning / Rotasi Otomatis** (via Logback `SizeAndTimeBasedRollingPolicy` atau rolling appender per project):
  - Rotasi harian & batas ukuran file (mis. `10 MB` per file) → arsip terkompresi `requests.YYYY-MM-DD.0.jsonl.gz`.
  - Kebijakan retensi (mis. simpan `14–30` hari).
- **Startup Hydration:** saat aplikasi start, `RequestLogService` membaca `N` baris terakhir (mis. 200–300 baris) dari file `.jsonl` aktif tiap project ke dalam `Deque`, sehingga log terbaru tetap tampil setelah restart.
- **Lazy-Load Detail Payload:** jika di UI user membuka `View Request & Response Details` pada log yang berstatus `truncated = true`, UI dapat meminta endpoint detail (`GET /api/projects/{projectId}/logs/{logId}`) untuk membaca entry utuhnya dari file `.jsonl`.

---

## 5. Role-Based Access Control (RBAC)

| Kemampuan | `ADMIN` | `DEVELOPER` |
|---|---|---|
| Kelola Users & Project Access | Ya | Tidak |
| Buat / Edit / Hapus Project & Port | Ya | Tidak |
| Lihat daftar project | Semua project | Hanya project di `user_project_access` |
| Kelola Mock Stubs (CRUD, Playground, Logs) | Semua project | Hanya project yang di-assign |

---

## 6. Rancangan REST API (Management Backend `:8080`)

Seluruh endpoint di bawah berjalan pada aplikasi manajemen (`:8080`) dengan autentikasi session/JWT dan pengecekan RBAC.

### 6.1 Authentication
| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Login dengan `username` & `password`, mengembalikan profil user & token/session |
| `POST` | `/api/auth/logout` | Authenticated | Logout / invalidasi session |
| `GET` | `/api/auth/me` | Authenticated | Mengambil info user aktif (`id`, `username`, `role`, `projectIds`) |

### 6.2 Projects & Port Management
| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/api/projects` | Authenticated | Daftar project yang dapat diakses user (beserta status runtime `running` & jumlah mock) |
| `POST` | `/api/projects` | `ADMIN` | Buat project baru & start `WireMockServer` pada `port` jika `enabled = true` |
| `PUT` | `/api/projects/{projectId}` | `ADMIN` | Update nama, port, deskripsi, atau toggle `enabled` (otomatis restart/stop server port) |
| `DELETE` | `/api/projects/{projectId}` | `ADMIN` | Stop `WireMockServer` terkait lalu hapus project beserta seluruh `mock_stubs` |
| `GET` | `/api/projects/check-port` | `ADMIN` | Cek ketersediaan port (`?port=9004&excludeProjectId=...`) terhadap DB, port `8080`, & OS socket |

### 6.3 Mock Stubs
*(Untuk `DEVELOPER`, backend memverifikasi `projectId` terdaftar di `user_project_access`.)*

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/api/projects/{projectId}/stubs` | Assigned / `ADMIN` | Daftar stub milik project |
| `POST` | `/api/projects/{projectId}/stubs` | Assigned / `ADMIN` | Buat stub baru di DB & daftarkan ke `WireMockServer` jika `enabled = true` |
| `PUT` | `/api/projects/{projectId}/stubs/{stubId}` | Assigned / `ADMIN` | Update stub di DB & sinkronkan ke `WireMockServer` |
| `DELETE` | `/api/projects/{projectId}/stubs/{stubId}` | Assigned / `ADMIN` | Hapus stub dari `WireMockServer` & DB |
| `PATCH` | `/api/projects/{projectId}/stubs/{stubId}/toggle` | Assigned / `ADMIN` | Enable/disable stub dengan cepat tanpa mengubah payload mapping |

### 6.4 Request Logs
| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/api/projects/{projectId}/logs` | Assigned / `ADMIN` | Ambil daftar log dari cache RAM (`?filter=all\|matched\|unmatched\|mock&stubId=...`) |
| `GET` | `/api/projects/{projectId}/logs/{logId}` | Assigned / `ADMIN` | Lazy-load detail log lengkap dari file `.jsonl` (saat `truncated = true`) |
| `DELETE` | `/api/projects/{projectId}/logs` | Assigned / `ADMIN` | Bersihkan cache log di RAM untuk project terkait (arsip file `.jsonl` tetap aman) |

### 6.5 Users & Project Access
| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| `GET` | `/api/users` | `ADMIN` | Daftar user beserta `projectIds` yang di-assign |
| `POST` | `/api/users` | `ADMIN` | Buat user baru (`ADMIN` / `DEVELOPER`) & assignment project |
| `PUT` | `/api/users/{userId}` | `ADMIN` | Update user, password (opsional), role, status `enabled`, & `projectIds` |
| `DELETE` | `/api/users/{userId}` | `ADMIN` | Hapus user (dilindungi untuk akun `admin` & diri sendiri) |

