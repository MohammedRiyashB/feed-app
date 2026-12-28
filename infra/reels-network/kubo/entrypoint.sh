#!/bin/sh
set -eu

if [ -n "${IPFS_STORAGE_MAX:-}" ]; then
  ipfs config Datastore.StorageMax "${IPFS_STORAGE_MAX}"
fi
