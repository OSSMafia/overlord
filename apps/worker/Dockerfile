# Overlord Temporal worker — always-on Container App.
# Build context is the repo root (see deploy.yml: --file apps/worker/Dockerfile .)
FROM node:24-slim AS base
ENV PNPM_HOME="/pnpm" PATH="/pnpm:$PATH"
RUN corepack enable

WORKDIR /app

# Install workspace deps (leveraging the lockfile for reproducibility).
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml .npmrc ./
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/
COPY packages/integrations/package.json packages/integrations/
COPY apps/worker/package.json apps/worker/
RUN pnpm install --frozen-lockfile --filter @overlord/worker...

# Copy source.
COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps/worker ./apps/worker

WORKDIR /app/apps/worker
CMD ["pnpm", "start"]
