# The website: pages, form and mail sending in one Node process on port 8080.
# It only packs what "pnpm build" has put into dist; scripts/e2e-stack.sh does both.
#
# The base image is pinned by digest; Dependabot needs the tag before it to find
# the next one. Chainguard deletes old digests after a while; the build then
# fails with "manifest unknown" and needs a new pin:
#   podman pull cgr.dev/chainguard/node:latest
#   podman image inspect --format '{{.Digest}}' cgr.dev/chainguard/node:latest
# The major version of Node must be the one in mise.toml, which builds the site.
FROM cgr.dev/chainguard/node:latest@sha256:c1308166ed3a91b2186b811aefe303719373a1f6a769a21bb2c3856baa131a84
WORKDIR /app
COPY package.json ./
COPY dist ./dist
COPY server ./server
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
EXPOSE 8080
USER 65532
# The image's entrypoint is node.
CMD ["server/start.mjs"]
