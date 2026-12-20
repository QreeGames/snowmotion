# SnowMotion

[![CI Pipeline](https://github.com/QreeGames/snowmotion/actions/workflows/ci.yml/badge.svg)](https://github.com/QreeGames/snowmotion/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Stellar Soroban](https://img.shields.io/badge/Stellar-Soroban%20v27-black?logo=stellar)](https://stellar.org)
[![React 19 + TS](https://img.shields.io/badge/Frontend-React%2019%20%2B%20TypeScript-blue?logo=react)](https://react.dev)
[![Open Issues](https://img.shields.io/github/issues/QreeGames/snowmotion)](https://github.com/QreeGames/snowmotion/issues)

![SnowMotion Arcade Preview](frontend/public/og-image.png)

**SnowMotion** is an open-source, 60 FPS Web3 arcade game built natively on the **Stellar** blockchain using **Soroban smart contracts**. Players assemble winter champions in strict part sequence, dodge hazards, chain power-ups, and submit tamper-proof scores on-chain with gasless relayer attestation and zero wallet friction.

| Resource | Link |
| --- | --- |
| Live App (Testnet) | [https://snowmotion.vercel.app](https://snowmotion.vercel.app) |
| Soroban Contract | [`CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW`](https://stellar.expert/explorer/testnet/contract/CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW) |
| Architecture Guide | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Smart Contract Docs | [contracts/README.md](contracts/README.md) |
| Open Issues / Sprint Backlog | [GitHub Issues](https://github.com/QreeGames/snowmotion/issues) |
| Contributing & Security | [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) |

---

## Core Features

- **Stellar-Native Soroban Smart Contract (`contracts/`):**
  - Top-50 global, per-difficulty (Easy / Medium / Hard), and seasonal leaderboards.
  - Cumulative on-chain `PlayerStats` and bitmask achievement badges (`FIRST_GAME`, `25+ CLUB`, `50+ ELITE`, `CENTURY`, `HARD VICTOR`, `VETERAN`).
  - Direct player-signed display aliases (`set_player_alias`) with `player.require_auth()`.
  - Replay attack prevention via 32-byte SHA-256 `game_hash`, storage TTL extension (`extend_ttl`), strongly-typed `#[contractevent]` emissions, admin rotation, and emergency pause.
- **Gasless Relayer & Anti-Cheat (`backend/`):**
  - Modular Express API (`routes/`, `middleware/`, `validators/`, `services/`) with strict Stellar Ed25519 StrKey validation, pacing/duration anti-cheat bounds, per-IP rate limiting, and Prisma SQLite/Turso storage.
- **Multi-Wallet & Frictionless Guest Play (`frontend/`):**
  - Connect **Freighter**, **Albedo** (`@albedo-link/intent`), or **xBull**, or play immediately in Guest Mode with an auto-generated Stellar Ed25519 identity.
  - 4 playable champions (`Frosty Snowman`, `Cyber Bot-3000`, `Yeti the Savage`, `Ginger Defender`), Neo-Brutalist UI, session persistence, and a zero-dependency Web Audio synthesizer.

---

## Architecture Overview

```mermaid
flowchart LR
    A["Frontend (React 19 + Zustand)"] -->|"POST /api/start-game & /submit-score"| B["Backend Relayer (Express + Prisma)"]
    A -->|"Freighter / Albedo / xBull"| W["Stellar Wallets"]
    B -->|"Anti-Cheat & StrKey Check"| DB["SQLite / Turso DB"]
    B -->|"Soroban RPC submit_score"| C["Soroban Contract (Stellar Testnet)"]
    C -->|"Typed #[contractevent] + TTL Storage"| L["Leaderboards, Profiles & Badges"]
```

Full sequence diagrams and storage schemas live in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Quickstart (Zero External Credentials Needed)

### Prerequisites
- **Node.js** v22+
- **Rust** stable toolchain with `rustfmt`, `clippy`, and `wasm32v1-none` target (`rustup target add wasm32v1-none`)

### 1. Backend (Local SQLite)
```bash
cd backend
npm install
cp .env.example .env
npm run db:setup
npm test
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm test
npm run dev
```

### 3. Soroban Smart Contracts
```bash
cargo fmt --manifest-path contracts/Cargo.toml -- --check
cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path contracts/Cargo.toml
cargo build --target wasm32v1-none --release --manifest-path contracts/contracts/snowmotion_leaderboard/Cargo.toml
```

---

## Testing & Verification

Every PR targeting `dev` or `master` runs our automated CI matrix:
- **Contracts (14 Rust tests):** `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `wasm32v1-none` release build.
- **Backend (11 Node tests):** `node:test` unit + live HTTP integration tests covering StrKey validation, rate limits, anti-cheat bounds, replay guards, and player stats.
- **Frontend (14 Vitest tests):** ESLint, TypeScript check (`tsc -b`), Vitest unit tests (gameplay store, smart spawn, StrKey CRC16 checksum, achievements), and Vite production build.

---

## Contributing & Roadmap

SnowMotion is built for open-source contributors across Rust/Soroban, Node.js, and React/TypeScript. All pull requests target the **`dev`** branch.

- Browse scoped issues in [GitHub Issues](https://github.com/QreeGames/snowmotion/issues).
- Follow setup and PR guidelines in [CONTRIBUTING.md](CONTRIBUTING.md).
- Read [CHANGELOG.md](CHANGELOG.md) for recent releases and ongoing work.

---

## License

Open-source under the [MIT License](LICENSE).
