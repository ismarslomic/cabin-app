# Base images are pinned by exact version and digest so every build is identical; Dependabot proposes
# updates. The Node version must equal .nvmrc exactly (CI checks this), so CI tests what ships.
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# The Node image has no corepack: install the pnpm version pinned in "packageManager".
RUN npm install -g "pnpm@$(node -p "require('./package.json').packageManager.split('@')[1]")" \
    && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# Runs as a non-root user and listens on 8080. TLS is terminated in front (Cloudflare Tunnel).
# The -alpine-slim variant has only the core nginx modules, which is all nginx/default.conf needs.
FROM nginx/nginx-unprivileged:1.31.11-alpine-slim@sha256:9a8911e851d2d43483d4972312b9b46da6f05afb5ac5d28e77ddcf0710d829dc
# The pinned base image is a snapshot. Install the Alpine security fixes released since. curl is not in the
# slim image; removing it is only a safeguard (the health check uses wget). Then go back to the non-root user.
# Changing ALPINE_FIXES (CI passes the run id) busts the layer cache, so the upgrade runs on every build.
ARG ALPINE_FIXES=local
USER root
RUN echo "Alpine fixes build: ${ALPINE_FIXES}" && apk del --no-cache curl libcurl && apk upgrade --no-cache
USER 101
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
    CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1
