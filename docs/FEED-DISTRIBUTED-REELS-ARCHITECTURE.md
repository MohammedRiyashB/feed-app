# FEED Distributed Media Storage (DMS) — Reels Beta

## Purpose

The Reels UI uses the existing public posts collection for metadata. Video bytes must be stored outside Firestore. The Reels beta uploader deliberately refuses to publish until an independent storage network confirms durable copies. It does not fall back to UploadThing, Firebase Storage, Firestore inline data, browser cache, or the uploader's device.

## Required network properties

- At least two independent online storage nodes at upload finalization; target three replicas across independent operators/failure domains.
- A node must acknowledge verified bytes and a durable pin/retention lease, not just accept an upload to temporary RAM or a browser cache.
- Nodes expose HTTPS APIs; browser peers cannot be expected to accept arbitrary inbound TCP/UDP connections.
- Storage provider discovery, node authentication, quotas, abuse controls, copyright reporting, deletion/tombstones, encryption policy, retention status, and health monitoring are coordinator responsibilities.
- The coordinator stores only upload state and a content-addressed manifest. It must not proxy the video bytes if the goal is to avoid one central bandwidth bottleneck.

## Browser client protocol implemented by the beta

Configure VITE_FEED_REELS_STORAGE_ENDPOINT with the HTTPS base URL of a coordinator implementing:

### GET /v1/network/health

Example JSON fields:
- onlineNodes: 5
- readyReplicas: 3
- minReplicas: 2
- canAcceptUploads: true
- maxFileBytes: 5368709120

### POST /v1/uploads/initiate

Authenticated with a Firebase ID token. Request fields:
- fileName
- contentType
- totalBytes
- chunkSizeBytes (client requests 8 MiB)
- requestedReplicas (client requests 3)
- contentHashAlgorithm (sha256)
- visibility (public)

Response: uploadId, chunkSizeBytes, and optionally receivedChunks for resumable uploads. The client sends a stable clientUploadKey derived from the signed-in user and file identity; the coordinator must return the same in-progress upload session for repeated initiate calls with the same authenticated user and key, so already-acknowledged chunks can be skipped after reconnecting.

### PUT /v1/uploads/{uploadId}/chunks/{index}

Authenticated binary chunk. Headers: Content-Range, X-Chunk-SHA256, Content-Type: application/octet-stream. The coordinator verifies the hash and durably writes the chunk to storage nodes before acknowledging it. Chunk upload is resumable by returning receivedChunks from initiate.

### POST /v1/uploads/{uploadId}/complete

Authenticated JSON fields: totalChunks, totalBytes, requestedReplicas.

Example successful response fields:
- cid: bafy...
- playbackUrl: HTTPS media URL
- readyReplicas: 3
- totalBytes: actual object size
- state: pinned

The client publishes Reel metadata only when playbackUrl is HTTPS, state is pinned, and at least two replicas are confirmed. The media URL is saved in the existing Firestore posts document with category Reels and media type video.

## Playback

The initial beta player reads the verified HTTPS playbackUrl as a normal HTML video source. For production, the storage network should expose HLS/DASH renditions (2160p/1080p/720p), byte-range support, regional caches, and a signed/authorized manifest where required. The page uses IntersectionObserver to play the visible Reel and pause off-screen videos.

## Important operational truth

IPFS content addressing alone does not guarantee persistence: a node must pin and retain content. Browser P2P can accelerate delivery while peers are online, but it cannot be the only source for overnight/24x7 playback. Every public Reel needs enough independent, online, durable replicas. There is no unlimited or zero-bandwidth storage pool; the network needs real disk, power and internet supplied by its operators.

## Open-source research starting points

- IPFS / Helia: https://github.com/ipfs/helia
- IPFS Kubo: https://github.com/ipfs/kubo
- WebTorrent: https://github.com/webtorrent/webtorrent
- PeerTube: https://github.com/Chocobozzz/PeerTube

These projects are components or examples, not a free unlimited permanent video-storage network that can be switched on without node operators.
