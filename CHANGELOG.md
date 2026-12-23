# Changelog

All notable changes to **SnowMotion** are documented in this file.
This project adheres to [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **Blue Stellar SDK Integration (`@blue-stellar/core`, `@blue-stellar/react`, `@blue-stellar/ui`, `@blue-stellar/passkey`):**
  - Integrated `BlueProvider`, `PasskeyConnector`, and `StellarWalletsKitAdapter` in `BlueStellarProvider` with a custom Neo-Brutalist `BlueConnectTheme`.
  - Replaced legacy manual wallet modal with `@blue-stellar/ui` `BlueConnectButton`, `BlueConnectModal`, and `BlueAccountModal`.
  - Added sponsored WebAuthn Passkey Smart Account deployment endpoint (`GET/POST /api/deploy-account`) in the backend relayer.
  - Extended Stellar StrKey validation across frontend and backend to support both classic Ed25519 keys (`G...`) and Soroban Passkey Smart Account addresses (`C...`).
  - Expanded test suite to 47 automated tests (14 Rust, 14 Backend, 19 Frontend).

## [1.1.0] - 2026-12-20

### Added
- **Soroban Smart Contract v2** deployed on Stellar Testnet (`CAIJ4UINZD3OWUE5LPUZV76M4UWEG47KGOT3ILB2HLXAE2WDXBDQWCJW`):
  - Instance and persistent storage TTL extension (`extend_ttl`) across all ledger entries.
  - Strongly-typed `#[contractevent]` structs (`ScoreSubmittedEvent`, `AdminTransferredEvent`, `PauseStateChangedEvent`, `AchievementUnlockedEvent`, `PlayerAliasUpdatedEvent`, `SeasonStartedEvent`).
  - Cumulative on-chain `PlayerStats` profiles and bitmask achievement badges (`FIRST_GAME`, `SCORE_25`, `SCORE_50`, `SCORE_100`, `HARD_VICTOR`, `VETERAN_10`).
  - Per-difficulty leaderboards (`get_difficulty_leaderboard`), competitive seasons (`start_new_season`, `get_season_leaderboard`), and direct player-signed display aliases (`set_player_alias`).
  - Admin rotation (`set_admin`) and emergency circuit breaker (`set_paused`).
  - 14 Rust unit tests covering sorting, capacity limits, replay guards, badges, seasons, aliases, pause controls, and authorization.
- **Backend API & Tests**:
  - Modularized Express app into `routes/`, `middleware/`, and `validators/`.
  - Added `GET /api/player/:address` and `GET /api/config` endpoints.
  - Zero-config local SQLite onboarding (`npm run db:setup`) for open-source contributors.
  - Added 11 unit and HTTP integration tests using `node:test`.
- **Frontend & Stellar Wallets**:
  - Integrated official `@albedo-link/intent` SDK (lazy-loaded) and real xBull browser extension connector.
  - Added pure TypeScript Stellar Ed25519 StrKey CRC16-XModem public key validator.
  - Added `PlayerBadges` component displaying on-chain achievements inside the leaderboard.
  - Added 14 Vitest unit tests covering game store mechanics, smart spawn, StrKey validation, and badge decoding.
- **CI/CD & Open-Source Governance**:
  - Extended CI pipeline to `dev` and `master` with `cargo fmt --check`, `cargo clippy -- -D warnings`, WASM release build, backend tests, and frontend Vitest suite.
  - Added `SECURITY.md`, `CODE_OF_CONDUCT.md`, `docs/ARCHITECTURE.md`, Dependabot config, and PR/Issue templates.

### Security
- Removed hardcoded fallback secret key and unsafe CLI shell fallback from `backend/services/stellar.js`.
- Removed legacy EVM address validation (`0x...`) and `chainId` leftovers across frontend and backend; enforced strict Stellar StrKey Ed25519 validation.

## [1.0.0] - 2026-10-22

### Added
- Initial public open-source release of SnowMotion on Stellar Testnet.
- 60 FPS Neo-Brutalist arcade gameplay with 4 characters, power-ups, hazards, and Web Audio synthesizer.
- Deployed `SnowmotionLeaderboard` Soroban contract (`CCDANXNV2JNHTVJLTUMAPM77KQHNIYON7TKDXH3J7YYWLTH6NPRHSBK7`).
- Frictionless guest arcade mode and gasless relayer score submission.
- OpenGraph metadata and landing page onboarding.
