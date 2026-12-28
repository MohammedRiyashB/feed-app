# FEED Reels: 24/7 distributed media delivery

FEED's Reels media plane uses IPFS Kubo peers coordinated by IPFS Cluster. The coordinator is the small authenticated control plane; it is not the permanent media store.

## Upload lifecycle

1. Firebase Authentication issues the creator's ID token.
2. The browser initiates a resumable upload session and sends 8 MiB chunks with a Content-Range header and SHA-256 digest.
3. The coordinator verifies identity, file type, chunk boundaries, hashes, upload ownership, and maximum file size.
4. The coordinator assembles the received chunks in a temporary staging directory and streams the file to the IPFS Cluster /add API.
5. IPFS Cluster imports the file as a UnixFS DAG and assigns the pin to at least 2 peers (target 3).
6. The coordinator polls the Cluster pin status and counts only peers reporting pinned.
7. Only after 2 verified pins exist does the coordinator return a public HTTPS gateway URL and the browser publish the Reel metadata to FEED's existing Firestore posts collection.
8. The temporary staged video is deleted. Permanent blocks remain on the assigned node operators' disks. The coordinator checks free staging capacity before accepting a new session and limits active sessions per account.

## Delivery lifecycle

Reels use an immutable CID path such as https://media.example.com/ipfs/<cid>. Each operator can expose its own Kubo gateway behind Caddy. The website tries the stored gateway URL and then configured fallback gateway domains. Kubo gateways can retrieve blocks from other online IPFS peers through the IPFS network, and long-lived caching can be applied by an optional CDN.

## Reliability contract

- Minimum verified replicas: 2.
- Target replicas: 3.
- Creator device availability: not required after successful upload.
- Viewer device availability: not required for retention.
- Operator disk, uptime, power, and internet: required.
- If all copies are deleted or every copy is unreachable, the Reel is unavailable.

The IPFS Cluster documentation describes replication minimum/maximum and pin status as the source of truth. IPFS Cluster's /add endpoint sends the DAG to the selected pinning peers; the local=true option stages the ingest on the receiving peer before the cluster pin operation. Kubo's RPC/admin endpoint must stay private. See the official Cluster REST API, Cluster pinning guide, Cluster security and ports, and Kubo RPC API documentation.

Deployment and operator instructions are in infra/reels-network/README.md.
