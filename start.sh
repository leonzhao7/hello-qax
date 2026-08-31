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

# Wait for backend to be ready
echo "⏳ Waiting for backend to start..."
sleep 3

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
