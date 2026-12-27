// Provider-independent IPFS pinning service abstraction.
// Real adapters included for Filebase (5 GB free, no card) and Pinata (1 GB free, no card).
// All credentials MUST stay server-side in environment variables.

export interface UploadFileInput {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  metadata?: Record<string, string>;
}

export interface UploadResult {
  cid: string;
  provider: string;
  providerPinId?: string;
  sizeBytes: number;
  gatewayUrl: string;
}

export interface PinVerificationResult {
  cid: string;
  pinned: boolean;
  status: 'pinned' | 'pinning' | 'missing' | 'failed';
  rawStatus?: string;
  checkedAtMs: number;
}

export interface QuotaInfo {
  provider: string;
  usedBytes?: number;
  limitBytes?: number;
  pinnedCount?: number;
  limitFiles?: number;
  bandwidthBytes?: number;
  note: string;
}

export interface IPFSService {
  readonly name: 'filebase' | 'pinata';
  readonly gatewayBase: string;
  isConfigured(): boolean;
  uploadFile(input: UploadFileInput): Promise<UploadResult>;
  pinFile(cid: string, name: string): Promise<PinVerificationResult>;
  getCID(upload: UploadResult): string;
  verifyPinStatus(cid: string): Promise<PinVerificationResult>;
  getGatewayURL(cid: string): string;
  unpinFile(cid: string, providerPinId?: string): Promise<{ ok: boolean; status: string }>;
  getFileStatus(cid: string): Promise<PinVerificationResult>;
  getQuotaInfo(): Promise<QuotaInfo>;
}

function normalizeGateway(base: string, fallback: string): string {
  const clean = (base || fallback).trim().replace(/\/+$/, '');
  return clean.endsWith('/ipfs') ? clean : `${clean}/ipfs`;
}

/**
 * Pinata IPFS Pinning Provider (https://api.pinata.cloud)
 * Free tier verified Dec 2026: 1 GB total storage, 500 pinned files, 10 GB/mo bandwidth, no card.
 */
export class PinataProvider implements IPFSService {
  readonly name = 'pinata' as const;
  readonly gatewayBase: string;
  private readonly jwt: string;

  constructor(jwt: string, gatewayUrl: string) {
    this.jwt = jwt.trim();
    this.gatewayBase = normalizeGateway(gatewayUrl, 'https://gateway.pinata.cloud/ipfs');
  }

  isConfigured(): boolean {
    return this.jwt.length > 10;
  }

  getCID(upload: UploadResult): string {
    return upload.cid;
  }

  getGatewayURL(cid: string): string {
    return `${this.gatewayBase}/${encodeURIComponent(cid)}`;
  }

  async uploadFile(input: UploadFileInput): Promise<UploadResult> {
    if (!this.isConfigured()) {
      throw new Error('Pinata is not configured. Set PINATA_JWT on the backend server.');
    }
    const form = new FormData();
    const blob = new Blob([new Uint8Array(input.buffer)], { type: input.mimeType });
    form.append('file', blob, input.filename);
    form.append(
      'pinataMetadata',
      JSON.stringify({ name: input.filename, keyvalues: input.metadata || {} })
    );
    form.append('pinataOptions', JSON.stringify({ cidVersion: 1 }));

    const res = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.jwt}` },
      body: form,
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Pinata upload failed (${res.status}): ${body.slice(0, 200)}`);
    }
    const data = (await res.json()) as { IpfsHash?: string; PinSize?: number };
    if (!data.IpfsHash) throw new Error('Pinata did not return an IPFS CID.');
    return {
      cid: data.IpfsHash,
      provider: this.name,
      providerPinId: data.IpfsHash,
      sizeBytes: data.PinSize ?? input.buffer.byteLength,
      gatewayUrl: this.getGatewayURL(data.IpfsHash),
    };
  }

  async pinFile(cid: string, name: string): Promise<PinVerificationResult> {
    const res = await fetch('https://api.pinata.cloud/pinning/pinByHash', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.jwt}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ hashToPin: cid, pinataMetadata: { name } }),
    });
    return {
      cid,
      pinned: res.ok,
      status: res.ok ? 'pinning' : 'failed',
      rawStatus: `HTTP ${res.status}`,
      checkedAtMs: Date.now(),
    };
  }

  async verifyPinStatus(cid: string): Promise<PinVerificationResult> {
    const url = `https://api.pinata.cloud/data/pinList?hashContains=${encodeURIComponent(cid)}&status=pinned&pageLimit=1`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${this.jwt}` },
    });
    if (!res.ok) {
      return { cid, pinned: false, status: 'failed', rawStatus: `HTTP ${res.status}`, checkedAtMs: Date.now() };
    }
    const data = (await res.json()) as { count?: number; rows?: { ipfs_pin_hash?: string }[] };
    const found = (data.rows || []).some((r) => r.ipfs_pin_hash === cid);
    return {
      cid,
      pinned: found,
      status: found ? 'pinned' : 'missing',
      rawStatus: found ? 'pinned' : 'not_found',
      checkedAtMs: Date.now(),
    };
  }

  async getFileStatus(cid: string): Promise<PinVerificationResult> {
    return this.verifyPinStatus(cid);
  }

  async unpinFile(cid: string): Promise<{ ok: boolean; status: string }> {
    const res = await fetch(`https://api.pinata.cloud/pinning/unpin/${encodeURIComponent(cid)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${this.jwt}` },
    });
    if (res.ok || res.status === 404) {
      return { ok: true, status: res.status === 404 ? 'already_unpinned' : 'unpinned' };
    }
    return { ok: false, status: `HTTP ${res.status}` };
  }

  async getQuotaInfo(): Promise<QuotaInfo> {
    if (!this.isConfigured()) {
      return { provider: this.name, note: 'PINATA_JWT not configured.' };
    }
    try {
      const res = await fetch('https://api.pinata.cloud/data/userPinnedDataTotal', {
        headers: { Authorization: `Bearer ${this.jwt}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = (await res.json()) as { pin_count?: number; pin_size_total?: number };
      return {
        provider: this.name,
        usedBytes: d.pin_size_total,
        limitBytes: 1024 * 1024 * 1024, // 1 GB Free tier
        pinnedCount: d.pin_count,
        limitFiles: 500,
        note: 'Pinata Free Tier: 1 GB / 500 files / 10 GB mo gateway bandwidth (no card).',
      };
    } catch {
      return { provider: this.name, note: 'Could not query Pinata quota.' };
    }
  }
}

/**
 * Filebase IPFS Pinning & RPC Provider (https://rpc.filebase.io + https://api.filebase.io/v1/ipfs)
 * Free tier verified Dec 2026: 5 GB pooled storage, 500 pinned files, 10 GB/mo IPFS egress, no card.
 */
export class FilebaseProvider implements IPFSService {
  readonly name = 'filebase' as const;
  readonly gatewayBase: string;
  private readonly apiKey: string;

  constructor(apiKey: string, gatewayUrl: string) {
    this.apiKey = apiKey.trim();
    this.gatewayBase = normalizeGateway(gatewayUrl, 'https://ipfs.filebase.io/ipfs');
  }

  isConfigured(): boolean {
    return this.apiKey.length > 10;
  }

  getCID(upload: UploadResult): string {
    return upload.cid;
  }

  getGatewayURL(cid: string): string {
    return `${this.gatewayBase}/${encodeURIComponent(cid)}`;
  }

  async uploadFile(input: UploadFileInput): Promise<UploadResult> {
    if (!this.isConfigured()) {
      throw new Error('Filebase is not configured. Set FILEBASE_IPFS_KEY on the backend server.');
    }
    const form = new FormData();
    const blob = new Blob([new Uint8Array(input.buffer)], { type: input.mimeType });
    form.append('file', blob, input.filename);

    const res = await fetch('https://rpc.filebase.io/api/v0/add?cid-version=1&pin=true', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}` },
      body: form,
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Filebase upload failed (${res.status}): ${body.slice(0, 200)}`);
    }
    const data = (await res.json()) as { Hash?: string; Size?: string };
    if (!data.Hash) throw new Error('Filebase did not return an IPFS CID.');
    return {
      cid: data.Hash,
      provider: this.name,
      sizeBytes: data.Size ? Number(data.Size) : input.buffer.byteLength,
      gatewayUrl: this.getGatewayURL(data.Hash),
    };
  }

  async pinFile(cid: string, name: string): Promise<PinVerificationResult> {
    const res = await fetch('https://api.filebase.io/v1/ipfs/pins', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ cid, name }),
    });
    if (!res.ok) {
      return { cid, pinned: false, status: 'failed', rawStatus: `HTTP ${res.status}`, checkedAtMs: Date.now() };
    }
    const data = (await res.json()) as { status?: string };
    return {
      cid,
      pinned: data.status === 'pinned',
      status: data.status === 'pinned' ? 'pinned' : 'pinning',
      rawStatus: data.status,
      checkedAtMs: Date.now(),
    };
  }

  async verifyPinStatus(cid: string): Promise<PinVerificationResult> {
    const res = await fetch(`https://api.filebase.io/v1/ipfs/pins?cid=${encodeURIComponent(cid)}&limit=1`, {
      headers: { Authorization: `Bearer ${this.apiKey}` },
    });
    if (!res.ok) {
      return { cid, pinned: false, status: 'failed', rawStatus: `HTTP ${res.status}`, checkedAtMs: Date.now() };
    }
    const data = (await res.json()) as { results?: { status?: string; pin?: { cid?: string } }[] };
    const match = (data.results || []).find((r) => r.pin?.cid === cid);
    if (!match) {
      // Fallback: check public gateway HEAD when RPC-added before async PSA index finishes
      const gw = await fetch(this.getGatewayURL(cid), { method: 'HEAD' }).catch(() => null);
      if (gw?.ok) {
        return { cid, pinned: true, status: 'pinned', rawStatus: 'gateway_ok', checkedAtMs: Date.now() };
      }
      return { cid, pinned: false, status: 'missing', rawStatus: 'not_found', checkedAtMs: Date.now() };
    }
    const st = match.status === 'pinned' ? 'pinned' : match.status === 'failed' ? 'failed' : 'pinning';
    return { cid, pinned: st === 'pinned', status: st, rawStatus: match.status, checkedAtMs: Date.now() };
  }

  async getFileStatus(cid: string): Promise<PinVerificationResult> {
    return this.verifyPinStatus(cid);
  }

  async unpinFile(cid: string): Promise<{ ok: boolean; status: string }> {
    // Lookup PSA requestId by CID first
    const lookup = await fetch(`https://api.filebase.io/v1/ipfs/pins?cid=${encodeURIComponent(cid)}&limit=1`, {
      headers: { Authorization: `Bearer ${this.apiKey}` },
    });
    if (!lookup.ok) return { ok: false, status: `lookup_HTTP_${lookup.status}` };
    const data = (await lookup.json()) as { results?: { requestid?: string }[] };
    const requestId = data.results?.[0]?.requestid;
    if (!requestId) {
      // Fallback RPC unpin
      const rpc = await fetch(`https://rpc.filebase.io/api/v0/pin/rm?arg=${encodeURIComponent(cid)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.apiKey}` },
      });
      return { ok: rpc.ok || rpc.status === 500, status: rpc.ok ? 'unpinned_rpc' : `HTTP_${rpc.status}` };
    }
    const del = await fetch(`https://api.filebase.io/v1/ipfs/pins/${encodeURIComponent(requestId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${this.apiKey}` },
    });
    return { ok: del.ok || del.status === 404, status: del.ok ? 'unpinned' : `HTTP_${del.status}` };
  }

  async getQuotaInfo(): Promise<QuotaInfo> {
    return {
      provider: this.name,
      limitBytes: 5 * 1024 * 1024 * 1024, // 5 GB Free tier
      limitFiles: 500,
      note: 'Filebase Free Tier: 5 GB pooled / 500 pinned files / 10 GB mo IPFS egress (no card).',
    };
  }
}

export function createIPFSProvider(): IPFSService {
  const provider = (process.env.IPFS_PROVIDER || 'filebase').toLowerCase();
  if (provider === 'pinata') {
    return new PinataProvider(process.env.PINATA_JWT || '', process.env.PINATA_GATEWAY_URL || '');
  }
  return new FilebaseProvider(
    process.env.FILEBASE_IPFS_KEY || '',
    process.env.FILEBASE_GATEWAY_URL || ''
  );
}
