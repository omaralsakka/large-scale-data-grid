# One Dockerfile, three targets:
#   service  every Node process (grid-api, write-api, projector, setup); Compose picks the command.
#   web      the NGINX gateway, serving the built app and proxying the APIs.
# Node runs the TypeScript sources directly (type stripping), so there is no compile step for services.

FROM node:24-alpine AS base
RUN npm install --global pnpm@11.1.1
WORKDIR /app

FROM base AS manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/grid-api/package.json apps/grid-api/
COPY apps/write-api/package.json apps/write-api/
COPY apps/projector/package.json apps/projector/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/db/package.json packages/db/
COPY packages/query/package.json packages/query/
COPY packages/testkit/package.json packages/testkit/

FROM manifests AS deps
RUN pnpm install --frozen-lockfile

FROM manifests AS prod-deps
RUN pnpm install --frozen-lockfile --prod

FROM deps AS web-build
COPY . .
RUN pnpm --filter web build

FROM base AS service
ENV NODE_ENV=production
COPY --from=prod-deps /app ./
COPY . .
USER node
CMD ["node", "apps/grid-api/src/main.ts"]

FROM nginx:1.29-alpine AS web
COPY infra/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/apps/web/dist /usr/share/nginx/html
