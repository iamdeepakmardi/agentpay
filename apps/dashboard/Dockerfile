FROM node:22-alpine AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS build
COPY . /usr/src/app
WORKDIR /usr/src/app
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm --filter @agentpay/types build
RUN pnpm --filter dashboard build

FROM base AS deploy
WORKDIR /usr/src/app
COPY --from=build /usr/src/app/apps/dashboard/.next/standalone ./
COPY --from=build /usr/src/app/apps/dashboard/.next/static ./apps/dashboard/.next/static
COPY --from=build /usr/src/app/apps/dashboard/public ./apps/dashboard/public

ENV PORT=3000
EXPOSE 3000
CMD ["node", "server.js"]
