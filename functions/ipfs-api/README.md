# FEED Secure IPFS Reels API

Backend service that keeps IPFS provider credentials **strictly server-side**, verifies Firebase Authentication ID tokens, validates uploaded MP4/WebM binary headers, pins Reels to IPFS, verifies pin status before publishing to Firestore, handles deletion/unpinning, and powers the `/admin/media` dashboard.

## Verified No-Credit-Card Free Tiers (Dec 2026)

| Provider | Free Storage | Pinned Files | Monthly Bandwidth | Card Required? |
|---|---|---|---|---|
| **Filebase** (`IPFS_PROVIDER=filebase`, default) | 5 GB pooled | 500 files | 10 GB IPFS egress | No |
| **Pinata** (`IPFS_PROVIDER=pinata`) | 1 GB total | 500 files | 10 GB gateway BW | No |

> **Important:** Neither provider guarantees unlimited or permanent free storage. Public IPFS content remains accessible as long as at least one node keeps it pinned, and unpinning does **not** guarantee immediate deletion from every cache or node on the network. Only **public** Reels should be uploaded to IPFS — never private messages or private media.

## 1. Local Setup

```bash
cd functions/ipfs-api
cp .env.example .env
# Fill FILEBASE_IPFS_KEY (or PINATA_JWT) and ADMIN_UIDS in .env
npm install
npm run build
npm start
```

## 2. Deploy to Google Cloud Run (Recommended)

```bash
gcloud run deploy feed-ipfs-api \
  --source functions/ipfs-api \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars IPFS_PROVIDER=filebase,FIREBASE_PROJECT_ID=airseeds,ALLOWED_ORIGIN=https://feedmedia.web.app \
  --set-secrets FILEBASE_IPFS_KEY=FILEBASE_IPFS_KEY:latest
```

Then set the returned public HTTPS URL as the GitHub repository secret **`VITE_IPFS_API_URL`** (this is only the backend URL — **never** put provider keys in `VITE_*`!).
