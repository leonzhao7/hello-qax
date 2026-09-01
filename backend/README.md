# Security synchronization backend

This directory contains a standalone Go service backed by SQLite. It imports
vulnerabilities, Java/JavaScript components (including their vulnerabilities),
and projects (including their dependencies) from one or more JSON providers.

## Run

```sh
cd backend
go run ./cmd/server
```

The SQLite driver uses CGO; ensure a C compiler is available (the default
`CGO_ENABLED=1` Go setting is expected).

Set `DB_PATH` (default `security.db`), `PORT` (default `8080`) or `ADDR` to
change the listener.

## API

Configure the single provider:

```sh
curl -X PUT localhost:8080/api/config \
  -H 'Content-Type: application/json' \
  -d '{"base_url":"https://scanner.example","headers":{"X-Tenant":"demo"}}'
```

Provider paths default to `/api/vulnerabilities`, `/api/components`, and
`/api/projects`. Synchronize all resources with `POST /api/sync`, or one
resource with `POST /api/sync/components`. The legacy `/api/providers` routes
remain as aliases but always address this same single configuration.

Search endpoints return `{items,total,limit,offset}` and support `q`, provider,
severity, ecosystem/type, version, `vulnerability_id`, and project `component`
filters: `/api/vulnerabilities`, `/api/components`, `/api/projects`.

Use `view=summary` (or `view=compact`) on component/project searches for
table-friendly results with vulnerability/component counts; omit it for the
full nested representation.
