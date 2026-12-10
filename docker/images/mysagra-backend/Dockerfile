# ────────────────────────────────────────────────────
# base: Node 26 LTS / Alpine (pinned major; Node 25+ no longer bundles corepack,
# so it is installed from npm in pnpm_base)
# ────────────────────────────────────────────────────
FROM node:26-alpine AS base

# ────────────────────────────────────────────────────
# pnpm_base: pnpm 12 (shared by builder + installer)
# Must match the root package.json "packageManager" field so that the
# overrides in pnpm-workspace.yaml and the lockfile are read correctly.
# ────────────────────────────────────────────────────
FROM base AS pnpm_base
RUN npm install -g corepack@0.36.0 && corepack enable && corepack prepare pnpm@12.3.4 --activate

# ────────────────────────────────────────────────────
# builder: minimal monorepo snapshot via turbo prune
# ────────────────────────────────────────────────────
FROM pnpm_base AS builder
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY . .
RUN pnpm dlx turbo@2.10.12 prune mysagra-backend --docker

# ────────────────────────────────────────────────────
# prisma_generate: Prisma v7 client generation on the native build platform.
# Prisma's WASM schema parser misreads the schema under QEMU emulation
# (empty field names on linux/arm64 in CI); the generated client is plain
# TypeScript, so it is generated once natively and copied into each target.
# ────────────────────────────────────────────────────
FROM --platform=$BUILDPLATFORM node:26-alpine AS prisma_generate
RUN npm install -g corepack@0.36.0 && corepack enable && corepack prepare pnpm@12.3.4 --activate
WORKDIR /app
COPY --from=builder /app/out/json/ .
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY --from=builder /app/out/full/ .
RUN pnpm --filter @mysagra/database run generate

# ────────────────────────────────────────────────────
# installer: dependencies + generated Prisma v7 client
# ────────────────────────────────────────────────────
FROM pnpm_base AS installer
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

# 1. Manifests first → better Docker cache (dependencies change less often than code)
COPY --from=builder /app/out/json/ .
RUN pnpm install --frozen-lockfile

# 2. Full source
COPY --from=builder /app/out/full/ .

# 3. Prisma v7 client, generated natively in prisma_generate
COPY --from=prisma_generate /app/packages/database/src/generated ./packages/database/src/generated

# ────────────────────────────────────────────────────
# runner: lightweight production image
# tsx runs TypeScript directly, bypassing tsc CJS limits
# (Prisma v7 client uses import.meta.url → pure ESM)
# ────────────────────────────────────────────────────
FROM base AS runner
RUN apk add --no-cache wget
WORKDIR /app

RUN addgroup --system --gid 1001 nodejs \
  && adduser  --system --uid 1001 express

# ── Backend source ────────────────────────────────────────────────────────
COPY --from=installer --chown=express:nodejs /app/apps/backend/src           ./apps/backend/src
COPY --from=installer --chown=express:nodejs /app/apps/backend/tsconfig.json ./apps/backend/tsconfig.json
COPY --from=installer --chown=express:nodejs /app/apps/backend/package.json  ./apps/backend/package.json
RUN mkdir -p ./apps/backend/public /app/logs /app/public /app/public/uploads/banners /app/.defaults/banners \
  && chown -R express:nodejs ./apps/backend/public /app/logs /app/public /app/.defaults \
  && chmod 755 ./apps/backend/public /app/logs /app/public /app/.defaults

# ── Default sponsor banner (staged for volume seeding via entrypoint) ──────────
# Glob makes this a no-op when the file is absent (avoids build failure)
COPY --from=builder --chown=express:nodejs /app/apps/backend/public/uploads/banners/banner-mysagra-default* /app/.defaults/banners/

# ── @mysagra/database (source + generated Prisma client) ─────────────────
COPY --from=installer --chown=express:nodejs /app/packages/database/src          ./packages/database/src
COPY --from=installer --chown=express:nodejs /app/packages/database/package.json ./packages/database/package.json

# ── @mysagra/schemas (source TypeScript) ─────────────────────────────────
COPY --from=installer --chown=express:nodejs /app/packages/schemas/src          ./packages/schemas/src
COPY --from=installer --chown=express:nodejs /app/packages/schemas/package.json ./packages/schemas/package.json

# ── Prisma CLI artifacts (migrate on startup) ─────────────────────────────
COPY --from=installer --chown=express:nodejs /app/packages/database/prisma           ./packages/database/prisma
COPY --from=installer --chown=express:nodejs /app/packages/database/prisma.config.ts ./packages/database/prisma.config.ts
COPY --from=installer --chown=express:nodejs /app/packages/database/tsconfig.json    ./packages/database/tsconfig.json

# ── node_modules (root workspace + per-package) ───────────────────────────
COPY --from=installer --chown=express:nodejs /app/node_modules                   ./node_modules
COPY --from=installer --chown=express:nodejs /app/apps/backend/node_modules      ./apps/backend/node_modules
COPY --from=installer --chown=express:nodejs /app/packages/database/node_modules ./packages/database/node_modules
COPY --from=installer --chown=express:nodejs /app/packages/schemas/node_modules  ./packages/schemas/node_modules
COPY --from=installer --chown=express:nodejs /app/package.json                   ./package.json

# ── Entrypoint ────────────────────────────────────────────────────────────
COPY --chown=express:nodejs docker/images/mysagra-backend/entrypoint.sh ./entrypoint.sh
RUN chmod +x ./entrypoint.sh

USER express

# Application version, injected from the release git tag at build time
# (see .github/workflows/publish.yml). Defaults to a dev placeholder.
ARG APP_VERSION=0.0.0-dev
ENV APP_VERSION=$APP_VERSION

EXPOSE 4300
ENV NODE_ENV=production
ENV PORT=4300

HEALTHCHECK --interval=30s --timeout=3s --start-period=30s \
  CMD wget -qO /dev/null http://localhost:4300/health || exit 1

ENTRYPOINT ["/bin/sh", "./entrypoint.sh"]