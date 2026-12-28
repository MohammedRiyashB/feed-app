import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { callAudio } from '../services/callAudio';
import {
  attachReceiverFrameDecryptor,
  attachSenderFrameEncryptor,
  deriveCallCryptoSession,
  decryptSignalPayload,
  encryptSignalPayload,
  generateCallKeyPair,
  randomSaltBase64Url,
  supportsEncodedFrameE2ee,
  type CallCryptoSession,
} from '../services/callCrypto';
import {
  acquireCallMediaWithFallback,
  acquireCameraTrackWithFallback,
  applyHdSenderParameters,
  getCallIceServers,
  preferHdVideoCodecs,
  readCallQualityStats,
  tuneSdpForHdMedia,
  type CallQualityStats,
} from '../services/callMediaConfig';
import {
  SignalAssembler,
  encodeSignalChunks,
  type CallSignalEnvelope,
  type CallType,
} from '../services/callSignaling';
import type { User } from '../types/instagram';
import { useInstagram } from './InstagramContext';

export type CallState =
  | 'idle'
  | 'outgoing'
  | 'incoming'
  | 'connecting'
  | 'connected'
  | 'ended';

interface CallContextValue {
  callState: CallState;
  callType: CallType;
  peer: User | null;
  callId: string | null;
  isCaller: boolean;
  minimized: boolean;
  setMinimized: (v: boolean) => void;
  audioMuted: boolean;
  videoOff: boolean;
  remoteAudioMuted: boolean;
  remoteVideoOff: boolean;
  facingMode: 'user' | 'environment';
  speakerOn: boolean;
  durationSec: number;
  endReason: string | null;
  e2eeActive: boolean;
  frameE2eeActive: boolean;
  safetyNumber: string;
  sasEmojis: string[];
  securitySheetOpen: boolean;
  setSecuritySheetOpen: (v: boolean) => void;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  stats: CallQualityStats;
  remoteSpeakingLevel: number;
  localSpeakingLevel: number;
  startCall: (peerUser: User, type: CallType) => Promise<void>;
  acceptCall: () => Promise<void>;
  declineCall: () => Promise<void>;
  endCall: () => Promise<void>;
  toggleMute: () => void;
  toggleVideo: () => Promise<void>;
  flipCamera: () => Promise<void>;
  toggleSpeaker: () => void;
  upgradeToVideo: () => Promise<void>;
}

const CallContext = createContext<CallContextValue | null>(null);

const RING_TIMEOUT_MS = 45_000;
const STALE_INVITE_MS = 45_000;

const INITIAL_STATS: CallQualityStats = {
  rttMs: null,
  bitrateKbps: null,
  resolution: null,
  codec: null,
  packetLossPct: null,
  qualityTier: 'connecting',
};

function generateCallId(): string {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentUser,
    getUser,
    registerSignalHandler,
    sendSignalDoc,
    deleteSignalDocs,
    sendCallLog,
    showToast,
  } = useInstagram();

  const [callState, setCallState] = useState<CallState>('idle');
  const [callType, setCallType] = useState<CallType>('audio');
  const [peer, setPeer] = useState<User | null>(null);
  const [callId, setCallId] = useState<string | null>(null);
  const [isCaller, setIsCaller] = useState(false);
  const [minimized, setMinimized] = useState(false);

  const [audioMuted, setAudioMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [remoteAudioMuted, setRemoteAudioMuted] = useState(false);
  const [remoteVideoOff, setRemoteVideoOff] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [speakerOn, setSpeakerOn] = useState(true);
  const [durationSec, setDurationSec] = useState(0);
  const [endReason, setEndReason] = useState<string | null>(null);

  const [e2eeActive, setE2eeActive] = useState(false);
  const [frameE2eeActive, setFrameE2eeActive] = useState(false);
  const [safetyNumber, setSafetyNumber] = useState('');
  const [sasEmojis, setSasEmojis] = useState<string[]>([]);
  const [securitySheetOpen, setSecuritySheetOpen] = useState(false);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [stats, setStats] = useState<CallQualityStats>(INITIAL_STATS);
  const [remoteSpeakingLevel, setRemoteSpeakingLevel] = useState(0);
  const [localSpeakingLevel, setLocalSpeakingLevel] = useState(0);

  // Refs for stable async WebRTC & Firestore callbacks
  const callStateRef = useRef<CallState>('idle');
  const callTypeRef = useRef<CallType>('audio');
  const callIdRef = useRef<string | null>(null);
  const peerRef = useRef<User | null>(null);
  const isCallerRef = useRef(false);
  const durationRef = useRef(0);
  const audioMutedRef = useRef(false);
  const videoOffRef = useRef(false);
  const facingModeRef = useRef<'user' | 'environment'>('user');
  const loggedCallIdsRef = useRef<Set<string>>(new Set());
  const handledInviteIdsRef = useRef<Set<string>>(new Set());

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const keyPairRef = useRef<CryptoKeyPair | null>(null);
  const myPubKeyB64Ref = useRef<string>('');
  const callSaltRef = useRef<string>('');
  const cryptoSessionRef = useRef<CallCryptoSession | null>(null);
  const useFrameE2eeRef = useRef(false);
  const encryptedSendersRef = useRef<WeakSet<RTCRtpSender>>(new WeakSet());
  const decryptedReceiversRef = useRef<WeakSet<RTCRtpReceiver>>(new WeakSet());

  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingEncryptedIceRef = useRef<NonNullable<CallSignalEnvelope['enc']>[]>([]);
  const lastIceRestartAtRef = useRef<number>(0);
  const sentSigDocIdsRef = useRef<string[]>([]);
  const assemblerRef = useRef(new SignalAssembler());
  const ringTimerRef = useRef<number | null>(null);
  const durationTimerRef = useRef<number | null>(null);
  const statsTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const prevBytesRef = useRef({ bytes: 0, ts: 0 });
  const levelRafRef = useRef<number | null>(null);
  const levelAudioCtxRef = useRef<AudioContext | null>(null);
  const incomingInviteRef = useRef<CallSignalEnvelope | null>(null);

  useEffect(() => { callStateRef.current = callState; }, [callState]);
  useEffect(() => { callTypeRef.current = callType; }, [callType]);
  useEffect(() => { callIdRef.current = callId; }, [callId]);
  useEffect(() => { peerRef.current = peer; }, [peer]);
  useEffect(() => { isCallerRef.current = isCaller; }, [isCaller]);
  useEffect(() => { durationRef.current = durationSec; }, [durationSec]);
  useEffect(() => { audioMutedRef.current = audioMuted; }, [audioMuted]);
  useEffect(() => { videoOffRef.current = videoOff; }, [videoOff]);
  useEffect(() => { facingModeRef.current = facingMode; }, [facingMode]);

  const sendEnvelope = useCallback(
    async (recipientId: string, envelope: CallSignalEnvelope) => {
      const chunks = encodeSignalChunks(envelope);
      for (const chunk of chunks) {
        const docId = await sendSignalDoc(recipientId, chunk);
        if (docId) sentSigDocIdsRef.current.push(docId);
      }
    },
    [sendSignalDoc]
  );

  const stopLevelMonitors = useCallback(() => {
    if (levelRafRef.current !== null) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    if (levelAudioCtxRef.current) {
      void levelAudioCtxRef.current.close().catch(() => {});
      levelAudioCtxRef.current = null;
    }
    setLocalSpeakingLevel(0);
    setRemoteSpeakingLevel(0);
  }, []);

  const startLevelMonitors = useCallback(
    (local: MediaStream | null, remote: MediaStream | null) => {
      stopLevelMonitors();
      if (typeof window === 'undefined') return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        levelAudioCtxRef.current = ctx;

        const makeAnalyser = (stream: MediaStream | null) => {
          if (!stream || stream.getAudioTracks().length === 0) return null;
          try {
            const src = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            analyser.smoothingTimeConstant = 0.65;
            src.connect(analyser);
            return { analyser, data: new Uint8Array(analyser.frequencyBinCount) };
          } catch {
            return null;
          }
        };

        const localA = makeAnalyser(local);
        const remoteA = makeAnalyser(remote);
        if (!localA && !remoteA) return;

        let lastSample = 0;
        const tick = (ts: number) => {
          if (ts - lastSample >= 80) {
            lastSample = ts;
            const compute = (entry: typeof localA) => {
              if (!entry) return 0;
              entry.analyser.getByteFrequencyData(entry.data);
              let sum = 0;
              for (let i = 0; i < 24; i++) sum += entry.data[i];
              return Math.min(1, sum / (24 * 115));
            };
            if (!audioMutedRef.current) setLocalSpeakingLevel(compute(localA));
            else setLocalSpeakingLevel(0);
            setRemoteSpeakingLevel(compute(remoteA));
          }
          levelRafRef.current = requestAnimationFrame(tick);
        };
        levelRafRef.current = requestAnimationFrame(tick);
      } catch {
        // Non-fatal audio visualiser error
      }
    },
    [stopLevelMonitors]
  );

  const cleanupMediaAndPeer = useCallback(() => {
    callAudio.stopAll();
    stopLevelMonitors();

    if (ringTimerRef.current !== null) {
      window.clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    if (durationTimerRef.current !== null) {
      window.clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    if (statsTimerRef.current !== null) {
      window.clearInterval(statsTimerRef.current);
      statsTimerRef.current = null;
    }

    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);

    keyPairRef.current = null;
    myPubKeyB64Ref.current = '';
    callSaltRef.current = '';
    cryptoSessionRef.current = null;
    useFrameE2eeRef.current = false;
    pendingIceRef.current = [];
    pendingEncryptedIceRef.current = [];
    lastIceRestartAtRef.current = 0;
    incomingInviteRef.current = null;
    prevBytesRef.current = { bytes: 0, ts: 0 };

    const toDelete = [...sentSigDocIdsRef.current];
    sentSigDocIdsRef.current = [];
    if (toDelete.length > 0) {
      window.setTimeout(() => {
        void deleteSignalDocs(toDelete);
      }, 2500);
    }
  }, [deleteSignalDocs, stopLevelMonitors]);

  const finishCall = useCallback(
    (
      reasonText: string,
      logStatus?: 'ended' | 'missed' | 'declined' | 'busy'
    ) => {
      const cid = callIdRef.current;
      const activePeer = peerRef.current;
      const wasCaller = isCallerRef.current;
      const type = callTypeRef.current;
      const dur = durationRef.current;
      const hadE2ee = Boolean(cryptoSessionRef.current);

      if (wasCaller && activePeer && cid && logStatus && !loggedCallIdsRef.current.has(cid)) {
        loggedCallIdsRef.current.add(cid);
        void sendCallLog(activePeer.id, {
          callType: type,
          status: logStatus,
          durationSec: logStatus === 'ended' ? dur : 0,
          e2ee: hadE2ee,
        });
      }

      const wasConnectedOrRinging =
        callStateRef.current !== 'idle' && callStateRef.current !== 'ended';
      cleanupMediaAndPeer();

      if (!wasConnectedOrRinging) return;

      callAudio.playEndedTone();
      setEndReason(reasonText);
      setCallState('ended');
      setSecuritySheetOpen(false);
      setMinimized(false);

      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => {
        setCallState('idle');
        setCallId(null);
        setPeer(null);
        setDurationSec(0);
        setEndReason(null);
        setAudioMuted(false);
        setVideoOff(false);
        setRemoteAudioMuted(false);
        setRemoteVideoOff(false);
        setE2eeActive(false);
        setFrameE2eeActive(false);
        setSafetyNumber('');
        setSasEmojis([]);
        setStats(INITIAL_STATS);
        resetTimerRef.current = null;
      }, 1500);
    },
    [cleanupMediaAndPeer, sendCallLog]
  );

  const startConnectedTimers = useCallback(() => {
    if (ringTimerRef.current !== null) {
      window.clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    if (durationTimerRef.current === null) {
      const startedAt = Date.now();
      setDurationSec(0);
      durationTimerRef.current = window.setInterval(() => {
        setDurationSec(Math.floor((Date.now() - startedAt) / 1000));
      }, 1000);
    }
    if (statsTimerRef.current === null) {
      statsTimerRef.current = window.setInterval(() => {
        const pc = pcRef.current;
        if (!pc) return;
        void readCallQualityStats(pc, prevBytesRef.current).then(({ stats: s, nextBytes }) => {
          prevBytesRef.current = nextBytes;
          setStats(s);
        });
      }, 2000);
    }
  }, []);

  const acquireLocalMedia = useCallback(async (type: CallType, facing: 'user' | 'environment') => {
    return acquireCallMediaWithFallback(type === 'video', facing);
  }, []);

  const createPeerConnection = useCallback(
    (targetPeerId: string, activeCallId: string, session: CallCryptoSession, enableFrameE2ee: boolean) => {
      const config: RTCConfiguration & { encodedInsertableStreams?: boolean } = {
        iceServers: getCallIceServers(),
        iceCandidatePoolSize: 10,
        bundlePolicy: 'max-bundle',
        rtcpMuxPolicy: 'require',
      };
      if (enableFrameE2ee) {
        config.encodedInsertableStreams = true;
      }

      const pc = new RTCPeerConnection(config);
      pcRef.current = pc;
      useFrameE2eeRef.current = enableFrameE2ee;
      setFrameE2eeActive(enableFrameE2ee);

      const remote = new MediaStream();
      remoteStreamRef.current = remote;
      setRemoteStream(remote);

      pc.ontrack = (event) => {
        if (enableFrameE2ee && !decryptedReceiversRef.current.has(event.receiver)) {
          decryptedReceiversRef.current.add(event.receiver);
          attachReceiverFrameDecryptor(
            event.receiver,
            session.mediaKey,
            event.track.kind === 'video' ? 'video' : 'audio'
          );
        }
        event.streams[0]?.getTracks().forEach((track) => {
          if (!remote.getTracks().some((existing) => existing.id === track.id)) {
            remote.addTrack(track);
          }
        });
        if (!event.streams[0] && !remote.getTracks().some((existing) => existing.id === event.track.id)) {
          remote.addTrack(event.track);
        }
        setRemoteStream(new MediaStream(remote.getTracks()));
        startLevelMonitors(localStreamRef.current, remote);
      };

      pc.onicecandidate = (event) => {
        if (!event.candidate || callIdRef.current !== activeCallId) return;
        void encryptSignalPayload(session.signalingKey, event.candidate.toJSON()).then((enc) => {
          void sendEnvelope(targetPeerId, {
            v: 1,
            callId: activeCallId,
            kind: 'ice',
            ts: Date.now(),
            enc,
          });
        });
      };

      const triggerIceRestart = () => {
        const now = Date.now();
        if (now - lastIceRestartAtRef.current < 4000) return;
        lastIceRestartAtRef.current = now;
        if (isCallerRef.current) {
          void (async () => {
            try {
              const offer = await pc.createOffer({ iceRestart: true });
              const tunedSdp = tuneSdpForHdMedia(offer.sdp || '', callTypeRef.current === 'video');
              await pc.setLocalDescription({ type: 'offer', sdp: tunedSdp });
              const enc = await encryptSignalPayload(session.signalingKey, {
                type: 'offer',
                sdp: tunedSdp,
              });
              await sendEnvelope(targetPeerId, {
                v: 1,
                callId: activeCallId,
                kind: 'offer',
                ts: Date.now(),
                enc,
              });
            } catch {
              // Fall back to graceful timeout check
            }
          })();
        } else {
          void sendEnvelope(targetPeerId, {
            v: 1,
            callId: activeCallId,
            kind: 'ice_restart',
            ts: Date.now(),
          });
        }
      };

      const markConnectedIfNeeded = () => {
        if (callIdRef.current !== activeCallId) return;
        if (callStateRef.current !== 'connected') {
          setCallState('connected');
          callAudio.playConnectedChime();
          startConnectedTimers();
          void applyHdSenderParameters(pc, callTypeRef.current === 'video');
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (callIdRef.current !== activeCallId) return;
        const ist = pc.iceConnectionState;
        if (ist === 'connected' || ist === 'completed') {
          markConnectedIfNeeded();
        } else if (ist === 'failed') {
          triggerIceRestart();
        }
      };

      pc.onconnectionstatechange = () => {
        if (callIdRef.current !== activeCallId) return;
        const st = pc.connectionState;
        if (st === 'connected') {
          markConnectedIfNeeded();
        } else if (st === 'failed') {
          triggerIceRestart();
          window.setTimeout(() => {
            if (pcRef.current === pc && pc.connectionState === 'failed') {
              finishCall('Connection lost', 'ended');
            }
          }, 10000);
        } else if (st === 'disconnected') {
          triggerIceRestart();
          window.setTimeout(() => {
            if (pcRef.current === pc && pc.connectionState === 'disconnected') {
              finishCall('Connection lost', 'ended');
            }
          }, 12000);
        }
      };

      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => {
          const sender = pc.addTrack(track, stream);
          if (enableFrameE2ee && !encryptedSendersRef.current.has(sender)) {
            encryptedSendersRef.current.add(sender);
            attachSenderFrameEncryptor(
              sender,
              session.mediaKey,
              track.kind === 'video' ? 'video' : 'audio'
            );
          }
        });
        preferHdVideoCodecs(pc);
        void applyHdSenderParameters(pc, callTypeRef.current === 'video');
      }

      return pc;
    },
    [finishCall, sendEnvelope, startConnectedTimers, startLevelMonitors]
  );

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    const session = cryptoSessionRef.current;
    if (session && pendingEncryptedIceRef.current.length > 0) {
      const encQueued = [...pendingEncryptedIceRef.current];
      pendingEncryptedIceRef.current = [];
      for (const blob of encQueued) {
        try {
          const candidate = await decryptSignalPayload<RTCIceCandidateInit>(session.signalingKey, blob);
          pendingIceRef.current.push(candidate);
        } catch {
          // Ignore malformed/expired encrypted ICE candidate
        }
      }
    }
    const queued = [...pendingIceRef.current];
    pendingIceRef.current = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidates
      }
    }
  }, []);

  const sendMediaState = useCallback(
    async (patch: { audioMuted?: boolean; videoOff?: boolean; upgradedToVideo?: boolean }) => {
      const session = cryptoSessionRef.current;
      const activePeer = peerRef.current;
      const cid = callIdRef.current;
      if (!session || !activePeer || !cid) return;
      const enc = await encryptSignalPayload(session.signalingKey, patch);
      await sendEnvelope(activePeer.id, {
        v: 1,
        callId: cid,
        kind: 'media_state',
        ts: Date.now(),
        enc,
      });
    },
    [sendEnvelope]
  );

  const startCall = useCallback(
    async (peerUser: User, type: CallType) => {
      if (callStateRef.current !== 'idle') {
        showToast('You are already on a call.');
        return;
      }
      if (!peerUser || peerUser.id === currentUser.id) return;

      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }

      const cid = generateCallId();
      setCallId(cid);
      setPeer(peerUser);
      setCallType(type);
      setIsCaller(true);
      setMinimized(false);
      setAudioMuted(false);
      setVideoOff(type !== 'video');
      setRemoteAudioMuted(false);
      setRemoteVideoOff(type !== 'video');
      setEndReason(null);
      setStats(INITIAL_STATS);
      setE2eeActive(false);
      setFrameE2eeActive(false);
      setSafetyNumber('');
      setSasEmojis([]);
      setCallState('outgoing');

      try {
        // Run camera/mic acquisition and ECDH key generation in parallel for instant invite dispatch
        const [stream, kp] = await Promise.all([
          acquireLocalMedia(type, 'user'),
          generateCallKeyPair(),
        ]);
        localStreamRef.current = stream;
        setLocalStream(stream);
        setFacingMode('user');
        startLevelMonitors(stream, null);

        const saltB64 = randomSaltBase64Url(16);
        keyPairRef.current = kp.keyPair;
        myPubKeyB64Ref.current = kp.publicKeyB64;
        callSaltRef.current = saltB64;

        callAudio.startRingback();

        await sendEnvelope(peerUser.id, {
          v: 1,
          callId: cid,
          kind: 'invite',
          callType: type,
          pubKey: kp.publicKeyB64,
          salt: saltB64,
          e2eeFrames: supportsEncodedFrameE2ee(),
          ts: Date.now(),
        });

        ringTimerRef.current = window.setTimeout(() => {
          if (callIdRef.current === cid && callStateRef.current === 'outgoing') {
            void sendEnvelope(peerUser.id, {
              v: 1,
              callId: cid,
              kind: 'decline',
              reason: 'timeout',
              ts: Date.now(),
            });
            finishCall('No answer', 'missed');
          }
        }, RING_TIMEOUT_MS);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Could not access microphone or camera.';
        showToast(msg);
        finishCall('Permission required', undefined);
      }
    },
    [acquireLocalMedia, currentUser.id, finishCall, sendEnvelope, showToast, startLevelMonitors]
  );

  const acceptCall = useCallback(async () => {
    const invite = incomingInviteRef.current;
    const caller = peerRef.current;
    if (!invite || !caller || !invite.pubKey || !invite.salt) return;

    const cid = invite.callId;
    const type: CallType = invite.callType === 'video' ? 'video' : 'audio';
    callAudio.stopAll();
    if (ringTimerRef.current !== null) {
      window.clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }

    setCallState('connecting');
    setVideoOff(type !== 'video');
    setRemoteVideoOff(type !== 'video');

    try {
      // Reuse pre-warmed keypair from ring phase; run camera/mic & keygen in parallel
      const preKeyPromise =
        keyPairRef.current && myPubKeyB64Ref.current
          ? Promise.resolve({ keyPair: keyPairRef.current, publicKeyB64: myPubKeyB64Ref.current })
          : generateCallKeyPair();

      const myFrames = supportsEncodedFrameE2ee();
      const useFrames = Boolean(invite.e2eeFrames && myFrames);

      const kp = await preKeyPromise;
      keyPairRef.current = kp.keyPair;
      myPubKeyB64Ref.current = kp.publicKeyB64;
      callSaltRef.current = invite.salt;

      // Immediately derive crypto session & notify caller in parallel with media warmup!
      const [session, stream] = await Promise.all([
        deriveCallCryptoSession({
          myPrivateKey: kp.keyPair.privateKey,
          myPublicKeyB64: kp.publicKeyB64,
          peerPublicKeyB64: invite.pubKey,
          saltB64: invite.salt,
        }),
        acquireLocalMedia(type, 'user'),
      ]);

      localStreamRef.current = stream;
      setLocalStream(stream);
      setFacingMode('user');
      startLevelMonitors(stream, null);

      cryptoSessionRef.current = session;
      setE2eeActive(true);
      setSafetyNumber(session.safetyNumber);
      setSasEmojis(session.sasEmojis);

      createPeerConnection(caller.id, cid, session, useFrames);

      await sendEnvelope(caller.id, {
        v: 1,
        callId: cid,
        kind: 'accept',
        pubKey: kp.publicKeyB64,
        e2eeFrames: myFrames,
        ts: Date.now(),
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not access microphone or camera.';
      showToast(msg);
      await sendEnvelope(caller.id, {
        v: 1,
        callId: cid,
        kind: 'decline',
        reason: 'error',
        ts: Date.now(),
      });
      finishCall('Permission required', undefined);
    }
  }, [acquireLocalMedia, createPeerConnection, finishCall, sendEnvelope, showToast, startLevelMonitors]);

  const declineCall = useCallback(async () => {
    const cid = callIdRef.current;
    const caller = peerRef.current;
    if (cid && caller) {
      void sendEnvelope(caller.id, {
        v: 1,
        callId: cid,
        kind: 'decline',
        reason: 'declined',
        ts: Date.now(),
      });
    }
    finishCall('Call declined', undefined);
  }, [finishCall, sendEnvelope]);

  const endCall = useCallback(async () => {
    const cid = callIdRef.current;
    const activePeer = peerRef.current;
    const st = callStateRef.current;
    const dur = durationRef.current;

    if (cid && activePeer) {
      if (st === 'outgoing') {
        void sendEnvelope(activePeer.id, {
          v: 1,
          callId: cid,
          kind: 'decline',
          reason: 'timeout',
          ts: Date.now(),
        });
        finishCall('Cancelled', 'missed');
        return;
      }
      if (st === 'incoming') {
        void declineCall();
        return;
      }
      void sendEnvelope(activePeer.id, {
        v: 1,
        callId: cid,
        kind: 'hangup',
        durationSec: dur,
        ts: Date.now(),
      });
    }
    finishCall('Call ended', dur > 0 || st === 'connected' ? 'ended' : 'missed');
  }, [declineCall, finishCall, sendEnvelope]);

  const toggleMute = useCallback(() => {
    const next = !audioMutedRef.current;
    setAudioMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    if (next) setLocalSpeakingLevel(0);
    void sendMediaState({ audioMuted: next });
  }, [sendMediaState]);

  const upgradeToVideo = useCallback(async () => {
    const pc = pcRef.current;
    const session = cryptoSessionRef.current;
    const activePeer = peerRef.current;
    const cid = callIdRef.current;
    if (!localStreamRef.current || !activePeer || !cid) return;

    try {
      const newTrack = await acquireCameraTrackWithFallback(facingModeRef.current);

      localStreamRef.current.addTrack(newTrack);
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      setCallType('video');
      setVideoOff(false);

      if (pc && session) {
        const sender = pc.addTrack(newTrack, localStreamRef.current);
        if (useFrameE2eeRef.current && !encryptedSendersRef.current.has(sender)) {
          encryptedSendersRef.current.add(sender);
          attachSenderFrameEncryptor(sender, session.mediaKey, 'video');
        }
        preferHdVideoCodecs(pc);
        await applyHdSenderParameters(pc, true);
        const offer = await pc.createOffer();
        const tunedSdp = tuneSdpForHdMedia(offer.sdp || '', true);
        await pc.setLocalDescription({ type: 'offer', sdp: tunedSdp });
        const enc = await encryptSignalPayload(session.signalingKey, {
          type: 'offer',
          sdp: tunedSdp,
          upgradedToVideo: true,
        });
        await sendEnvelope(activePeer.id, {
          v: 1,
          callId: cid,
          kind: 'offer',
          ts: Date.now(),
          enc,
        });
      }
      void sendMediaState({ videoOff: false, upgradedToVideo: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Camera permission is needed to switch to video.');
    }
  }, [sendEnvelope, sendMediaState, showToast]);

  const toggleVideo = useCallback(async () => {
    if (callTypeRef.current === 'audio') {
      await upgradeToVideo();
      return;
    }
    const next = !videoOffRef.current;
    setVideoOff(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    void sendMediaState({ videoOff: next });
  }, [sendMediaState, upgradeToVideo]);

  const flipCamera = useCallback(async () => {
    if (callTypeRef.current !== 'video') return;
    const nextFacing = facingModeRef.current === 'user' ? 'environment' : 'user';
    try {
      const newTrack = await acquireCameraTrackWithFallback(nextFacing);
      newTrack.enabled = !videoOffRef.current;

      const pc = pcRef.current;
      const oldStream = localStreamRef.current;
      const oldTrack = oldStream?.getVideoTracks()[0];

      if (pc) {
        const videoSender =
          pc.getSenders().find((s) => s.track?.kind === 'video') ||
          pc.getTransceivers().find((tr) => tr.receiver.track?.kind === 'video')?.sender;
        if (videoSender) {
          await videoSender.replaceTrack(newTrack);
          await applyHdSenderParameters(pc, true);
        }
      }
      if (oldStream && oldTrack) {
        oldStream.removeTrack(oldTrack);
        oldTrack.stop();
        oldStream.addTrack(newTrack);
        setLocalStream(new MediaStream(oldStream.getTracks()));
      }
      setFacingMode(nextFacing);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not switch camera on this device.');
    }
  }, [showToast]);

  const toggleSpeaker = useCallback(() => {
    setSpeakerOn((prev) => {
      const next = !prev;
      showToast(next ? 'Speakerphone on' : 'Earpiece / quiet mode');
      return next;
    });
  }, [showToast]);

  // Incoming E2EE signaling dispatcher (runs continuously across the entire app)
  useEffect(() => {
    const handleSignal = async (msg: {
      id: string;
      senderId: string;
      recipientId: string;
      text: string;
      createdAtMs: number;
    }) => {
      if (msg.senderId === currentUser.id) return;
      const env = assemblerRef.current.ingest(msg.text);
      if (!env || env.v !== 1 || !env.callId) return;

      // Ignore stale invitations from before reload
      if (env.kind === 'invite') {
        if (Date.now() - env.ts > STALE_INVITE_MS || handledInviteIdsRef.current.has(env.callId)) {
          return;
        }
        handledInviteIdsRef.current.add(env.callId);

        if (callStateRef.current !== 'idle') {
          void sendEnvelope(msg.senderId, {
            v: 1,
            callId: env.callId,
            kind: 'decline',
            reason: 'busy',
            ts: Date.now(),
          });
          return;
        }

        const callerUser = getUser(msg.senderId) ?? {
          id: msg.senderId,
          username: 'member',
          fullName: 'Feed Member',
          avatar: '',
          bio: '',
          verified: false,
          followersCount: 0,
          followingIds: [],
          followerIds: [],
        };

        incomingInviteRef.current = env;
        const type: CallType = env.callType === 'video' ? 'video' : 'audio';
        // Pre-warm ECDH keypair while ringing for instant connection on Accept
        void generateCallKeyPair()
          .then(({ keyPair, publicKeyB64 }) => {
            if (callIdRef.current === env.callId) {
              keyPairRef.current = keyPair;
              myPubKeyB64Ref.current = publicKeyB64;
            }
          })
          .catch(() => {});
        setCallId(env.callId);
        setPeer(callerUser);
        setCallType(type);
        setIsCaller(false);
        setMinimized(false);
        setAudioMuted(false);
        setVideoOff(type !== 'video');
        setRemoteAudioMuted(false);
        setRemoteVideoOff(type !== 'video');
        setEndReason(null);
        setStats(INITIAL_STATS);
        setCallState('incoming');
        callAudio.startIncomingRingtone();

        if (
          document.hidden &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(
              type === 'video' ? `Incoming video call` : `Incoming voice call`,
              {
                body: `${callerUser.fullName} (@${callerUser.username})`,
                icon: '/favicon-192.png',
              }
            );
          } catch {
            // ignore
          }
        }

        ringTimerRef.current = window.setTimeout(() => {
          if (callIdRef.current === env.callId && callStateRef.current === 'incoming') {
            finishCall('Missed call', undefined);
          }
        }, RING_TIMEOUT_MS);
        return;
      }

      // All subsequent signals must belong to the active call
      if (env.callId !== callIdRef.current) return;

      if (env.kind === 'accept' && isCallerRef.current && callStateRef.current === 'outgoing') {
        if (!env.pubKey || !keyPairRef.current) return;
        callAudio.stopAll();
        if (ringTimerRef.current !== null) {
          window.clearTimeout(ringTimerRef.current);
          ringTimerRef.current = null;
        }
        setCallState('connecting');
        try {
          const session = await deriveCallCryptoSession({
            myPrivateKey: keyPairRef.current.privateKey,
            myPublicKeyB64: myPubKeyB64Ref.current,
            peerPublicKeyB64: env.pubKey,
            saltB64: callSaltRef.current,
          });
          cryptoSessionRef.current = session;
          setE2eeActive(true);
          setSafetyNumber(session.safetyNumber);
          setSasEmojis(session.sasEmojis);

          const useFrames = Boolean(supportsEncodedFrameE2ee() && env.e2eeFrames);
          const pc = createPeerConnection(msg.senderId, env.callId, session, useFrames);
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: callTypeRef.current === 'video',
          });
          const tunedSdp = tuneSdpForHdMedia(offer.sdp || '', callTypeRef.current === 'video');
          await pc.setLocalDescription({ type: 'offer', sdp: tunedSdp });

          const enc = await encryptSignalPayload(session.signalingKey, {
            type: 'offer',
            sdp: tunedSdp,
          });
          await sendEnvelope(msg.senderId, {
            v: 1,
            callId: env.callId,
            kind: 'offer',
            ts: Date.now(),
            enc,
          });
        } catch {
          finishCall('Connection failed', 'ended');
        }
        return;
      }

      if (env.kind === 'offer' && env.enc) {
        const session = cryptoSessionRef.current;
        const pc = pcRef.current;
        if (!session || !pc) return;
        try {
          const desc = await decryptSignalPayload<{
            type: RTCSdpType;
            sdp: string;
            upgradedToVideo?: boolean;
          }>(session.signalingKey, env.enc);
          if (desc.upgradedToVideo) {
            setCallType('video');
            setRemoteVideoOff(false);
          }
          await pc.setRemoteDescription(new RTCSessionDescription({ type: desc.type, sdp: desc.sdp }));
          await flushPendingIce(pc);
          const answer = await pc.createAnswer();
          const tunedSdp = tuneSdpForHdMedia(answer.sdp || '', callTypeRef.current === 'video');
          await pc.setLocalDescription({ type: 'answer', sdp: tunedSdp });
          void applyHdSenderParameters(pc, callTypeRef.current === 'video');
          const enc = await encryptSignalPayload(session.signalingKey, {
            type: 'answer',
            sdp: tunedSdp,
          });
          await sendEnvelope(msg.senderId, {
            v: 1,
            callId: env.callId,
            kind: 'answer',
            ts: Date.now(),
            enc,
          });
        } catch {
          finishCall('Encryption handshake failed', 'ended');
        }
        return;
      }

      if (env.kind === 'answer' && env.enc) {
        const session = cryptoSessionRef.current;
        const pc = pcRef.current;
        if (!session || !pc) return;
        try {
          const desc = await decryptSignalPayload<RTCSessionDescriptionInit>(
            session.signalingKey,
            env.enc
          );
          await pc.setRemoteDescription(new RTCSessionDescription(desc));
          await flushPendingIce(pc);
          void applyHdSenderParameters(pc, callTypeRef.current === 'video');
        } catch {
          finishCall('Encryption handshake failed', 'ended');
        }
        return;
      }

      if (env.kind === 'ice_restart' && isCallerRef.current) {
        const session = cryptoSessionRef.current;
        const pc = pcRef.current;
        if (!session || !pc) return;
        const now = Date.now();
        if (now - lastIceRestartAtRef.current < 4000) return;
        lastIceRestartAtRef.current = now;
        try {
          const offer = await pc.createOffer({ iceRestart: true });
          const tunedSdp = tuneSdpForHdMedia(offer.sdp || '', callTypeRef.current === 'video');
          await pc.setLocalDescription({ type: 'offer', sdp: tunedSdp });
          const enc = await encryptSignalPayload(session.signalingKey, {
            type: 'offer',
            sdp: tunedSdp,
          });
          await sendEnvelope(msg.senderId, {
            v: 1,
            callId: env.callId,
            kind: 'offer',
            ts: Date.now(),
            enc,
          });
        } catch {
          // ignore transient restart failure
        }
        return;
      }

      if (env.kind === 'ice' && env.enc) {
        const session = cryptoSessionRef.current;
        const pc = pcRef.current;
        if (!session) {
          pendingEncryptedIceRef.current.push(env.enc);
          return;
        }
        try {
          const candidate = await decryptSignalPayload<RTCIceCandidateInit>(
            session.signalingKey,
            env.enc
          );
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } else {
            pendingIceRef.current.push(candidate);
          }
        } catch {
          // Ignore malformed/expired ICE candidate
        }
        return;
      }

      if (env.kind === 'media_state' && env.enc) {
        const session = cryptoSessionRef.current;
        if (!session) return;
        try {
          const patch = await decryptSignalPayload<{
            audioMuted?: boolean;
            videoOff?: boolean;
            upgradedToVideo?: boolean;
          }>(session.signalingKey, env.enc);
          if (typeof patch.audioMuted === 'boolean') setRemoteAudioMuted(patch.audioMuted);
          if (typeof patch.videoOff === 'boolean') setRemoteVideoOff(patch.videoOff);
          if (patch.upgradedToVideo) setCallType('video');
        } catch {
          // ignore
        }
        return;
      }

      if (env.kind === 'decline') {
        const reason = env.reason;
        if (reason === 'busy') finishCall('User is on another call', 'busy');
        else if (reason === 'timeout') finishCall(isCallerRef.current ? 'No answer' : 'Missed call', 'missed');
        else if (reason === 'error') finishCall('Call could not connect', 'ended');
        else finishCall('Call declined', 'declined');
        return;
      }

      if (env.kind === 'hangup') {
        finishCall('Call ended', durationRef.current > 0 ? 'ended' : 'missed');
      }
    };

    return registerSignalHandler((msg) => {
      void handleSignal(msg);
    });
  }, [
    createPeerConnection,
    currentUser.id,
    finishCall,
    flushPendingIce,
    getUser,
    registerSignalHandler,
    sendEnvelope,
  ]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      cleanupMediaAndPeer();
    };
  }, [cleanupMediaAndPeer]);

  return (
    <CallContext.Provider
      value={{
        callState,
        callType,
        peer,
        callId,
        isCaller,
        minimized,
        setMinimized,
        audioMuted,
        videoOff,
        remoteAudioMuted,
        remoteVideoOff,
        facingMode,
        speakerOn,
        durationSec,
        endReason,
        e2eeActive,
        frameE2eeActive,
        safetyNumber,
        sasEmojis,
        securitySheetOpen,
        setSecuritySheetOpen,
        localStream,
        remoteStream,
        stats,
        remoteSpeakingLevel,
        localSpeakingLevel,
        startCall,
        acceptCall,
        declineCall,
        endCall,
        toggleMute,
        toggleVideo,
        flipCamera,
        toggleSpeaker,
        upgradeToVideo,
      }}
    >
      {children}
    </CallContext.Provider>
  );
};

export function useCall(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall must be used within CallProvider');
  return ctx;
}
