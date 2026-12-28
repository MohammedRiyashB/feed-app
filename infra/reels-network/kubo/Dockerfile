FROM ipfs/kubo:v0.43.1

# The official Kubo entrypoint runs executable scripts from /container-init.d
# after repository initialization and before the daemon starts.
COPY --chmod=755 entrypoint.sh /container-init.d/10-storage-max.sh
