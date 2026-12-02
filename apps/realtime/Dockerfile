FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.11.2 --activate
WORKDIR /app

COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY packages/domain/package.json packages/domain/package.json
COPY packages/db/package.json packages/db/package.json
COPY apps/realtime/package.json apps/realtime/package.json

RUN pnpm install --filter @virtual-office/realtime...

COPY packages/shared packages/shared
COPY packages/domain packages/domain
COPY packages/db packages/db
COPY apps/realtime apps/realtime

RUN pnpm --filter @virtual-office/shared build \
  && pnpm --filter @virtual-office/domain build \
  && pnpm --filter @virtual-office/db build \
  && pnpm --filter @virtual-office/realtime build

EXPOSE 3001
CMD ["node", "apps/realtime/dist/index.js"]
