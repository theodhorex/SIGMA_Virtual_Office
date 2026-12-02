FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.11.2 --activate
WORKDIR /app

COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY packages/domain/package.json packages/domain/package.json
COPY packages/db/package.json packages/db/package.json
COPY apps/web/package.json apps/web/package.json

RUN pnpm install --filter @virtual-office/web...

COPY packages packages
COPY apps/web apps/web

RUN pnpm --filter @virtual-office/shared build \
  && pnpm --filter @virtual-office/domain build \
  && pnpm --filter @virtual-office/db build \
  && pnpm --filter @virtual-office/web build

EXPOSE 3000
CMD ["pnpm", "--filter", "@virtual-office/web", "start"]
