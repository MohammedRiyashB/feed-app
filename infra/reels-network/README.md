# FEED 24/7 Distributed Reels Network

This is the deployable storage and delivery layer for FEED Reels. It replaces the previously unconfigured storage-coordinator contract with an authenticated upload coordinator backed by IPFS Cluster and Kubo peers.

## What runs

- **Firebase Authentication** verifies the signed-in creator before upload.
- **Coordinator** accepts resumable 8 MiB chunks, verifies each SHA-256 digest, and keeps only temporary staging files plus upload-session metadata.
- **IPFS Cluster** builds a content-addressed DAG and coordinates replication. The upload request requires a minimum of 2 pins and targets 3.
- **Kubo peers** retain the actual video blocks on storage operators' own disks and exchange blocks over the IPFS network.
- **Caddy gateways** expose HTTPS path gateways. The web client can fail over across gateway domains supplied at build time.
- **CRDT consensus** keeps the cluster pinset synchronized across peers.

No Firebase Storage, S3, UploadThing, Firestore video blobs, or browser IndexedDB is used as the permanent media store.

## Availability model

A Reel is not announced publicly until the coordinator sees at least 2 peers in the Cluster status map with the pinned state. The target is 3. A creator can close FEED or turn off their phone after the upload has completed.

At least 2 independent peer operators must keep their nodes online, retain the pinned blocks, and provide reachable IPFS connectivity. Three operators in different failure domains are recommended. If every retained copy is deleted or all copies are offline, the content cannot be retrieved. Storage capacity, power, and bandwidth are supplied by the operators; this project does not create unlimited free disk space.

The bootstrap host also runs the coordinator and a public gateway. Additional operators should publish their own gateway domain and add those domains to the FEED gateway fallback list. The bootstrap host is therefore not the only gateway, but it is the upload coordinator until a shared coordinator datastore / HA deployment is added.

## 1. Prepare the bootstrap operator

Requirements: Linux server, Docker Engine + Docker Compose plugin, public DNS names, ports 80/443/4001/9096 reachable, persistent disk, and a Firebase service-account JSON for project airseeds.

From infra/reels-network:

    cp .env.example .env
    mkdir -p secrets data

Edit .env:
- Set API_DOMAIN and GATEWAY_DOMAIN to DNS names pointing to this server.
- Set CLUSTER_SECRET to a private 32-byte hex secret (generate with openssl rand -hex 32).
- Set CLUSTER_API_PASSWORD to a strong random password (generate with openssl rand -base64 32).
- Set IPFS_STORAGE_MAX to a limit that fits the bootstrap node's available disk. It is a per-node ceiling, not preallocated space.
- Keep CLUSTER_TRUSTED_PEERS=* only when the cluster secret is shared exclusively with approved node operators.
- Keep MIN_REPLICAS=2 and TARGET_REPLICAS=3 for the initial network.

Place the Firebase service account at secrets/firebase-admin.json. Do not commit or send this file to node operators. The coordinator only needs it to verify Firebase ID tokens.

Start the bootstrap node and coordinator:

    docker compose up -d --build
    docker compose ps
    docker compose logs -f coordinator

The first peer alone is intentionally insufficient: the upload health endpoint reports canAcceptUploads=false until at least 2 Cluster peers are online.

## 2. Invite independent storage operators

Each operator needs its own Linux host and persistent disk. Share the cluster secret privately only with operators you approve. Give each operator the bootstrap multiaddress. Obtain the bootstrap peer ID with:

    docker compose exec cluster sh -lc 'ipfs-cluster-ctl --basic-auth "$CLUSTER_API_USER:$CLUSTER_API_PASSWORD" id'

A multiaddress has this form:

    /dns4/bootstrap.your-domain.example/tcp/9096/p2p/<bootstrap-peer-id>

On the operator host, copy operator-node/.env.example to .env, set:
- NODE_NAME to a unique peer name.
- GATEWAY_DOMAIN to a public DNS name for that operator's gateway.
- CLUSTER_SECRET to the private cluster secret.
- CLUSTER_PEER_ADDRESSES to the bootstrap multiaddress as plain text (no JSON brackets or quotes). Separate multiple multiaddresses with commas.
- CLUSTER_TRUSTED_PEERS to the trusted-peer policy supplied by the cluster administrator.
- IPFS_STORAGE_MAX to the amount of local disk this operator is willing to dedicate.

Then start the peer:

    docker compose -f docker-compose.yml up -d

The file above lives in infra/reels-network/operator-node. Open TCP/UDP 4001 for Kubo and TCP/UDP 9096 for Cluster peer communications, plus TCP 80/443 for the operator's HTTPS gateway. Keep the Kubo RPC port 5001 and Cluster REST API port 9094 private. Do not publish them on the public interface.

Invite at least 2 independent storage peers in addition to the bootstrap node. Check the bootstrap cluster with:

    docker compose exec cluster sh -lc 'ipfs-cluster-ctl --basic-auth "$CLUSTER_API_USER:$CLUSTER_API_PASSWORD" peers ls'

## 3. Connect the FEED website

Set these GitHub repository Actions secrets:

- VITE_FEED_REELS_STORAGE_ENDPOINT: https://<API_DOMAIN> (no trailing slash).
- VITE_FEED_REELS_GATEWAYS: comma-separated HTTPS IPFS gateway bases, each ending in /ipfs, for example https://media.example.com/ipfs,https://gateway.operator.example/ipfs.

The Firebase Hosting workflow injects these values into the Vite build. Push/merge the change to main to rebuild the static site with the coordinator endpoint and gateway fallback list.

The API allows browser origins listed in CORS_ORIGINS; include https://feedmedia.web.app and any custom FEED web domain you use.

## 4. Verify the network

    curl -fsS https://<API_DOMAIN>/healthz
    curl -fsS https://<API_DOMAIN>/v1/network/health
    docker compose exec cluster sh -lc 'ipfs-cluster-ctl --basic-auth "$CLUSTER_API_USER:$CLUSTER_API_PASSWORD" status'

The API health result should show at least 2 online peers before uploads are enabled. A completed upload must report state: pinned and readyReplicas >= 2.

## Security and operations

- Never expose Kubo RPC 5001, Cluster REST API 9094, or the IPFS proxy 9095 to the public internet. Only expose peer swarm ports and HTTPS gateways.
- Treat CLUSTER_SECRET as a cluster-admin credential when using wildcard trusted peers. Do not publish it in a public config file or give it to unvetted operators.
- Restrict SSH and Docker access on every node. Keep Docker and images patched.
- Use a disk with enough free capacity for the node's allocated replicas. Monitor free space and bandwidth; configure filesystem / volume quotas at the host level.
- Keep the coordinator's data/coordinator volume. It stores upload sessions and temporary chunk staging, not the permanent media library. Incomplete uploads expire after 24 hours. The API checks for roughly 2.2x the video size in free staging space and caps each account at 3 active upload sessions.
- Back up each operator's peer identity and cluster metadata volumes. Never copy one peer's identity volume to a second machine.
- Set up alerts for peer count, pin errors, free disk, gateway health, and replication below 2.
- Add moderation and deletion workflows before opening uploads to the public. Unpinning public user content must follow FEED's user deletion, reporting, and legal-retention rules.
- For large-scale traffic, put a CDN in front of the HTTPS gateways. The content is immutable by CID, so long-lived cache headers are safe. Do not route video bytes through the coordinator.

## Current scope and explicit limits

This implementation provides the upload coordinator, chunk verification, IPFS Cluster ingestion, replica confirmation, node deployment templates, HTTPS gateway setup, and frontend endpoint integration. It does not provision machines, DNS, TLS accounts, Firebase credentials, or node operators automatically. It does not promise unlimited storage or a storage SLA: the network reaches 24/7 availability only after independent operators are deployed and remain online. Coordinator horizontal scaling / shared session state and automated moderation/deletion are follow-on production hardening tasks.
