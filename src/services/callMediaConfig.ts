// HD Voice (Opus 48 kHz) and High-Quality Video (up to 1080p) WebRTC tuning & stats helpers.

export interface CallQualityStats {
  rttMs: number | null;
  bitrateKbps: number | null;
  resolution: string | null;
  codec: string | null;
  packetLossPct: number | null;
  qualityTier: 'hd' | 'good' | 'fair' | 'poor' | 'connecting';
}

export function getCallIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];

  const turnUrl = import.meta.env.VITE_TURN_URL as string | undefined;
  const turnUsername = import.meta.env.VITE_TURN_USERNAME as string | undefined;
  const turnCredential = import.meta.env.VITE_TURN_CREDENTIAL as string | undefined;

  if (turnUrl && turnUrl.trim()) {
    servers.push({
      urls: turnUrl.trim(),
      ...(turnUsername ? { username: turnUsername } : {}),
      ...(turnCredential ? { credential: turnCredential } : {}),
    });
  }

  return servers;
}

export function getHdAudioConstraints(): MediaTrackConstraints {
  return {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    sampleRate: { ideal: 48000 },
  };
}

export function getHdVideoConstraints(facingMode: 'user' | 'environment' = 'user'): MediaTrackConstraints {
  return {
    facingMode: { ideal: facingMode },
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30 },
  };
}

export function describeMediaError(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera or microphone permission is blocked. Enable permissions in browser or app settings.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Camera or microphone is already in use by another app. Close it and try again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera or microphone was found on this device.';
  }
  if (name === 'OverconstrainedError') {
    return 'Camera settings were not supported by this device.';
  }
  return err instanceof Error ? err.message : 'Could not access microphone or camera.';
}

/**
 * Acquires audio/video media with progressive fallback so portrait mobile
 * cameras, older laptops, and Android WebViews never fail on strict constraints.
 */
export async function acquireCallMediaWithFallback(
  isVideo: boolean,
  facingMode: 'user' | 'environment'
): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera and microphone access requires HTTPS and a supported browser.');
  }

  const attempts: MediaStreamConstraints[] = isVideo
    ? [
        { audio: getHdAudioConstraints(), video: getHdVideoConstraints(facingMode) },
        { audio: true, video: { facingMode: { ideal: facingMode } } },
        { audio: true, video: true },
      ]
    : [
        { audio: getHdAudioConstraints(), video: false },
        { audio: true, video: false },
      ];

  let lastErr: unknown = null;
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastErr = err;
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        throw new Error(describeMediaError(err));
      }
    }
  }
  throw new Error(describeMediaError(lastErr));
}

export async function acquireCameraTrackWithFallback(
  facingMode: 'user' | 'environment'
): Promise<MediaStreamTrack> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera access requires HTTPS and a supported browser.');
  }

  const attempts: MediaStreamConstraints[] = [
    { video: getHdVideoConstraints(facingMode), audio: false },
    { video: { facingMode: { ideal: facingMode } }, audio: false },
    { video: true, audio: false },
  ];

  let lastErr: unknown = null;
  for (const constraints of attempts) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      const track = stream.getVideoTracks()[0];
      if (track) return track;
    } catch (err) {
      lastErr = err;
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        throw new Error(describeMediaError(err));
      }
    }
  }
  throw new Error(describeMediaError(lastErr));
}

/**
 * Tunes SDP for crisp HD Voice (Opus 48 kHz, 128 kbps, in-band FEC) and high-quality video (up to 2.5 Mbps).
 */
export function tuneSdpForHdMedia(rawSdp: string, isVideo: boolean): string {
  const lines = rawSdp.replace(/\r\n/g, '\n').split('\n');
  let opusPt: string | null = null;

  for (const line of lines) {
    const match = line.match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
    if (match) {
      opusPt = match[1];
      break;
    }
  }

  const out: string[] = [];
  let inVideoSection = false;
  let videoBwInserted = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('m=')) {
      inVideoSection = line.startsWith('m=video ');
      videoBwInserted = false;
      out.push(line);
      continue;
    }

    if (opusPt && line.startsWith(`a=fmtp:${opusPt} `)) {
      const existing = line.slice(`a=fmtp:${opusPt} `.length).trim();
      const params = new Map<string, string>();
      existing.split(';').forEach((part) => {
        const [k, v] = part.trim().split('=');
        if (k && v !== undefined) params.set(k.trim(), v.trim());
      });
      // Fullband 48 kHz HD Voice with FEC packet-loss resilience
      params.set('maxaveragebitrate', '128000');
      params.set('maxplaybackrate', '48000');
      params.set('sprop-maxcapturerate', '48000');
      params.set('useinbandfec', '1');
      params.set('usedtx', '0');
      params.set('cbr', '0');
      const rebuilt = Array.from(params.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join(';');
      out.push(`a=fmtp:${opusPt} ${rebuilt}`);
      continue;
    }

    if (isVideo && inVideoSection && !videoBwInserted && line.startsWith('c=IN ')) {
      out.push(line);
      out.push('b=AS:2500');
      videoBwInserted = true;
      continue;
    }

    out.push(line);
  }

  return out.filter((l, idx, arr) => l !== '' || idx === arr.length - 1).join('\r\n');
}

export async function applyHdSenderParameters(
  pc: RTCPeerConnection,
  isVideo: boolean
): Promise<void> {
  const senders = pc.getSenders();
  for (const sender of senders) {
    if (!sender.track) continue;
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      if (sender.track.kind === 'audio') {
        params.encodings[0].maxBitrate = 128_000;
      } else if (sender.track.kind === 'video' && isVideo) {
        params.encodings[0].maxBitrate = 2_500_000;
        params.encodings[0].maxFramerate = 30;
        (params as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference =
          'balanced';
      }
      await sender.setParameters(params);
    } catch {
      // Browser may reject optional sender parameters
    }
  }
}

export async function readCallQualityStats(
  pc: RTCPeerConnection,
  prevBytes: { bytes: number; ts: number }
): Promise<{ stats: CallQualityStats; nextBytes: { bytes: number; ts: number } }> {
  let rttMs: number | null = null;
  let totalBytes = 0;
  let bytesTs = Date.now();
  let width = 0;
  let height = 0;
  let codec: string | null = null;
  let packetsLost = 0;
  let packetsReceived = 0;

  try {
    const report = await pc.getStats();
    const codecMap = new Map<string, string>();
    report.forEach((stat) => {
      if (stat.type === 'codec' && typeof stat.mimeType === 'string') {
        const short = stat.mimeType.split('/')[1]?.toUpperCase() || stat.mimeType;
        codecMap.set(stat.id, short);
      }
    });

    report.forEach((stat) => {
      if (stat.type === 'candidate-pair' && stat.state === 'succeeded' && stat.nominated) {
        if (typeof stat.currentRoundTripTime === 'number') {
          rttMs = Math.round(stat.currentRoundTripTime * 1000);
        }
      }
      if (stat.type === 'inbound-rtp') {
        if (typeof stat.bytesReceived === 'number') {
          totalBytes += stat.bytesReceived;
          bytesTs = stat.timestamp || bytesTs;
        }
        if (typeof stat.packetsLost === 'number') packetsLost += Math.max(0, stat.packetsLost);
        if (typeof stat.packetsReceived === 'number') packetsReceived += Math.max(0, stat.packetsReceived);
        if (stat.kind === 'video') {
          if (typeof stat.frameWidth === 'number' && stat.frameWidth > width) width = stat.frameWidth;
          if (typeof stat.frameHeight === 'number' && stat.frameHeight > height) height = stat.frameHeight;
          if (typeof stat.codecId === 'string' && codecMap.has(stat.codecId)) {
            codec = codecMap.get(stat.codecId)!;
          }
        } else if (!codec && typeof stat.codecId === 'string' && codecMap.has(stat.codecId)) {
          codec = codecMap.get(stat.codecId)!;
        }
      }
    });
  } catch {
    return {
      stats: {
        rttMs: null,
        bitrateKbps: null,
        resolution: null,
        codec: null,
        packetLossPct: null,
        qualityTier: 'connecting',
      },
      nextBytes: prevBytes,
    };
  }

  let bitrateKbps: number | null = null;
  if (prevBytes.ts > 0 && bytesTs > prevBytes.ts && totalBytes >= prevBytes.bytes) {
    const dtSec = (bytesTs - prevBytes.ts) / 1000;
    bitrateKbps = Math.round(((totalBytes - prevBytes.bytes) * 8) / (dtSec * 1000));
  }

  const totalPkts = packetsLost + packetsReceived;
  const packetLossPct = totalPkts > 0 ? Math.round((packetsLost / totalPkts) * 1000) / 10 : null;
  const resolution =
    height > 0
      ? height >= 1000
        ? '1080p HD'
        : height >= 680
        ? '720p HD'
        : height >= 450
        ? '480p'
        : `${width}×${height}`
      : null;

  let qualityTier: CallQualityStats['qualityTier'] = 'hd';
  if (rttMs === null && bitrateKbps === null) {
    qualityTier = 'connecting';
  } else if ((rttMs !== null && rttMs > 320) || (packetLossPct !== null && packetLossPct > 8)) {
    qualityTier = 'poor';
  } else if ((rttMs !== null && rttMs > 180) || (packetLossPct !== null && packetLossPct > 3.5)) {
    qualityTier = 'fair';
  } else if ((rttMs !== null && rttMs > 90) || (packetLossPct !== null && packetLossPct > 1.2)) {
    qualityTier = 'good';
  }

  return {
    stats: { rttMs, bitrateKbps, resolution, codec, packetLossPct, qualityTier },
    nextBytes: { bytes: totalBytes, ts: bytesTs },
  };
}
