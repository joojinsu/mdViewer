#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
WSL_FAST=false

for arg in "$@"; do
  case "$arg" in
    --wsl-fast)
      WSL_FAST=true
      ;;
    *)
      echo "Unknown option: $arg" >&2
      echo "Usage: $0 [--wsl-fast]" >&2
      exit 1
      ;;
  esac
done

missing=()
for cmd in node npm rustc cargo pkg-config patchelf dpkg-deb; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    missing+=("$cmd")
  fi
done

if command -v pkg-config >/dev/null 2>&1; then
  if ! pkg-config --exists webkit2gtk-4.1; then
    missing+=("libwebkit2gtk-4.1-dev")
  fi
fi

if [ "${#missing[@]}" -gt 0 ]; then
  echo "[mdViewer] Missing required Linux build tools/libraries: ${missing[*]}" >&2
  echo "Run the following on Ubuntu/Debian (or WSL2 Ubuntu):" >&2
  echo "  sudo apt-get update && sudo apt-get install -y build-essential curl wget file \\" >&2
  echo "    libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf libxdo-dev libssl-dev" >&2
  echo "  # Ensure Node.js 20+ and Rust (rustup) are also installed." >&2
  exit 1
fi

BUILD_DIR="$REPO_ROOT"
if [ "$WSL_FAST" = true ]; then
  if ! command -v rsync >/dev/null 2>&1; then
    echo "[mdViewer] --wsl-fast requires rsync (sudo apt-get install -y rsync). Falling back to in-place build."
  else
    BUILD_DIR="${HOME}/.cache/mdviewer-linux-build"
    mkdir -p "$BUILD_DIR"
    echo "[mdViewer] Syncing source to native Linux ext4 cache: $BUILD_DIR"
    rsync -a --delete \
      --exclude 'node_modules' \
      --exclude 'dist' \
      --exclude 'src-tauri/target' \
      --exclude 'release' \
      --exclude '.git' \
      "$REPO_ROOT/" "$BUILD_DIR/"
  fi
fi

cd "$BUILD_DIR"
echo "[mdViewer] Installing npm dependencies..."
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi

echo "[mdViewer] Building Linux packages (.deb & .AppImage)..."
npx tauri build --bundles deb,appimage

OUT_DIR="${REPO_ROOT}/release/linux"
rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"

BUNDLE_DIR="${BUILD_DIR}/src-tauri/target/release/bundle"
if [ -d "${BUNDLE_DIR}/deb" ]; then
  find "${BUNDLE_DIR}/deb" -maxdepth 1 -name '*.deb' -exec cp -f {} "$OUT_DIR/" \;
fi
if [ -d "${BUNDLE_DIR}/appimage" ]; then
  find "${BUNDLE_DIR}/appimage" -maxdepth 1 -name '*.AppImage' -exec cp -f {} "$OUT_DIR/" \;
fi

cd "$OUT_DIR"
if ls -1 *.deb *.AppImage >/dev/null 2>&1; then
  sha256sum *.deb *.AppImage 2>/dev/null > SHA256SUMS.txt || sha256sum * > SHA256SUMS.txt
fi

echo ""
echo "[mdViewer] Linux packaging complete! Artifacts in $OUT_DIR:"
ls -lh "$OUT_DIR"
