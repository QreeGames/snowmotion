# Contributing to SnowMotion

Thank you for your interest in contributing to **SnowMotion**! As an open-source Web3 arcade game built on **Stellar** and **Soroban**, we welcome contributions across smart contracts, backend anti-cheat/relayer services, frontend gameplay, Web3 wallet UX, testing, and documentation.

---

## Code of Conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you agree to uphold a welcoming, respectful, and constructive environment.

---

## Architecture Overview

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for sequence diagrams and storage schemas. SnowMotion is organized into three packages:

- **`contracts/`** — Rust / Soroban smart contract (`contracts/snowmotion_leaderboard`) targeting `wasm32v1-none`.
- **`backend/`** — Modular Node.js + Express API with Prisma (local SQLite by default, Turso libSQL in production) and `@stellar/stellar-sdk` Soroban RPC relayer.
- **`frontend/`** — React 19 + TypeScript + Vite + Tailwind CSS + Zustand + Vitest.

---

## Local Setup (Zero External Credentials Required)

### Prerequisites
- **Node.js** v22+ and `npm`
- **Rust** stable toolchain with `rustfmt`, `clippy`, and target `wasm32v1-none`:
  ```bash
  rustup component add rustfmt clippy
  rustup target add wasm32v1-none
  ```

### 1. Fork & Clone
```bash
git clone https://github.com/QreeGames/snowmotion.git
cd snowmotion
git checkout dev
```

### 2. Backend Setup (Local SQLite)
```bash
cd backend
npm install
cp .env.example .env
npm run db:setup
npm test
npm run dev
```
> Leaving `STELLAR_SECRET_KEY` empty runs the backend cleanly in local DB verification mode — no Testnet secret key or Turso account is needed to develop or run tests.

### 3. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm test
npm run dev
```

### 4. Smart Contract Checks
```bash
cargo fmt --manifest-path contracts/Cargo.toml -- --check
cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path contracts/Cargo.toml
cargo build --target wasm32v1-none --release --manifest-path contracts/contracts/snowmotion_leaderboard/Cargo.toml
```

---

## Branching & Pull Request Workflow

1. **Always branch off `dev`**:
   ```bash
   git checkout dev
   git pull origin dev
   git checkout -b feat/short-description
   ```
2. Keep pull requests focused on **one issue** and respect the issue's **Out of Scope** boundaries.
3. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat(contracts): ...`, `fix(frontend): ...`, `test(backend): ...`, `docs: ...`).
4. Run all verification suites before opening your PR:
   ```bash
   # Contracts
   cargo fmt --manifest-path contracts/Cargo.toml -- --check
   cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings
   cargo test --manifest-path contracts/Cargo.toml

   # Backend
   npm --prefix backend test

   # Frontend
   npm --prefix frontend run lint
   npm --prefix frontend test
   npm --prefix frontend run build
   ```
5. Open a Pull Request targeting **`dev`** (not `master`) and link the issue (`Closes #<number>`).

All PRs targeting `dev` or `master` run our automated GitHub Actions matrix (`frontend-check`, `backend-check`, `contract-check`).

---

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
