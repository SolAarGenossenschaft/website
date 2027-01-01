#!/bin/sh
# Test stack for the browser tests: the website's container and Mailpit, a mail
# server that delivers nothing and shows what it received.
#   scripts/e2e-stack.sh up     build the website and its image, start both
#   scripts/e2e-stack.sh down   stop and remove both
#   scripts/e2e-stack.sh pull   only fetch the images that "up" needs
# With IMAGE=<name> set, "up" uses that image instead of building one.
set -eu
cd "$(dirname "$0")/.."

pod=solaar-e2e
mailpit=docker.io/axllent/mailpit:v1.35.1

pull() {
  podman pull --quiet "$(sed -n 's/^FROM //p' Dockerfile)"
  podman pull --quiet "$mailpit"
}

down() {
  podman pod rm --force --ignore --time 2 "$pod" >/dev/null
}

up() {
  if [ -z "${IMAGE:-}" ]; then
    IMAGE=localhost/solaar-web:e2e
    pnpm build
    podman build --tag "$IMAGE" .
  fi
  down
  # Containers in a pod share "localhost"; only the published ports are visible
  # from outside, so the mail port 1025 is not.
  podman pod create --name "$pod" \
    --publish 127.0.0.1:18080:8080 --publish 127.0.0.1:18025:8025 >/dev/null
  podman run --detach --pod "$pod" --name "$pod-mail" "$mailpit" >/dev/null
  # As in the cluster: read-only file system, no root.
  podman run --detach --pod "$pod" --name "$pod-web" \
    --read-only --user 65532 --memory 256m \
    --env SMTP_HOST=127.0.0.1 --env SMTP_PORT=1025 --env SMTP_REQUIRE_TLS=false \
    --env MAIL_FROM=website@solaar.ch --env MAIL_TO=kontakt@solaar.ch \
    "$IMAGE" >/dev/null
  for _ in $(seq 60); do
    if curl -fs http://127.0.0.1:18080/health >/dev/null &&
      curl -fs http://127.0.0.1:18025/api/v1/info >/dev/null; then
      echo "site http://127.0.0.1:18080, mail http://127.0.0.1:18025"
      return
    fi
    sleep 0.5
  done
  echo "the stack does not answer after 30 s:" >&2
  podman logs "$pod-web" >&2
  exit 1
}

case "${1:-}" in
  up | down | pull) "$1" ;;
  *) echo "usage: $0 up|down|pull" >&2; exit 2 ;;
esac
