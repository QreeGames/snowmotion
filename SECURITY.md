# Security Policy

## Supported Versions

Security patches are maintained for the latest release on `master` and active development on `dev`.

| Version | Supported |
| --- | --- |
| `1.x` (`master` / `dev`) | Yes |
| `< 1.0` | No |

## Scope

We especially welcome responsible reports affecting:
- **Soroban Smart Contract (`contracts/`)**: unauthorized score submission, replay protection bypass, TTL archival edge cases, arithmetic overflows, or admin privilege escalation.
- **Backend Relayer & Anti-Cheat (`backend/`)**: relayer fee-drain attacks, rate-limit bypasses, session forgery, or StrKey validation flaws.
- **Frontend Wallet Integration (`frontend/`)**: XSS vectors, unsafe wallet message handling, or accidental secret exposure.

## Secret & Key Handling Policy

- **Never** commit Stellar secret seeds (`S...`), Turso auth tokens, or `.env` files to git.
- Local development runs safely with `STELLAR_SECRET_KEY` unset (DB-only verification mode) and a local SQLite database (`file:./dev.db`).
- Relayer accounts on Testnet/Mainnet must hold strictly bounded XLM balances and rotate keys via `set_admin` if compromise is suspected.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report vulnerabilities privately via **GitHub Security Advisories**:
1. Go to `https://github.com/QreeGames/snowmotion/security/advisories/new`.
2. Provide reproduction steps, affected files/functions, and potential impact.

We aim to acknowledge reports within **48 hours** and issue a fix or mitigation plan within **7 days**.
