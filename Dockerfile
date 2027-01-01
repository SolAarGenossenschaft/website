# The website: pages, form and mail sending in one Node process on port 8080.
#
# The base images are pinned by digest; Dependabot needs the tag before it to
# find the next one. Chainguard deletes old digests after a
# while; the build then fails with "manifest unknown" and both need a new pin:
#   podman pull cgr.dev/chainguard/node:latest-dev   (and :latest)
#   podman image inspect --format '{{.Digest}}' cgr.dev/chainguard/node:latest-dev

# cgr.dev/chainguard/node:latest-dev, 2026-12-31, node 26.15.1
FROM cgr.dev/chainguard/node:latest-dev@sha256:f8dbf15b171ea2c0f61644c96c88495a2156d8a99f3934c6e74354ede6822733 AS builder
WORKDIR /build
# corepack replaces /usr/bin/pnpm, which needs root. The build itself does not.
ENV COREPACK_HOME=/opt/corepack ASTRO_TELEMETRY_DISABLED=1
USER root
COPY package.json ./
RUN mkdir -p "$COREPACK_HOME" \
 && corepack enable \
 && corepack install \
 && chown -R node:node "$COREPACK_HOME" /build
USER node
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY --chown=node:node . ./
RUN pnpm build && pnpm prune --prod --ignore-scripts

# cgr.dev/chainguard/node:latest, 2026-12-31, node 26.15.1
FROM cgr.dev/chainguard/node:latest@sha256:4eef2a4d269ab7542d602502fc2ddbbf654f0a4420ece4f09795378bd83ef76f
WORKDIR /app
COPY --from=builder /build/package.json ./
COPY --from=builder /build/node_modules ./node_modules
COPY --from=builder /build/dist ./dist
COPY server ./server
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
EXPOSE 8080
USER 65532
# The image's entrypoint is node.
CMD ["server/start.mjs"]
