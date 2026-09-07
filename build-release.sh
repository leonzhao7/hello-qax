#!/usr/bin/env bash

set -Eeuo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_DIR="$PROJECT_ROOT/frontend"
BACKEND_DIR="$PROJECT_ROOT/backend"
EMBED_DIR="$BACKEND_DIR/web/dist"
TARGET="${1:-linux}"
OUTPUT_OVERRIDE="${OUTPUT:-}"
SERVICE_PORT="${PORT:-9527}"

usage() {
  cat <<'EOF'
Usage: ./build-release.sh [linux|windows|all]

Targets:
  linux    Build release/hello-qax (default)
  windows  Build release/hello-qax.exe (Windows x64)
  all      Build both Linux and Windows executables

Environment variables:
  OUTPUT       Override the output path for a single target
  PORT         Set the executable's default listening port (default: 9527)
  LINUX_CC     Linux C compiler (default: go env CC)
  WINDOWS_CC   Windows x64 C compiler (default: x86_64-w64-mingw32-gcc)
EOF
}

if [[ $# -gt 1 ]]; then
  usage >&2
  exit 2
fi

case "$TARGET" in
  linux|windows|all) ;;
  -h|--help)
    usage
    exit 0
    ;;
  *)
    echo "error: unknown target: $TARGET" >&2
    usage >&2
    exit 2
    ;;
esac

if [[ "$TARGET" == "all" && -n "$OUTPUT_OVERRIDE" ]]; then
  echo "error: OUTPUT can only be used with a single target" >&2
  exit 2
fi

if [[ ! "$SERVICE_PORT" =~ ^[0-9]+$ ]] || (( 10#$SERVICE_PORT < 1 || 10#$SERVICE_PORT > 65535 )); then
  echo "error: PORT must be an integer between 1 and 65535" >&2
  exit 2
fi

BUILD_TMP="$(mktemp -d "${TMPDIR:-/tmp}/hello-qax-build.XXXXXX")"

cleanup() {
  if [[ -d "$EMBED_DIR" ]]; then
    find "$EMBED_DIR" -mindepth 1 ! -name .gitkeep -exec rm -rf -- {} +
  fi
  rm -rf -- "$BUILD_TMP"
}
trap cleanup EXIT

for command in npm go; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "error: $command is required" >&2
    exit 1
  fi
done

build_backend() {
  local target="$1"
  local goos cc output

  case "$target" in
    linux)
      goos="linux"
      cc="${LINUX_CC:-$(go env CC)}"
      output="${OUTPUT_OVERRIDE:-$PROJECT_ROOT/release/hello-qax}"
      ;;
    windows)
      goos="windows"
      cc="${WINDOWS_CC:-x86_64-w64-mingw32-gcc}"
      output="${OUTPUT_OVERRIDE:-$PROJECT_ROOT/release/hello-qax.exe}"
      ;;
  esac

  if ! command -v "$cc" >/dev/null 2>&1; then
    echo "error: C compiler '$cc' is required for the $target build (SQLite uses CGO)" >&2
    if [[ "$target" == "windows" ]]; then
      echo "hint: install MinGW-w64 or set WINDOWS_CC to a compatible compiler" >&2
    fi
    exit 1
  fi
  if [[ "$output" != /* ]]; then
    output="$PROJECT_ROOT/$output"
  fi

  echo "[3/3] Building $target backend..."
  mkdir -p "$(dirname "$output")"
  (cd "$BACKEND_DIR" && CGO_ENABLED=1 GOOS="$goos" GOARCH=amd64 CC="$cc" go build -trimpath -ldflags="-s -w -X main.defaultPort=$SERVICE_PORT" -o "$output" ./cmd/server)
  echo "Release created: $output"
  echo "Default listening port: $SERVICE_PORT"
}

echo "[1/3] Building frontend..."
if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
  (cd "$FRONTEND_DIR" && npm ci)
fi
(cd "$FRONTEND_DIR" && npm run build -- --outDir "$BUILD_TMP/frontend" --emptyOutDir)

echo "[2/3] Embedding frontend assets..."
mkdir -p "$EMBED_DIR"
find "$EMBED_DIR" -mindepth 1 ! -name .gitkeep -exec rm -rf -- {} +
cp -R "$BUILD_TMP/frontend/." "$EMBED_DIR/"

if [[ "$TARGET" == "all" ]]; then
  build_backend linux
  build_backend windows
else
  build_backend "$TARGET"
fi
