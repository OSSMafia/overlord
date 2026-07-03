# Security Policy

## Reporting a vulnerability

Please report security issues **privately** — do not open a public issue for a
suspected vulnerability.

- Use **GitHub → Security → Report a vulnerability** (private advisory) on this
  repository, or
- email the maintainers at **security@yourco.com** (replace with your address).

Include steps to reproduce, affected version/commit, and impact. We aim to
acknowledge within a few business days and will coordinate a fix and disclosure
timeline with you.

## Supported versions

This project is pre-1.0. Security fixes land on `main`; there is no long-term
support branch yet. Run the latest `main` for the current security posture.

## Operational warnings (read before deploying)

- **`E2E_BYPASS_AUTH` must never be set in production.** When set, it treats every
  request as a synthetic owner — it exists only for local development and the
  Playwright suite. As a safeguard the bypass is **inert whenever a real identity
  provider is configured** (`AUTH_MICROSOFT_ENTRA_ID_ID` is set), so a real
  deployment ignores it even if the variable leaks into the environment, and the
  app logs a loud warning at startup if it is ever active. Do not rely on that
  guard alone: never set the variable in prod, and never deploy without Entra
  configured.
- **First sign-in claims ownership.** On an empty database the first successful
  Entra sign-in becomes the `owner`. Deploy against a **trusted tenant** and sign
  in yourself before exposing the URL, so an outside account can't claim it.
- **Secrets live in Key Vault / encrypted Postgres, never in env or code.** Only
  three infrastructure secrets (`DATABASE_URL`, `AUTH_SECRET`,
  `OVERLORD_ENCRYPTION_KEY`) are provided at deploy time via GitHub Secrets →
  Key Vault; integration credentials (GitHub App key, Claude/Temporal keys, Teams
  webhook) are entered in the Settings UI and stored AES-256-GCM-encrypted (or in
  Key Vault). `OVERLORD_ENCRYPTION_KEY` must be a 32-byte key
  (`openssl rand -base64 32`) and must be kept stable — rotating it makes existing
  encrypted secrets unreadable.
- **Dev defaults are localhost-only.** The `overlord:overlord` Postgres
  credentials (docker-compose / drizzle defaults) and the fixed Playwright test
  secrets are for local development and CI only; they are never used in
  production, which sources every secret from Key Vault.

## Known limitations

These are acceptable for the current version and documented so you can make an
informed decision:

- **`next-auth` is on a v5 beta** (`5.0.0-beta.31`).
- **No application-level rate limiting** — the app relies on Microsoft Entra and
  the ingress/WAF in front of it.
- **Delegated Microsoft Graph tokens are stored in the HttpOnly session JWT**
  (used server-side only, refreshed on expiry).
- **The Teams webhook URL is admin-configured** (requires `manage_integrations`)
  and treated as trusted; it is not validated against internal address ranges.
