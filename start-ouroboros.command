#!/bin/bash
# Ouroboros: one-click setup + start for macOS (Apple Silicon and Intel).
# First run:   open Terminal, then:  bash ~/Developer/ouroboros/start-ouroboros.command
# After that:  double-click this file in Finder.

set -euo pipefail
cd "$(dirname "$0")"
PROJECT_DIR="$(pwd)"
PNPM_VERSION="12.21.0"
NODE_MIN_MAJOR=22

bold() { printf '\033[1m%s\033[0m\n' "$1"; }
step() { printf '\n\033[1m[%s]\033[0m %s\n' "$1" "$2"; }
fail() { printf '\n\033[1;31m%s\033[0m\n' "$1"; read -r -p "Press Return to close." _; exit 1; }

clear || true
bold "  O U R O B O R O S  ·  Mac setup"
echo "  Project: $PROJECT_DIR"

# Files downloaded from the internet are quarantined by Gatekeeper; clear it so
# this script and the project's tooling can run on later double-clicks.
xattr -dr com.apple.quarantine "$PROJECT_DIR" 2>/dev/null || true
chmod +x "$PROJECT_DIR/start-ouroboros.command" 2>/dev/null || true

# ---- 1. Homebrew (gives us Node and git, native arm64 on Apple Silicon) -----
step "1/5" "Homebrew"
if [ -x /opt/homebrew/bin/brew ]; then eval "$(/opt/homebrew/bin/brew shellenv)"; fi
if [ -x /usr/local/bin/brew ]; then eval "$(/usr/local/bin/brew shellenv)"; fi

node_major() { command -v node >/dev/null 2>&1 && node -p 'process.versions.node.split(".")[0]' || echo 0; }

if [ "$(node_major)" -lt "$NODE_MIN_MAJOR" ] || ! command -v git >/dev/null 2>&1; then
  if ! command -v brew >/dev/null 2>&1; then
    echo "  Homebrew isn't installed. Installing it now (it will ask for your Mac password)."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" || fail "Homebrew install failed. See https://brew.sh"
    if [ -x /opt/homebrew/bin/brew ]; then eval "$(/opt/homebrew/bin/brew shellenv)"; else eval "$(/usr/local/bin/brew shellenv)"; fi
  fi
  echo "  ok: $(brew --version | head -1)"
else
  echo "  skipped (Node and git already installed)"
fi

# ---- 2. Node.js + git ------------------------------------------------------
step "2/5" "Node.js and git"
if [ "$(node_major)" -lt "$NODE_MIN_MAJOR" ]; then
  brew install node || fail "Could not install Node.js with Homebrew."
fi
command -v git >/dev/null 2>&1 || brew install git
echo "  ok: node $(node -v) ($(node -p 'process.arch')), $(git --version)"

# ---- 3. pnpm (pinned to the version the lockfile expects) -------------------
step "3/5" "pnpm"
if ! command -v pnpm >/dev/null 2>&1 || [ "$(pnpm -v 2>/dev/null)" != "$PNPM_VERSION" ]; then
  npm install -g "pnpm@$PNPM_VERSION" --no-fund --no-audit >/dev/null || fail "Could not install pnpm."
  hash -r
fi
echo "  ok: pnpm $(pnpm -v)"

# ---- 4. Dependencies + local env -------------------------------------------
step "4/5" "Dependencies"
[ -f .env.local ] || cp .env.example .env.local
export HUSKY=0
LOCK_HASH="$(shasum pnpm-lock.yaml | cut -d' ' -f1)"
if [ ! -f node_modules/.ouroboros-lock-hash ] || [ "$(cat node_modules/.ouroboros-lock-hash)" != "$LOCK_HASH" ]; then
  echo "  Installing (first run takes a few minutes)..."
  # Native modules (sharp, electron, workerd) must be built for this Mac, never copied from Windows.
  pnpm install --frozen-lockfile || pnpm install || fail "pnpm install failed. Scroll up for the error."
  echo "$LOCK_HASH" > node_modules/.ouroboros-lock-hash
else
  echo "  up to date"
fi

# Initialise git history if the folder came without it.
if [ ! -d .git ]; then
  git init -q && git add -A && git -c user.name="Ouroboros" -c user.email="ouroboros@localhost" commit -qm "Ouroboros on Mac" || true
fi

# ---- 5. Open VS Code + start the app ---------------------------------------
step "5/5" "Starting Ouroboros"
if command -v code >/dev/null 2>&1; then
  code "$PROJECT_DIR" >/dev/null 2>&1 &
elif [ -d "/Applications/Visual Studio Code.app" ]; then
  open -a "Visual Studio Code" "$PROJECT_DIR"
else
  echo "  VS Code not found. Install it with:  brew install --cask visual-studio-code"
fi

# Open the browser on whichever port Vite actually picks.
(
  for _ in $(seq 1 90); do
    for port in 5173 5174 5175 5176; do
      if curl -fs -o /dev/null "http://localhost:$port/"; then open "http://localhost:$port/"; exit 0; fi
    done
    sleep 2
  done
) &

echo "  Keep this window open while you use Ouroboros. Press Ctrl+C to stop it."
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=4096}"

# Listen on IPv6+IPv4 when the Mac supports it (VPNs sometimes disable IPv6), else IPv4 only.
HOST="::"
node -e "require('net').createServer().once('error',()=>process.exit(1)).listen(0,'::',function(){this.close();process.exit(0)})" 2>/dev/null || HOST="0.0.0.0"

node pre-start.cjs
exec pnpm exec react-router dev --host "$HOST"
