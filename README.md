<p align="center">
  <img src="./.github/assets/logo-readme.png" alt="Mockalatte" width="240">
</p>

<p align="center">
  <a href="https://github.com/singgihcperdana/mockalatte/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/singgihcperdana/mockalatte/ci.yml?branch=main&logo=github&label=CI" alt="CI"></a>
  <a href="https://github.com/singgihcperdana/mockalatte/releases"><img src="https://img.shields.io/github/v/release/singgihcperdana/mockalatte?include_prereleases&logo=github&label=release" alt="Release"></a>
  <a href="https://github.com/singgihcperdana/mockalatte/releases"><img src="https://img.shields.io/github/downloads/singgihcperdana/mockalatte/total?logo=github&label=downloads" alt="Downloads"></a>
  <a href="https://github.com/singgihcperdana/mockalatte/pkgs/container/mockalatte"><img src="https://img.shields.io/badge/Docker-ghcr.io%2Fsinggihcperdana%2Fmockalatte-2496ED?logo=docker&logoColor=white" alt="Docker"></a>
  <img src="https://img.shields.io/badge/Java-21-orange?logo=openjdk" alt="Java 21">
  <img src="https://img.shields.io/badge/Spring%20Boot-3.4-6DB33F?logo=springboot&logoColor=white" alt="Spring Boot 3.4">
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/singgihcperdana/mockalatte?logo=opensourceinitiative&color=brightgreen" alt="License"></a>
</p>

# Mockalatte

Multi-port HTTP mock server manager with a clean, offline-ready web UI built on Java 21, Spring Boot, and WireMock.

## Features

- **Multi-port Mock Projects:** Run isolated mock servers on separate ports with start/stop toggles and port conflict checks.
- **Visual & JSON Mock Editor:** Edit query params, request headers/body matchers, dynamic Handlebars response templates, status codes, delays, or raw Mapping JSON with syntax highlighting.
- **Built-in API Playground:** Test mock endpoints directly from the UI, inspect matched mock rules, and copy cURL commands.
- **Global Request Logs:** Filter matched/unmatched traffic across all projects or by project/mock with optional 5s auto-refresh.
- **Role-Based Access Control:** `ADMIN` (manage users, project access, and projects) and `DEVELOPER` (manage mocks and view logs for assigned projects).
- **100% Offline UI:** Zero external CDN dependencies.

## Preview

### Mock Editor
![Mock Editor](./.github/assets/screenshot-editor.png)

### API Playground
![API Playground](./.github/assets/screenshot-playground.png)

### Global Request Logs
![Global Request Logs](./.github/assets/screenshot-logs.png)

## Quick Start

### 1. Run with JAR

**Requirements:** Java 21+

1. Download `mockalatte-*.jar` from [GitHub Releases](../../releases) (or build from source with `mvn package -DskipTests`).
2. Run using the launcher or `java -jar`:
   - **Windows:** `start.bat` (or `java -jar mockalatte-0.1.0-SNAPSHOT.jar`)
   - **Linux / macOS:** `./start.sh` (or `java -jar mockalatte-0.1.0-SNAPSHOT.jar`)
3. Open `http://localhost:9090`.

### 2. Run with Docker

**Requirements:** Docker

1. Start the container:
   ```bash
   docker run -d \
     --name mockalatte \
     -p 9090:9090 \
     -p 9000-9009:9000-9009 \
     -v mockalatte_data:/app/data \
     ghcr.io/singgihcperdana/mockalatte:latest
   ```
2. Open `http://localhost:9090`.

> On Linux, you can alternatively use `--network host` instead of mapping a port range.

## Default Login

On first startup, if no users exist, Mockalatte seeds a default admin account:

- **Username:** `admin`
- **Password:** `admin`

> Please change the default admin password immediately via **Users & Access** after signing in.

## Configuration (Environment Variables)

| Variable | Default | Description |
| --- | --- | --- |
| `SERVER_PORT` | `9090` | Web UI & management API port |
| `SPRING_PROFILES_ACTIVE` | `h2` | Database profile: `h2`, `postgres`, `mysql` |
| `DB_URL` | `jdbc:h2:file:./data/db/mockalatte` | JDBC URL (defaults to `./data/db` for `h2`) |
| `DB_USERNAME` | `sa` | Database username |
| `DB_PASSWORD` | *(empty)* | Database password |
| `WIREMOCK_MIN_PORT` | `9000` | Minimum allowed project mock port |
| `WIREMOCK_MAX_PORT` | `9009` | Maximum allowed project mock port |
| `MOCKALATTE_LOGS_DIR` | `./data/logs` | Directory for daily JSONL request logs |

### Example: Run with PostgreSQL

```bash
SPRING_PROFILES_ACTIVE=postgres \
DB_URL=jdbc:postgresql://localhost:5432/mockalatte \
DB_USERNAME=postgres \
DB_PASSWORD=secret \
java -jar mockalatte-0.1.0-SNAPSHOT.jar
```

## Development Mode

To edit files in `ui/` and see changes immediately on browser refresh (`F5`) without restarting Spring Boot:

```bash
mvn spring-boot:run -Dspring-boot.run.profiles=h2,dev
```
