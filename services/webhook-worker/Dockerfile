FROM node:22-alpine AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS build
COPY . /usr/src/app
WORKDIR /usr/src/app
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm --filter @agentpay/types build
RUN pnpm --filter @agentpay/webhook-worker build

FROM base AS deploy
WORKDIR /usr/src/app
COPY --from=build /usr/src/app/package.json ./
COPY --from=build /usr/src/app/pnpm-workspace.yaml ./
COPY --from=build /usr/src/app/pnpm-lock.yaml ./
COPY --from=build /usr/src/app/packages/types ./packages/types
COPY --from=build /usr/src/app/services/webhook-worker ./services/webhook-worker
COPY --from=build /usr/src/app/node_modules ./node_modules

WORKDIR /usr/src/app/services/webhook-worker
CMD [ "pnpm", "start" ]
