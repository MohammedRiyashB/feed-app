#!/bin/sh
set -eu

DATA_DIR="${DATA_DIR:-/data}"
mkdir -p "$DATA_DIR/uploads/keys"
chown node:node "$DATA_DIR" "$DATA_DIR/uploads" "$DATA_DIR/uploads/keys"

exec su-exec node:node node /app/server.js
