#!/bin/sh
# Install with docker-compose.yml at /opt/aghsan. One instance only.
set -eu
cd /opt/aghsan
image=${1:?Pass a GHCR image digest}
printf '%s\n' "$image" | grep -Eq '^ghcr\.io/fadisuleiman1991/aghsan@sha256:[a-f0-9]{64}$' || { echo "Invalid image digest" >&2; exit 2; }
# Use an atomic marker; leave database and object volume untouched.
umask 077
old=""
if [ -f .deployed-image ]; then old=$(cat .deployed-image); fi
AGHSAN_IMAGE="$image" docker compose pull aghsan
if ! AGHSAN_IMAGE="$image" docker compose up -d --wait --wait-timeout 120 aghsan; then
  echo "Deployment health check failed." >&2
  if printf '%s\n' "$old" | grep -Eq '^ghcr\.io/fadisuleiman1991/aghsan@sha256:[a-f0-9]{64}$'; then
    echo "Restoring previous image (not downgrading the database)." >&2
    AGHSAN_IMAGE="$old" docker compose up -d --wait --wait-timeout 120 aghsan
  fi
  exit 1
fi
printf '%s\n' "$image" > .deployed-image.tmp
mv .deployed-image.tmp .deployed-image
