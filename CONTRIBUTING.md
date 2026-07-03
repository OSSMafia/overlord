# Contributing to Overlord

Thanks for your interest! This is a pnpm monorepo (Node 24, pnpm 10, Docker).

## Quickstart

```bash
pnpm install
cp .env.example .env          # fill in the minimum: DATABASE_URL, AUTH_SECRET, OVERLORD_ENCRYPTION_KEY
pnpm infra:up                 # Postgres + Temporal dev server (docker)
pnpm db:migrate && pnpm db:seed
pnpm dev
```

For UI-only work you can set `E2E_BYPASS_AUTH=1` to be treated as an owner without real
Entra sign-in (local/dev only — never in production; see [SECURITY.md](SECURITY.md)).

## Before opening a PR

Run the same gates CI enforces — all must be green:

```bash
pnpm typecheck        # all packages
pnpm lint             # prettier --check
pnpm db:check         # migration/schema drift
pnpm test             # unit + integration (needs Postgres for db tests)
pnpm test:e2e         # Playwright (builds + starts the app)
```

## Conventions

- **Formatting/lint is Prettier** (`pnpm format` to fix). There is no ESLint.
- **Every mutating Server Action** validates input with zod, calls
  `requireCapability(...)`, writes an audit row (`writeAudit`), and `revalidatePath(...)`.
- **Money** is stored as integer minor units; use the helpers in `@overlord/core` (`toMinor`,
  `monthlyEquivalentMinor`, `annualEquivalentMinor`).
- **New user-facing flows** should add a Playwright happy-path; non-trivial logic gets a unit test.
- **Migrations**: change the Drizzle schema, then `pnpm --filter @overlord/db generate`; commit the
  generated SQL + snapshot. Confirm `pnpm db:check` shows no drift.

## Reporting security issues

Please do **not** file public issues for vulnerabilities — follow [SECURITY.md](SECURITY.md).
