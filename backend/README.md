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

Set `DB_PATH` (default `security.db`), `PORT` (default `9527`) or `ADDR` to
change the listener.

## Build a single-file release

From the project root, run:

```sh
./build-release.sh
```

The script builds the frontend, embeds its static files into the Go server,
and writes one executable to `release/hello-qax`. The executable serves both
the frontend and backend API from the same address:

```sh
DB_PATH=/var/lib/hello-qax/security.db ./release/hello-qax
```

Set `OUTPUT` to choose a different output path, for example
`OUTPUT=/tmp/hello-qax ./build-release.sh`.

The packaged executable listens on port `9527` by default. Set `PORT` while
building to change the embedded default:

```sh
PORT=8080 ./build-release.sh
```

The executable's runtime `PORT` or `ADDR` environment variable still takes
precedence over this packaged default.

Build the Windows x64 executable from Linux with MinGW-w64 installed:

```sh
./build-release.sh windows
```

This writes `release/hello-qax.exe`. Use `./build-release.sh all` to build both
Linux and Windows versions. Because SQLite uses CGO, the Windows cross-build
requires `x86_64-w64-mingw32-gcc`; set `WINDOWS_CC` if the compiler has a
different name.

## API

Configure the single provider:

```sh
curl -X PUT localhost:9527/api/config \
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
