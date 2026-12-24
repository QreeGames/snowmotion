# SnowMotion Soroban Smart Contracts

Rust / Soroban smart contracts powering SnowMotion's tamper-proof on-chain leaderboard, player profiles, achievement badges, replay protection, and competitive seasons on the Stellar network.

## Contract Package

- **`contracts/snowmotion_leaderboard/`** (`soroban-sdk v27`, `wasm32v1-none` target)

## Deployed Testnet Instance

- **Contract ID:** `CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW`
- **Explorer:** [View on Stellar Expert (Testnet)](https://stellar.expert/explorer/testnet/contract/CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW)

## Contract Interface (ABI)

### Administration & Lifecycle
| Function | Auth | Description |
| --- | --- | --- |
| `init(admin: Address)` | None (one-time) | Initializes contract admin, Season 1, and empty global leaderboard. |
| `set_admin(new_admin: Address)` | Current Admin | Transfers relayer/admin privileges and emits `AdminTransferredEvent`. |
| `set_paused(paused: bool)` | Admin | Emergency circuit-breaker to pause/unpause score submissions. |
| `start_new_season() -> u32` | Admin | Advances active season while preserving all previous season leaderboards. |

### Gameplay & Profiles
| Function | Auth | Description |
| --- | --- | --- |
| `submit_score(player, score, difficulty, game_hash) -> u32` | Admin (Relayer) | Records verified score with SHA-256 replay protection, updates global/difficulty/season boards, accumulates player stats, and unlocks on-chain badges. |
| `set_player_alias(player, alias)` | Player (Direct) | Lets players sign directly with Freighter/Albedo/xBull to claim a 2–20 character on-chain arcade alias. |

### Read-Only Queries
- `get_leaderboard() -> Vec<ScoreEntry>` — Top 50 global entries sorted descending.
- `get_difficulty_leaderboard(difficulty: u32) -> Vec<ScoreEntry>` — Top 50 for Easy (`0`), Medium (`1`), or Hard (`2`).
- `get_season_leaderboard(season: u32) -> Vec<ScoreEntry>` — Top 50 for a specific season (1-indexed).
- `get_player_best(player: Address) -> u32` — Player's highest recorded score.
- `get_player_stats(player: Address) -> PlayerStats` — Cumulative games, total score, per-difficulty bests, and achievement bitmask.
- `get_player_alias(player: Address) -> Option<String>` — Registered on-chain display handle.
- `is_game_recorded(game_hash: BytesN<32>) -> bool` — Replay protection lookup.
- `get_total_games() -> u64` / `get_current_season() -> u32` / `is_paused() -> bool` / `get_admin() -> Address`.

## On-Chain Achievement Bitmask

| Bit | Constant | Requirement |
| --- | --- | --- |
| `1 << 0` (`1`) | `BADGE_FIRST_GAME` | Record your first verified game |
| `1 << 1` (`2`) | `BADGE_SCORE_25` | Reach 25+ points in a single run |
| `1 << 2` (`4`) | `BADGE_SCORE_50` | Reach 50+ points in a single run |
| `1 << 3` (`8`) | `BADGE_SCORE_100` | Reach 100+ points in a single run |
| `1 << 4` (`16`) | `BADGE_HARD_VICTOR` | Score 20+ points on Hard difficulty |
| `1 << 5` (`32`) | `BADGE_VETERAN_10` | Record 10+ verified games |

## Storage & TTL Management

- **Instance Storage** (`Admin`, `Paused`, `CurrentSeason`, `Leaderboard`, `TotalGames`): extended on writes with a 15-day threshold and 30-day bump (`17,280` ledgers/day).
- **Persistent Storage** (`GameHash`, `PlayerBest`, `PlayerStats`, `PlayerAlias`, `DifficultyLeaderboard`, `SeasonLeaderboard`): extended with a 30-day threshold and 90-day bump to prevent ledger archival.

## Build & Test Commands

```bash
# Run all Rust unit tests
cargo test --manifest-path contracts/Cargo.toml

# Format & lint checks (zero warnings enforced)
cargo fmt --manifest-path contracts/Cargo.toml -- --check
cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings

# Compile optimized Soroban WASM binary
cargo build --target wasm32v1-none --release --manifest-path contracts/contracts/snowmotion_leaderboard/Cargo.toml

# Or use the helper scripts
bash contracts/scripts/build.sh
bash contracts/scripts/inspect.sh
STELLAR_ACCOUNT=snowmotion-relayer bash contracts/scripts/deploy-testnet.sh
```
