#!/bin/bash

# Hello QAC - Development Startup Script
# Starts both Go backend and Vue frontend dev server

# set -e

export http_proxy=
export https_proxy=
export ALL_PROXY=

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_DIR="$PROJECT_ROOT/frontend"
BACKEND_DIR="$PROJECT_ROOT/backend"

echo "🚀 Starting Hello-QAX Development Environment"
echo "================================================"

# Check if frontend dependencies are installed
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "📦 Installing frontend dependencies..."
  cd "$FRONTEND_DIR"
  npm install
  cd "$PROJECT_ROOT"
fi

# Function to cleanup on exit
cleanup() {
  echo ""
  echo "🛑 Shutting down services..."
  kill $(jobs -p) 2>/dev/null || true
  exit 0
}

trap cleanup SIGINT SIGTERM

# Start backend API server
echo "🔧 Starting Go backend server on :9528..."
cd "$BACKEND_DIR"
PORT=9528 DB_PATH="$PROJECT_ROOT/backend/security.db" go run ./cmd/server &
BACKEND_PID=$!
cd "$PROJECT_ROOT"

# Wait briefly for backend startup before launching the frontend.
echo "⏳ Waiting for backend to start..."
for i in {1..30}; do
  if curl -fsS http://localhost:9528/health >/dev/null 2>&1; then break; fi
  sleep 0.2
done

# Start frontend dev server
echo "🎨 Starting frontend dev server on :9527..."
cd "$FRONTEND_DIR"
npm run dev -- --port 9527 &
FRONTEND_PID=$!

cd "$PROJECT_ROOT"

echo ""
echo "✅ Services running:"
echo "   - Backend:  http://localhost:9528"
echo "   - Frontend: http://localhost:9527"
echo ""
echo "Press Ctrl+C to stop all services"

# Wait for both processes
wait
