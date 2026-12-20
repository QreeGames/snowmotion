## Summary

<!-- Describe what this PR changes and why. -->

Closes #

## Domain

- [ ] Smart Contracts (`contracts/` - Rust / Soroban)
- [ ] Backend API & Relayer (`backend/` - Node.js / Prisma / Stellar SDK)
- [ ] Frontend & Web3 UX (`frontend/` - React / TypeScript / Tailwind)
- [ ] Documentation / CI

## Verification Checklist

- [ ] PR targets the `dev` branch
- [ ] No secrets, `.env` files, or private keys included
- [ ] Local checks passed:
  - [ ] Contracts: `cargo fmt --manifest-path contracts/Cargo.toml -- --check && cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings && cargo test --manifest-path contracts/Cargo.toml`
  - [ ] Backend: `npm --prefix backend test`
  - [ ] Frontend: `npm --prefix frontend run lint && npm --prefix frontend test && npm --prefix frontend run build`

## Screenshots / Test Output

<!-- Paste relevant test output or screenshots for UI changes. -->
