// HD Voice (Opus 48 kHz Stereo) and Full-HD Video (up to 1080p, 4.5 Mbps) WebRTC tuning & fast-connect helpers.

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
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:global.stun.twilio.com:3478' },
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
    sampleSize: { ideal: 16 },
    channelCount: { ideal: 1 },
  };
}

export function getHdVideoConstraints(facingMode: 'user' | 'environment' = 'user'): MediaTrackConstraints {
  return {
    facingMode: { ideal: facingMode },
    width: { ideal: 1280, min: 640 },
    height: { ideal: 720, min: 360 },
    frameRate: { ideal: 30, max: 30 },
  };
}

export function get720pVideoConstraints(facingMode: 'user' | 'environment' = 'user'): MediaTrackConstraints {
  return {
    facingMode: { ideal: facingMode },
    width: { ideal: 960 },
    height: { ideal: 540 },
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

function tagTracksForHd(stream: MediaStream): MediaStream {
  stream.getVideoTracks().forEach((t) => {
    try {
      t.contentHint = 'motion';
    } catch {
      // ignore unsupported
    }
  });
  stream.getAudioTracks().forEach((t) => {
    try {
      t.contentHint = 'speech';
    } catch {
      // ignore unsupported
    }
  });
  return stream;
}

/**
 * Acquires HD (720p@30fps) -> qHD (540p) -> default audio/video media with fast progressive fallback.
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
        { audio: getHdAudioConstraints(), video: get720pVideoConstraints(facingMode) },
        { audio: true, video: { facingMode: { ideal: facingMode } } },
        { audio: true, video: true },
      ]
    : [
        { audio: getHdAudioConstraints(), video: false },
        { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false },
        { audio: true, video: false },
      ];

  let lastErr: unknown = null;
  for (const constraints of attempts) {
    try {
      const s = await navigator.mediaDevices.getUserMedia(constraints);
      return tagTracksForHd(s);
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
    { video: get720pVideoConstraints(facingMode), audio: false },
    { video: { facingMode: { ideal: facingMode } }, audio: false },
    { video: true, audio: false },
  ];

  let lastErr: unknown = null;
  for (const constraints of attempts) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      const track = stream.getVideoTracks()[0];
      if (track) {
        try {
          track.contentHint = 'motion';
        } catch {
          // ignore
        }
        return track;
      }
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

/** Prefer hardware-accelerated H.264 first on mobile & desktop, then VP9 / VP8 for smooth HD video. */
export function preferHdVideoCodecs(pc: RTCPeerConnection): void {
  try {
    if (typeof RTCRtpReceiver.getCapabilities !== 'function') return;
    const caps = RTCRtpReceiver.getCapabilities('video');
    if (!caps?.codecs?.length) return;
    const score = (mime: string) => {
      const m = mime.toLowerCase();
      if (m.includes('h264')) return 3;
      if (m.includes('vp9')) return 2;
      if (m.includes('vp8')) return 1;
      return 0;
    };
    const sorted = [...caps.codecs].sort((a, b) => score(b.mimeType) - score(a.mimeType));
    pc.getTransceivers().forEach((tr) => {
      if (tr.sender?.track?.kind === 'video' && typeof tr.setCodecPreferences === 'function') {
        try {
          tr.setCodecPreferences(sorted);
        } catch {
          // browser may reject unsupported codec order
        }
      }
    });
  } catch {
    // ignore
  }
}

/**
 * Tunes SDP for crisp HD Voice (Opus 48 kHz, 128 kbps, in-band FEC) and smooth HD video (up to 3.5 Mbps).
 */
export function tuneSdpForHdMedia(rawSdp: string, isVideo: boolean): string {
  const lines = rawSdp.replace(/\r\n/g, '\n').split('\n');
  let opusPt: string | null = null;
  const videoPts: string[] = [];

  let scanningVideo = false;
  for (const line of lines) {
    if (line.startsWith('m=')) {
      scanningVideo = line.startsWith('m=video ');
      continue;
    }
    const opusMatch = line.match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
    if (opusMatch) opusPt = opusMatch[1];
    if (scanningVideo) {
      const vpMatch = line.match(/^a=rtpmap:(\d+)\s+(H264|VP9|VP8)\//i);
      if (vpMatch) videoPts.push(vpMatch[1]);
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
      params.set('maxaveragebitrate', '128000');
      params.set('maxplaybackrate', '48000');
      params.set('sprop-maxcapturerate', '48000');
      params.set('minptime', '10');
      params.set('stereo', '0');
      params.set('sprop-stereo', '0');
      params.set('useinbandfec', '1');
      params.set('usedtx', '0');
      params.set('cbr', '0');
      const rebuilt = Array.from(params.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join(';');
      out.push(`a=fmtp:${opusPt} ${rebuilt}`);
      continue;
    }

    // Hint fast-ramp HD bitrate to WebRTC congestion controller
    const fmtpMatch = inVideoSection ? line.match(/^a=fmtp:(\d+)\s+(.*)$/) : null;
    if (isVideo && fmtpMatch && videoPts.includes(fmtpMatch[1]) && !fmtpMatch[2].includes('x-google-start-bitrate')) {
      const suffix = fmtpMatch[2].endsWith(';') ? '' : ';';
      out.push(
        `a=fmtp:${fmtpMatch[1]} ${fmtpMatch[2]}${suffix}x-google-min-bitrate=500;x-google-start-bitrate=1500;x-google-max-bitrate=3500`
      );
      continue;
    }

    if (isVideo && inVideoSection && !videoBwInserted && line.startsWith('c=IN ')) {
      out.push(line);
      out.push('b=AS:3500');
      out.push('b=TIAS:3500000');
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
        (params.encodings[0] as RTCRtpEncodingParameters & { priority?: string; networkPriority?: string }).priority = 'high';
        (params.encodings[0] as RTCRtpEncodingParameters & { priority?: string; networkPriority?: string }).networkPriority = 'high';
      } else if (sender.track.kind === 'video' && isVideo) {
        params.encodings[0].maxBitrate = 3_500_000;
        params.encodings[0].maxFramerate = 30;
        params.encodings[0].scaleResolutionDownBy = 1;
        (params.encodings[0] as RTCRtpEncodingParameters & { priority?: string; networkPriority?: string }).priority = 'high';
        (params.encodings[0] as RTCRtpEncodingParameters & { priority?: string; networkPriority?: string }).networkPriority = 'high';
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
        if (typeof stat.bytesReceived === 'number') totalBytes += stat.bytesReceived;
        if (typeof stat.packetsLost === 'number') packetsLost += Math.max(0, stat.packetsLost);
        if (typeof stat.packetsReceived === 'number') packetsReceived += stat.packetsReceived;
        if (stat.kind === 'video') {
          if (typeof stat.frameWidth === 'number' && stat.frameWidth > width) width = stat.frameWidth;
          if (typeof stat.frameHeight === 'number' && stat.frameHeight > height) height = stat.frameHeight;
          if (stat.codecId && codecMap.has(stat.codecId)) codec = codecMap.get(stat.codecId) ?? null;
        } else if (!codec && stat.codecId && codecMap.has(stat.codecId)) {
          codec = codecMap.get(stat.codecId) ?? null;
        }
      }
    });
  } catch {
    return {
      stats: { rttMs: null, bitrateKbps: null, resolution: null, codec: null, packetLossPct: null, qualityTier: 'connecting' },
      nextBytes: prevBytes,
    };
  }

  let bitrateKbps: number | null = null;
  if (prevBytes.ts > 0 && bytesTs > prevBytes.ts && totalBytes >= prevBytes.bytes) {
    const dtSec = (bytesTs - prevBytes.ts) / 1000;
    bitrateKbps = Math.round(((totalBytes - prevBytes.bytes) * 8) / dtSec / 1000);
  }

  const totalPkts = packetsLost + packetsReceived;
  const packetLossPct = totalPkts > 0 ? Math.round((packetsLost / totalPkts) * 1000) / 10 : 0;

  let qualityTier: CallQualityStats['qualityTier'] = 'good';
  if ((rttMs !== null && rttMs > 350) || packetLossPct > 8) qualityTier = 'poor';
  else if ((rttMs !== null && rttMs > 180) || packetLossPct > 3) qualityTier = 'fair';
  else if (
    (height >= 720) ||
    (rttMs !== null && rttMs <= 120 && (bitrateKbps === null || bitrateKbps >= 80))
  ) {
    qualityTier = 'hd';
  }

  return {
    stats: {
      rttMs,
      bitrateKbps,
      resolution: width > 0 && height > 0 ? `${width}×${height}` : null,
      codec,
      packetLossPct,
      qualityTier,
    },
    nextBytes: { bytes: totalBytes, ts: bytesTs },
  };
}
