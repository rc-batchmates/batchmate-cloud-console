#!/usr/bin/env bash

SCRIPT_DIR="$(dirname "${BASH_SOURCE[0]}")"

mkdir -p "$SCRIPT_DIR/data"

podman run --rm -it \
  -v "$SCRIPT_DIR/data:/data:z" \
  -v "$SCRIPT_DIR/bootstrap.json:/bootstrap.json:ro,z" \
  -e SETTINGS_DIR=/data/settings \
  ghcr.io/credding/app-gateway:main uv run --no-sync ./scripts/bootstrap.py /bootstrap.json

podman pod create --name app-gateway \
  -v "$SCRIPT_DIR/data:/data:z" \
  -p 4160:4160 \
  -p 4161:4161 \

podman run -d --pod app-gateway --name app-gateway-dev-idp --replace \
  ghcr.io/credding/app-gateway:main /app/.venv/bin/fastapi run ./scripts/dev_idp.py --port 4161

podman run -d --pod app-gateway --name app-gateway --replace \
  -e SETTINGS_DIR=/data/settings \
  ghcr.io/credding/app-gateway:main /app/.venv/bin/fastapi run --port 4160 --forwarded-allow-ips="*"
