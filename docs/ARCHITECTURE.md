# SnowMotion Architecture

SnowMotion combines a 60 FPS browser arcade engine with gasless **Stellar / Soroban** smart contract attestation and serverless SQLite/Turso caching.

## System Overview

```mermaid
flowchart LR
    subgraph Client["Frontend (React 19 + Vite + Zustand + @blue-stellar/react & ui)"]
        UI["Game Loop & UI"]
        Wallets["@blue-stellar/core + passkey (FaceID/TouchID Smart Accounts & Stellar Wallets Kit)"]
        Audio["Web Audio Synth"]
    end

    subgraph Relayer["Backend Relayer (Express + Prisma + @blue-stellar/passkey)"]
        Routes["API Routes (/api/* + /api/deploy-account)"]
        Validator["StrKey (G... / C...) & Anti-Cheat Validator"]
        RateLimit["Per-IP Rate Limiter"]
        DB["SQLite / Turso (Prisma LibSQL)"]
        SDK["@stellar/stellar-sdk Soroban RPC"]
    end

    subgraph Stellar["Stellar Blockchain (Soroban)"]
        Contract["SnowmotionLeaderboard Contract"]
        Storage["Instance & Persistent Ledger Storage + TTL"]
        Events["Typed #[contractevent] Stream"]
    end

    UI --> Wallets
    UI --> Routes
    Routes --> RateLimit --> Validator
    Validator --> DB
    Validator --> SDK
    SDK --> Contract
    Contract --> Storage
    Contract --> Events
```

## Score Attestation & Gasless Relayer Flow

```mermaid
sequenceDiagram
    participant Player as Player (Wallet or Guest)
    participant API as Backend Relayer API
    participant DB as Prisma (SQLite/Turso)
    participant Soroban as Soroban Contract (Stellar)

    Player->>API: POST /api/start-game { player }
    API->>API: Validate Stellar G... StrKey (or generate Guest Keypair)
    API->>API: Generate 32-byte SHA-256 gameHash
    API->>DB: Save unused GameSession(gameHash, playerAddress, createdAt)
    API-->>Player: { gameHash, player, isGuest }

    Note over Player: Player builds characters in 60 FPS arcade loop

    Player->>API: POST /api/submit-score { player, score, difficulty, gameHash }
    API->>DB: Load GameSession by gameHash
    API->>API: Verify ownership, unused flag, duration (<30m, >=4s burst), pacing rate (<=6 pts/s)
    API->>Soroban: submit_score(player, score, difficulty, game_hash) signed by Relayer Admin
    Soroban->>Soroban: Verify !is_paused, !is_game_recorded, admin.require_auth()
    Soroban->>Soroban: Update Global, Per-Difficulty, Seasonal boards, PlayerStats & Badges + extend_ttl
    Soroban-->>API: Finalized Stellar Transaction Hash
    API->>DB: Mark GameSession isUsed=true
    API-->>Player: { success: true, txHash }
```

## Soroban Contract Storage Design

| Key | Storage Type | TTL Policy | Purpose |
| --- | --- | --- | --- |
| `DataKey::Admin` | Instance | 15d threshold / 30d bump | Authorized backend relayer / admin address |
| `DataKey::Paused` | Instance | 15d threshold / 30d bump | Emergency circuit-breaker flag |
| `DataKey::CurrentSeason` | Instance | 15d threshold / 30d bump | Active competitive season index (1-based) |
| `DataKey::TotalGames` | Instance | 15d threshold / 30d bump | Global verified games counter |
| `DataKey::Leaderboard` | Instance | 15d threshold / 30d bump | Top 50 global `ScoreEntry` records |
| `DataKey::DifficultyLeaderboard(u32)` | Persistent | 30d threshold / 90d bump | Top 50 entries isolated per difficulty (0/1/2) |
| `DataKey::SeasonLeaderboard(u32)` | Persistent | 30d threshold / 90d bump | Top 50 entries preserved per season |
| `DataKey::GameHash(BytesN<32>)` | Persistent | 30d threshold / 90d bump | Replay-attack prevention set |
| `DataKey::PlayerBest(Address)` | Persistent | 30d threshold / 90d bump | Highest score lookup for address |
| `DataKey::PlayerStats(Address)` | Persistent | 30d threshold / 90d bump | Cumulative games, per-difficulty bests, achievement bitmask |
| `DataKey::PlayerAlias(Address)` | Persistent | 30d threshold / 90d bump | Direct player-authenticated display handle (2-20 chars) |

## Modular Backend Layout

```text
backend/
├── server.js                  # Express bootstrap & lifecycle
├── routes/
│   ├── gameRoutes.js          # /start-game, /submit-score, /leaderboard, /player/:address, /config
│   ├── passkeyRoutes.js       # /deploy-account (sponsored @blue-stellar/passkey smart-account deployment)
│   └── healthRoutes.js        # /health
├── middleware/
│   └── rateLimit.js           # Per-IP sliding window limiter with stale-key pruning
├── validators/
│   └── scoreValidator.js      # Stellar StrKey & anti-cheat timing/pacing checks
├── services/
│   ├── stellar.js             # Soroban RPC submission & read-only simulation
│   └── prisma.js              # LibSQL / local SQLite client adapter
└── test/                      # node:test unit & HTTP integration tests
```
