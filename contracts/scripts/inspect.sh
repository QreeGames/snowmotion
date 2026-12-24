#!/usr/bin/env bash
set -euo pipefail

CONTRACT_ID="${1:-${CONTRACT_ADDRESS:-CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW}}"
NETWORK="${STELLAR_NETWORK:-testnet}"
SOURCE_IDENTITY="${STELLAR_ACCOUNT:-snowmotion-relayer}"

if ! command -v stellar >/dev/null 2>&1; then
  echo "Error: Stellar CLI ('stellar') is required." >&2
  exit 1
fi

echo "Inspecting SnowmotionLeaderboard ($CONTRACT_ID) on $NETWORK..."
echo -n "Admin:          "
stellar contract invoke --id "$CONTRACT_ID" --source "$SOURCE_IDENTITY" --network "$NETWORK" -- get_admin 2>/dev/null
echo -n "Current Season: "
stellar contract invoke --id "$CONTRACT_ID" --source "$SOURCE_IDENTITY" --network "$NETWORK" -- get_current_season 2>/dev/null
echo -n "Total Games:    "
stellar contract invoke --id "$CONTRACT_ID" --source "$SOURCE_IDENTITY" --network "$NETWORK" -- get_total_games 2>/dev/null
echo -n "Paused:         "
stellar contract invoke --id "$CONTRACT_ID" --source "$SOURCE_IDENTITY" --network "$NETWORK" -- is_paused 2>/dev/null
