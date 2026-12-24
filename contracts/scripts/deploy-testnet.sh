#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WASM_PATH="$ROOT_DIR/target/wasm32v1-none/release/snowmotion_leaderboard.wasm"
SOURCE_IDENTITY="${STELLAR_ACCOUNT:-snowmotion-relayer}"
NETWORK="${STELLAR_NETWORK:-testnet}"

if ! command -v stellar >/dev/null 2>&1; then
  echo "Error: Stellar CLI ('stellar') is required. Install from https://developers.stellar.org/docs/tools/cli" >&2
  exit 1
fi

bash "$ROOT_DIR/scripts/build.sh"

ADMIN_ADDRESS="$(stellar keys address "$SOURCE_IDENTITY")"
echo "==> Deploying SnowmotionLeaderboard to $NETWORK using identity '$SOURCE_IDENTITY' ($ADMIN_ADDRESS)..."

CONTRACT_ID="$(stellar contract deploy \
  --wasm "$WASM_PATH" \
  --source "$SOURCE_IDENTITY" \
  --network "$NETWORK")"

echo "==> Deployed Contract ID: $CONTRACT_ID"
echo "==> Initializing contract with admin $ADMIN_ADDRESS..."

stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$SOURCE_IDENTITY" \
  --network "$NETWORK" \
  -- init --admin "$ADMIN_ADDRESS"

EXPLORER_NET="$NETWORK"
if [ "$NETWORK" = "mainnet" ]; then
  EXPLORER_NET="public"
fi

echo "==> Deployment complete!"
echo "CONTRACT_ADDRESS=$CONTRACT_ID"
echo "Explorer: https://stellar.expert/explorer/$EXPLORER_NET/contract/$CONTRACT_ID"
