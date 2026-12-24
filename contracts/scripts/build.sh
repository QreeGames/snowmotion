#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WASM_PATH="$ROOT_DIR/target/wasm32v1-none/release/snowmotion_leaderboard.wasm"

echo "==> Checking formatting..."
cargo fmt --manifest-path "$ROOT_DIR/Cargo.toml" -- --check

echo "==> Running Clippy (warnings denied)..."
cargo clippy --manifest-path "$ROOT_DIR/Cargo.toml" --all-targets -- -D warnings

echo "==> Running Soroban unit tests..."
cargo test --manifest-path "$ROOT_DIR/Cargo.toml"

echo "==> Building optimized wasm32v1-none release binary..."
cargo build --target wasm32v1-none --release \
  --manifest-path "$ROOT_DIR/contracts/snowmotion_leaderboard/Cargo.toml"

echo "==> Built WASM binary:"
ls -lh "$WASM_PATH"
