import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getCallIceServers } from '../services/callMediaConfig';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  createSpace,
  deleteSpaceSignal,
  getHiddenSpaceIds,
  getSpaceRecordings,
  hideSpaceLocally,
  joinSpace,
  leaveSpace,
  saveSpaceRecording,
  sendSpaceReaction,
  sendSpaceSignal,
  subscribeSpaceSignals,
  subscribeSpaceParticipants,
  subscribeSpaces,
  toggleSpaceReminder,
  updateParticipant,
  updateSpaceFields,
  type SpaceParticipant,
  type SpaceRecording,
  type SpaceRoom,
} from '../services/spacesService';
import {
  ArrowLeftIcon,
  BanIcon,
  BellIcon,
  CalendarIcon,
  CloseIcon,
  FlagIcon,
  HandRaiseIcon,
  LinkChainIcon,
  MicIcon,
  MoreDotsIcon,
  RecordDotIcon,
  SearchIcon,
  SpacesIcon,
  SpacesPlusIcon,
  VerifiedBadge,
} from './Icons';

const SPACE_TOPICS = ['Tech', 'Music', 'Design', 'Gaming', 'Movies', 'News', 'Q&A', 'Late Night'];
const SPACE_REACTIONS = ['❤️', '👏', '😂', '🔥', '💯', '🙌'];

function formatRecTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

export const SpacesPage: React.FC<{ initialSpaceId?: string; initialCreate?: boolean }> = ({
  initialSpaceId,
  initialCreate = false,
}) => {
  const { currentUser, getUser, showToast } = useInstagram();
  const { navigate } = useRouter();

  const [spaces, setSpaces] = useState<SpaceRoom[]>([]);
  const [syncMode, setSyncMode] = useState<'cloud' | 'local'>('cloud');
  const [hiddenIds, setHiddenIds] = useState<string[]>(() => getHiddenSpaceIds());
  const [query, setQuery] = useState('');
  const [recordings, setRecordings] = useState<SpaceRecording[]>(() => getSpaceRecordings());

  // Create Space Sheet
  const [createOpen, setCreateOpen] = useState(initialCreate);
  const [newTitle, setNewTitle] = useState('');
  const [newTopic, setNewTopic] = useState('Tech');
  const [newDesc, setNewDesc] = useState('');
  const [scheduleMode, setScheduleMode] = useState<'now' | 'later'>('now');
  const [scheduleDate, setScheduleDate] = useState('');
  const [allowRecording, setAllowRecording] = useState(false);
  const [allowAnonymous, setAllowAnonymous] = useState(true);
  const [creating, setCreating] = useState(false);

  // Join Preview Sheet (Screenshot 9 & 10)
  const [previewSpaceId, setPreviewSpaceId] = useState<string | null>(initialSpaceId ?? null);
  const [previewParts, setPreviewParts] = useState<SpaceParticipant[]>([]);
  const [listenAnon, setListenAnon] = useState(false);
  const [previewMenuOpen, setPreviewMenuOpen] = useState(false);

  // Active Live Audio Room
  const [activeSpaceId, setActiveSpaceId] = useState<string | null>(null);
  const [roomParts, setRoomParts] = useState<SpaceParticipant[]>([]);
  const [micMuted, setMicMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [handRaised, setHandRaised] = useState(false);
  const [floatingReacts, setFloatingReacts] = useState<Array<{ id: string; emoji: string; left: number }>>([]);
  const [joinedAnon, setJoinedAnon] = useState(false);
  const [spaceMediaReady, setSpaceMediaReady] = useState(false);

  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStartRef = useRef<number>(0);
  const recTimerRef = useRef<number | null>(null);
  const lastSeenReactRef = useRef<string>('');
  const spacePeerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingSpaceIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const spaceAudioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const seenSpaceSignalIdsRef = useRef<Set<string>>(new Set());
  const activeSpaceIdRef = useRef<string | null>(activeSpaceId);
  const canSpeakRef = useRef(false);

  useEffect(() => {
    return subscribeSpaces((list, mode) => {
      setSpaces(list);
      setSyncMode(mode);
    });
  }, []);

  useEffect(() => {
    if (!previewSpaceId) return;
    return subscribeSpaceParticipants(previewSpaceId, setPreviewParts);
  }, [previewSpaceId]);

  useEffect(() => {
    if (!activeSpaceId) return;
    return subscribeSpaceParticipants(activeSpaceId, setRoomParts);
  }, [activeSpaceId]);

  const previewSpace = useMemo(
    () => (previewSpaceId ? spaces.find((s) => s.id === previewSpaceId) : undefined),
    [spaces, previewSpaceId]
  );
  const activeSpace = useMemo(
    () => (activeSpaceId ? spaces.find((s) => s.id === activeSpaceId) : undefined),
    [spaces, activeSpaceId]
  );

  // Trigger floating emoji reaction whenever space.lastReaction updates
  useEffect(() => {
    const r = activeSpace?.lastReaction;
    if (!r || r.id === lastSeenReactRef.current) return;
    lastSeenReactRef.current = r.id;
    const item = { id: r.id, emoji: r.emoji, left: 20 + Math.random() * 60 };
    setFloatingReacts((prev) => [...prev.slice(-8), item]);
    window.setTimeout(() => {
      setFloatingReacts((prev) => prev.filter((x) => x.id !== r.id));
    }, 1800);
  }, [activeSpace?.lastReaction]);

  const stopMicAndRecorder = (spaceToSave?: SpaceRoom) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (recTimerRef.current) window.clearInterval(recTimerRef.current);
    recTimerRef.current = null;

    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      const targetSpace = spaceToSave || activeSpace;
      const mimeType = recorderRef.current.mimeType || 'audio/webm';
      const durationSec = Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000));
      recorderRef.current.onstop = () => {
        if (recChunksRef.current.length > 0 && targetSpace) {
          const blob = new Blob(recChunksRef.current, { type: mimeType });
          const blobUrl = URL.createObjectURL(blob);
          saveSpaceRecording({
            id: `rec_${Date.now()}`,
            spaceId: targetSpace.id,
            title: targetSpace.title,
            hostName: targetSpace.hostName,
            durationSec,
            mimeType,
            blobUrl,
            createdAtMs: Date.now(),
          });
          setRecordings(getSpaceRecordings());
          showToast('Recording saved in Recorded Spaces');
        }
        recChunksRef.current = [];
      };
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    setIsRecording(false);
    setRecSec(0);
    setIsSpeaking(false);
    setSpaceMediaReady(false);

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopMicAndRecorder();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startMicMonitor = async (): Promise<MediaStream | null> => {
    if (!navigator.mediaDevices?.getUserMedia) return null;
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            sampleRate: { ideal: 48000 },
            sampleSize: { ideal: 16 },
            channelCount: { ideal: 1 },
          },
          video: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }
      stream.getAudioTracks().forEach((t) => {
        try {
          t.contentHint = 'speech';
        } catch {
          // ignore
        }
      });
      micStreamRef.current = stream;
      setSpaceMediaReady(true);
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        const ctx = new AudioCtor();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);
        const loop = () => {
          analyser.getByteFrequencyData(buf);
          const avg = buf.reduce((a, b) => a + b, 0) / buf.length;
          const activeTrack = stream.getAudioTracks()[0];
          setIsSpeaking(Boolean(activeTrack?.enabled) && avg > 18);
          rafRef.current = requestAnimationFrame(loop);
        };
        loop();
      }
      return stream;
    } catch {
      showToast('Mic permission blocked — joined muted');
      return null;
    }
  };

  const startRecording = (stream: MediaStream, spaceId: string) => {
    if (typeof MediaRecorder === 'undefined') {
      showToast('Recording is not supported in this browser.');
      return;
    }
    try {
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 128_000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 128_000 });
      recChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      recorder.start(1000);
      recorderRef.current = recorder;
      recStartRef.current = Date.now();
      setIsRecording(true);
      setRecSec(0);
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      recTimerRef.current = window.setInterval(() => {
        setRecSec(Math.round((Date.now() - recStartRef.current) / 1000));
      }, 1000);
      void updateSpaceFields(spaceId, { isRecording: true });
    } catch {
      showToast('Could not start audio recorder.');
    }
  };

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || creating) return;
    setCreating(true);
    try {
      const scheduledMs =
        scheduleMode === 'later' && scheduleDate ? new Date(scheduleDate).getTime() : Date.now() + 3600 * 1000;
      const room = await createSpace({
        title: newTitle.trim(),
        topic: newTopic,
        description: newDesc.trim(),
        host: {
          id: currentUser.id,
          username: currentUser.username,
          fullName: currentUser.fullName,
          avatar: currentUser.avatar,
          verified: currentUser.verified,
        },
        status: scheduleMode === 'now' ? 'live' : 'scheduled',
        allowRecording,
        allowAnonymous,
        scheduledForMs: scheduleMode === 'later' ? scheduledMs : undefined,
      });
      setCreateOpen(false);
      setNewTitle('');
      setNewDesc('');

      if (scheduleMode === 'now') {
        setActiveSpaceId(room.id);
        setJoinedAnon(false);
        setMicMuted(false);
        const stream = await startMicMonitor();
        if (stream && allowRecording) {
          startRecording(stream, room.id);
        }
        showToast('Your Space is live');
      } else {
        showToast('Space scheduled in your calendar');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleStartListening = async (space: SpaceRoom) => {
    setPreviewSpaceId(null);
    setPreviewMenuOpen(false);
    const asAnon = space.allowAnonymous && listenAnon;
    setJoinedAnon(asAnon);
    setMicMuted(true);
    setHandRaised(false);
    setActiveSpaceId(space.id);
    await joinSpace(
      space.id,
      {
        id: currentUser.id,
        username: currentUser.username,
        fullName: currentUser.fullName,
        avatar: currentUser.avatar,
        verified: currentUser.verified,
      },
      { role: space.hostId === currentUser.id ? 'host' : 'listener', anonymous: asAnon }
    );
    if (space.hostId === currentUser.id) {
      setMicMuted(false);
      await startMicMonitor();
    }
  };

  const handleToggleMic = async () => {
    if (!activeSpace) return;
    if (!micStreamRef.current) {
      const stream = await startMicMonitor();
      if (!stream) return;
      setMicMuted(false);
      await updateParticipant(activeSpace.id, currentUser.id, { muted: false });
      return;
    }
    const nextMuted = !micMuted;
    micStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
    await updateParticipant(activeSpace.id, currentUser.id, { muted: nextMuted });
  };

  const handleToggleRecording = async () => {
    if (!activeSpace) return;
    if (isRecording) {
      stopMicAndRecorder(activeSpace);
      await updateSpaceFields(activeSpace.id, { isRecording: false });
      if (activeSpace.hostId === currentUser.id && !micMuted) {
        await startMicMonitor();
      }
    } else {
      const stream = micStreamRef.current || (await startMicMonitor());
      if (stream) startRecording(stream, activeSpace.id);
    }
  };

  const handleLeaveOrEnd = async () => {
    if (!activeSpace) return;
    const isHost = activeSpace.hostId === currentUser.id;
    stopMicAndRecorder(activeSpace);
    if (isHost) {
      await updateSpaceFields(activeSpace.id, { status: 'ended', isRecording: false });
      showToast('Space ended');
    } else {
      await leaveSpace(activeSpace.id, currentUser.id);
    }
    setActiveSpaceId(null);
    setHandRaised(false);
  };

  const handleHideSpace = (spaceId: string) => {
    hideSpaceLocally(spaceId);
    setHiddenIds(getHiddenSpaceIds());
    setPreviewSpaceId(null);
    setPreviewMenuOpen(false);
    showToast('We will show fewer Spaces like this');
  };

  const handleReportSpace = (space: SpaceRoom) => {
    hideSpaceLocally(space.id);
    setHiddenIds(getHiddenSpaceIds());
    setPreviewSpaceId(null);
    setPreviewMenuOpen(false);
    showToast(`Reported "${space.title}"`);
  };

  const visibleSpaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return spaces.filter((s) => {
      if (hiddenIds.includes(s.id)) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.topic.toLowerCase().includes(q) ||
        s.hostName.toLowerCase().includes(q) ||
        s.hostUsername.toLowerCase().includes(q)
      );
    });
  }, [spaces, hiddenIds, query]);

  const liveSpaces = visibleSpaces.filter((s) => s.status === 'live');
  const scheduledSpaces = visibleSpaces.filter((s) => s.status === 'scheduled');

  const amHost = activeSpace?.hostId === currentUser.id;
  const myPart = roomParts.find((p) => p.userId === currentUser.id);
  const canSpeak = Boolean(amHost || myPart?.role === 'speaker');

  useEffect(() => { activeSpaceIdRef.current = activeSpaceId; }, [activeSpaceId]);
  useEffect(() => { canSpeakRef.current = canSpeak; }, [canSpeak]);
  useEffect(() => {
    const track = micStreamRef.current?.getAudioTracks()[0];
    if (track) track.enabled = canSpeak && !micMuted;
  }, [activeSpaceId, canSpeak, micMuted]);

  const closeSpacePeer = (peerId: string) => {
    const pc = spacePeerConnectionsRef.current.get(peerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.close();
      spacePeerConnectionsRef.current.delete(peerId);
    }
    pendingSpaceIceRef.current.delete(peerId);
    const audio = spaceAudioElementsRef.current.get(peerId);
    if (audio) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
      spaceAudioElementsRef.current.delete(peerId);
    }
  };

  const ensureSpacePeer = (peerId: string): RTCPeerConnection => {
    const existing = spacePeerConnectionsRef.current.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({
      iceServers: getCallIceServers(),
      iceCandidatePoolSize: 6,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
    });
    spacePeerConnectionsRef.current.set(peerId, pc);

    pc.onicecandidate = (event) => {
      const roomId = activeSpaceIdRef.current;
      if (!event.candidate || !roomId) return;
      void sendSpaceSignal(roomId, currentUser.id, peerId, {
        kind: 'ice',
        candidate: event.candidate.toJSON(),
      }).catch(() => {});
    };

    pc.ontrack = (event) => {
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      let audio = spaceAudioElementsRef.current.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('aria-hidden', 'true');
        audio.style.display = 'none';
        document.body.appendChild(audio);
        spaceAudioElementsRef.current.set(peerId, audio);
      }
      if (audio.srcObject !== stream) audio.srcObject = stream;
      audio.muted = false;
      audio.volume = 1;
      void audio.play().catch(() => {
        // Browsers may defer remote playback until the next user gesture.
      });
    };

    return pc;
  };

  const attachSpaceMicTrack = async (pc: RTCPeerConnection): Promise<boolean> => {
    const stream = micStreamRef.current;
    const track = stream?.getAudioTracks()[0];
    if (!stream || !track || !canSpeakRef.current) return false;

    const audioTransceiver = pc.getTransceivers().find((t) => t.receiver.track.kind === 'audio');
    if (audioTransceiver) {
      const hadTrack = Boolean(audioTransceiver.sender.track);
      if (audioTransceiver.sender.track?.id !== track.id) {
        await audioTransceiver.sender.replaceTrack(track);
      }
      if (audioTransceiver.direction === 'recvonly') audioTransceiver.direction = 'sendrecv';
      return !hadTrack;
    }

    if (pc.getSenders().some((sender) => sender.track?.kind === 'audio')) return false;
    pc.addTrack(track, stream);
    return true;
  };

  // A single subscriber (the lexicographically first speaker, or any speaker
  // when the other side is a listener) creates each peer offer. This avoids glare.
  useEffect(() => {
    if (!activeSpaceId) return;
    seenSpaceSignalIdsRef.current.clear();

    const unsubscribe = subscribeSpaceSignals(activeSpaceId, currentUser.id, (signal) => {
      if (seenSpaceSignalIdsRef.current.has(signal.id)) return;
      seenSpaceSignalIdsRef.current.add(signal.id);

      void (async () => {
        try {
          const pc = ensureSpacePeer(signal.senderId);
          if (signal.kind === 'offer' && signal.description) {
            if (pc.signalingState !== 'stable') return;
            await pc.setRemoteDescription(new RTCSessionDescription(signal.description));
            const queued = pendingSpaceIceRef.current.get(signal.senderId) ?? [];
            pendingSpaceIceRef.current.delete(signal.senderId);
            for (const candidate of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
            }
            await attachSpaceMicTrack(pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            const description = pc.localDescription
              ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp || '' }
              : answer;
            await sendSpaceSignal(activeSpaceId, currentUser.id, signal.senderId, {
              kind: 'answer',
              description,
            });
          } else if (signal.kind === 'answer' && signal.description) {
            if (pc.signalingState !== 'have-local-offer') return;
            await pc.setRemoteDescription(new RTCSessionDescription(signal.description));
            const queued = pendingSpaceIceRef.current.get(signal.senderId) ?? [];
            pendingSpaceIceRef.current.delete(signal.senderId);
            for (const candidate of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
            }
          } else if (signal.kind === 'ice' && signal.candidate) {
            if (pc.remoteDescription) {
              await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
            } else {
              const pending = pendingSpaceIceRef.current.get(signal.senderId) ?? [];
              pending.push(signal.candidate);
              pendingSpaceIceRef.current.set(signal.senderId, pending);
            }
          }
        } catch (error) {
          console.warn('Live Space audio negotiation failed:', error);
          showToast('Live Space audio connection failed. Please rejoin the room.');
        } finally {
          void deleteSpaceSignal(activeSpaceId, signal.id).catch(() => {});
        }
      })();
    });

    return () => {
      unsubscribe();
      spacePeerConnectionsRef.current.forEach((pc, peerId) => {
        pc.close();
        const audio = spaceAudioElementsRef.current.get(peerId);
        audio?.pause();
        if (audio) {
          audio.srcObject = null;
          audio.remove();
        }
      });
      spacePeerConnectionsRef.current.clear();
      spaceAudioElementsRef.current.clear();
      pendingSpaceIceRef.current.clear();
      seenSpaceSignalIdsRef.current.clear();
    };
  }, [activeSpaceId, currentUser.id]);

  useEffect(() => {
    if (!activeSpace || !activeSpaceId || !canSpeak || !spaceMediaReady || !micStreamRef.current) return;
    roomParts.forEach((participant) => {
      if (participant.userId === currentUser.id) return;
      const peerIsSpeaker = participant.role === 'host' || participant.role === 'speaker';
      const pc = ensureSpacePeer(participant.userId);
      void (async () => {
        try {
          const hasLocalDescription = Boolean(pc.localDescription);
          if (hasLocalDescription) {
            // Only renegotiate an existing peer when this user is newly able to publish.
            if (!canSpeak || pc.signalingState !== 'stable' || !pc.remoteDescription) return;
            const alreadyPublishing = pc.getSenders().some((sender) => sender.track?.kind === 'audio');
            if (alreadyPublishing) return;
            await attachSpaceMicTrack(pc);
          } else {
            // Initial speaker-to-speaker offers are initiated by the lower user ID.
            if (peerIsSpeaker && currentUser.id.localeCompare(participant.userId) > 0) return;
            if (pc.signalingState !== 'stable') return;
            await attachSpaceMicTrack(pc);
          }

          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          const description = pc.localDescription
            ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp || '' }
            : offer;
          await sendSpaceSignal(activeSpaceId, currentUser.id, participant.userId, {
            kind: 'offer',
            description,
          });
        } catch (error) {
          console.warn('Could not start Live Space audio peer:', error);
        }
      })();
    });
  }, [activeSpace, activeSpaceId, canSpeak, currentUser.id, roomParts, spaceMediaReady]);

  useEffect(() => {
    if (!activeSpaceId) return;
    const participantIds = new Set(roomParts.map((p) => p.userId));
    spacePeerConnectionsRef.current.forEach((_pc, peerId) => {
      if (!participantIds.has(peerId)) closeSpacePeer(peerId);
    });
  }, [activeSpaceId, roomParts]);

  /* ==================== ACTIVE LIVE SPACE ROOM ==================== */
  if (activeSpace) {
    const hostsAndSpeakers = roomParts.filter((p) => p.role === 'host' || p.role === 'speaker');
    const listeners = roomParts.filter((p) => p.role === 'listener');
    const shareUrl = `${window.location.origin}/spaces/${activeSpace.id}`;

    return (
      <div className="sp-shell is-room" data-no-swipe="true">
        <header className="sp-room-head">
          <button type="button" className="sp-ghost-btn" onClick={() => setActiveSpaceId(null)} aria-label="Minimize space">
            <ArrowLeftIcon size={20} />
          </button>
          <div className="sp-room-status">
            <span className="sp-live-pill">
              <i /> LIVE
            </span>
            {isRecording && (
              <span className="sp-rec-pill">
                <RecordDotIcon size={11} /> REC {formatRecTime(recSec)}
              </span>
            )}
          </div>
          <button type="button" className="sp-leave-btn" onClick={() => void handleLeaveOrEnd()}>
            {amHost ? 'End' : 'Leave'}
          </button>
        </header>

        <div className="sp-room-body">
          <h1 className="sp-room-title">{activeSpace.title}</h1>
          <div className="sp-room-meta">
            <span>{activeSpace.topic}</span>
            <span>·</span>
            <span>{Math.max(activeSpace.listenersCount, roomParts.length)} listening</span>
            {syncMode === 'local' && <span className="sp-sync-chip">Preview sync</span>}
          </div>

          <div className="sp-room-grid-label">Stage</div>
          <div className="sp-avatar-grid">
            {hostsAndSpeakers.map((p) => {
              const speakingNow = p.userId === currentUser.id ? isSpeaking && !micMuted : !p.muted;
              return (
                <div key={p.userId} className="sp-grid-cell">
                  <div className={`sp-cell-av ${speakingNow ? 'is-speaking' : ''}`}>
                    {p.avatar ? (
                      <img src={p.avatar} alt={p.fullName} />
                    ) : (
                      <span>{p.fullName.slice(0, 1).toUpperCase()}</span>
                    )}
                    <span className={`sp-mic-badge ${p.muted ? 'is-muted' : 'is-live'}`}>
                      <MicIcon muted={p.muted} size={11} />
                    </span>
                  </div>
                  <strong className="sp-cell-name">
                    <span>{p.fullName.split(' ')[0]}</span>
                    {(getUser(p.userId)?.verified ?? p.verified) && <VerifiedBadge size={12} />}
                  </strong>
                  <small className="sp-cell-role">{p.role === 'host' ? 'Host' : 'Speaker'}</small>
                  {amHost && p.userId !== currentUser.id && (
                    <button
                      type="button"
                      className="sp-host-mod-btn"
                      onClick={() => void updateParticipant(activeSpace.id, p.userId, { role: 'listener', muted: true })}
                    >
                      Move down
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="sp-room-grid-label">Listeners ({listeners.length})</div>
          <div className="sp-avatar-grid">
            {listeners.map((p) => (
              <div key={p.userId} className="sp-grid-cell">
                <div className="sp-cell-av">
                  {p.avatar ? (
                    <img src={p.avatar} alt={p.fullName} />
                  ) : (
                    <span>{p.anonymous ? '👤' : p.fullName.slice(0, 1).toUpperCase()}</span>
                  )}
                  {p.handRaised && <span className="sp-hand-badge">✋</span>}
                </div>
                <strong className="sp-cell-name">{p.anonymous ? 'Anonymous' : p.fullName.split(' ')[0]}</strong>
                <small className="sp-cell-role">{p.handRaised ? 'Requested' : 'Listener'}</small>
                {amHost && !p.anonymous && (
                  <button
                    type="button"
                    className="sp-host-mod-btn is-promote"
                    onClick={() =>
                      void updateParticipant(activeSpace.id, p.userId, {
                        role: 'speaker',
                        handRaised: false,
                        muted: false,
                      })
                    }
                  >
                    Invite to speak
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Floating Live Emoji Reactions */}
        <div className="sp-float-layer" aria-hidden="true">
          {floatingReacts.map((r) => (
            <span key={r.id} className="sp-float-emoji" style={{ left: `${r.left}%` }}>
              {r.emoji}
            </span>
          ))}
        </div>

        {/* Bottom Audio Controls Bar */}
        <footer className="sp-room-dock">
          {canSpeak ? (
            <button
              type="button"
              className={`sp-ctrl-btn ${micMuted ? 'is-muted' : 'is-mic-on'}`}
              onClick={() => void handleToggleMic()}
              aria-label={micMuted ? 'Unmute mic' : 'Mute mic'}
            >
              <MicIcon muted={micMuted} size={20} />
              <span>{micMuted ? 'Muted' : 'Mic on'}</span>
            </button>
          ) : !joinedAnon ? (
            <button
              type="button"
              className={`sp-ctrl-btn ${handRaised ? 'is-raised' : ''}`}
              onClick={async () => {
                const next = !handRaised;
                setHandRaised(next);
                await updateParticipant(activeSpace.id, currentUser.id, { handRaised: next });
                showToast(next ? 'Request to speak sent' : 'Hand lowered');
              }}
            >
              <HandRaiseIcon size={19} />
              <span>{handRaised ? 'Raised' : 'Request'}</span>
            </button>
          ) : (
            <span className="sp-anon-tag">Anonymous mode</span>
          )}

          {amHost && (
            <button
              type="button"
              className={`sp-ctrl-btn ${isRecording ? 'is-rec' : ''}`}
              onClick={() => void handleToggleRecording()}
              aria-label={isRecording ? 'Stop recording' : 'Record Space'}
            >
              <RecordDotIcon size={16} />
              <span>{isRecording ? 'Stop' : 'Rec'}</span>
            </button>
          )}

          {!joinedAnon && (
            <div className="sp-react-strip">
              {SPACE_REACTIONS.slice(0, 4).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void sendSpaceReaction(activeSpace.id, currentUser.id, emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            className="sp-icon-circle"
            aria-label="Share Space link"
            onClick={() => {
              navigator.clipboard?.writeText(shareUrl).catch(() => {});
              showToast('Space link copied');
            }}
          >
            <LinkChainIcon size={17} />
          </button>
        </footer>
      </div>
    );
  }

  /* ==================== DISCOVERY VIEW (Matches Screenshot 8) ==================== */
  return (
    <div className="sp-shell" data-no-swipe="true">
      <header className="sp-discover-head">
        <button
          type="button"
          className="sp-head-avatar"
          aria-label="Back to Feed"
          onClick={() => navigate('/')}
        >
          <img src={currentUser.avatar} alt={currentUser.username} draggable={false} />
        </button>
        <div className="sp-search-bar">
          <SearchIcon size={17} />
          <input
            type="search"
            placeholder="Search for a Space"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </header>

      <div className="sp-scroll">
        <section className="sp-section">
          <div className="sp-sec-head">
            <h1>Happening Now</h1>
            <p>Spaces going on right now</p>
          </div>

          {syncMode === 'local' && (
            <div className="sp-info-banner">
              Live Spaces ready locally. Deploy updated <code>firestore.rules</code> to sync Spaces across all users globally.
            </div>
          )}

          {liveSpaces.length === 0 ? (
            <div className="sp-empty-card">
              <div className="sp-empty-orb"><SpacesIcon size={28} /></div>
              <strong>No live Spaces right now</strong>
              <p>Start an audio Space to talk live, invite speakers, or record your session.</p>
              <button type="button" className="sp-start-inline" onClick={() => setCreateOpen(true)}>
                <SpacesPlusIcon size={18} />
                <span>Start a Space</span>
              </button>
            </div>
          ) : (
            <div className="sp-cards-list">
              {liveSpaces.map((sp) => (
                <article
                  key={sp.id}
                  className="sp-live-card"
                  style={{ background: sp.gradient }}
                  onClick={() => {
                    setListenAnon(false);
                    setPreviewMenuOpen(false);
                    setPreviewSpaceId(sp.id);
                  }}
                >
                  <div className="sp-card-top">
                    <span className="sp-card-live-tag">
                      <span className="sp-mini-eq" aria-hidden="true">
                        <i /><i /><i /><i />
                      </span>
                      LIVE
                    </span>
                    <button
                      type="button"
                      className="sp-card-dots"
                      aria-label="Space options"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewSpaceId(sp.id);
                        setPreviewMenuOpen(true);
                      }}
                    >
                      <MoreDotsIcon size={19} />
                    </button>
                  </div>

                  <h2 className="sp-card-title">{sp.title}</h2>
                  <div className="sp-card-listening">
                    {sp.isRecording && <span className="sp-card-rec">● REC</span>}
                    <span>{sp.listenersCount} listening</span>
                  </div>

                  <div className="sp-card-host-strip">
                    <div className="sp-host-row">
                      <img src={sp.hostAvatar || currentUser.avatar} alt={sp.hostName} />
                      <strong>{sp.hostName}</strong>
                      {(getUser(sp.hostId)?.verified ?? sp.hostVerified) && <VerifiedBadge size={12} />}
                      <span className="sp-host-badge">Host</span>
                    </div>
                    <p>{sp.description || `${sp.topic} · Open audio room`}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Scheduled Spaces Section */}
        <section className="sp-section">
          <div className="sp-sec-head">
            <h2>Get these in your calendar</h2>
            <p>People you follow will be tuning in</p>
          </div>
          {scheduledSpaces.length === 0 ? (
            <button type="button" className="sp-sched-cta" onClick={() => { setScheduleMode('later'); setCreateOpen(true); }}>
              <CalendarIcon size={18} />
              <span>Schedule a Space for later</span>
            </button>
          ) : (
            <div className="sp-sched-list">
              {scheduledSpaces.map((sp) => {
                const reminded = sp.reminderIds.includes(currentUser.id);
                return (
                  <div key={sp.id} className="sp-sched-card">
                    <div className="sp-sched-art" style={{ background: sp.gradient }}>
                      <img src={sp.hostAvatar || currentUser.avatar} alt={sp.hostName} />
                    </div>
                    <div className="sp-sched-copy">
                      <small>
                        {sp.scheduledForMs
                          ? new Date(sp.scheduledForMs).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Upcoming'}
                      </small>
                      <strong>{sp.title}</strong>
                      <span>{sp.hostName} · {sp.topic}</span>
                    </div>
                    {sp.hostId === currentUser.id ? (
                      <button
                        type="button"
                        className="sp-mini-start"
                        onClick={async () => {
                          await updateSpaceFields(sp.id, { status: 'live' });
                          setActiveSpaceId(sp.id);
                          setMicMuted(false);
                          await startMicMonitor();
                        }}
                      >
                        Start
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={`sp-bell-btn ${reminded ? 'is-on' : ''}`}
                        aria-label={reminded ? 'Remove reminder' : 'Set reminder'}
                        onClick={async () => {
                          const on = await toggleSpaceReminder(sp, currentUser.id);
                          showToast(on ? 'Reminder set' : 'Reminder removed');
                        }}
                      >
                        <BellIcon size={17} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recorded Spaces Section */}
        {recordings.length > 0 && (
          <section className="sp-section">
            <div className="sp-sec-head">
              <h2>Recorded Spaces</h2>
              <p>Replay or download your saved audio sessions</p>
            </div>
            <div className="sp-rec-list">
              {recordings.map((rec) => (
                <div key={rec.id} className="sp-rec-card">
                  <div className="sp-rec-top">
                    <strong>{rec.title}</strong>
                    <small>{rec.hostName} · {formatRecTime(rec.durationSec)}</small>
                  </div>
                  <audio controls src={rec.blobUrl} className="sp-rec-audio" />
                  <a href={rec.blobUrl} download={`${rec.title.replace(/[^a-z0-9]+/gi, '_')}.webm`} className="sp-rec-dl">
                    Download audio
                  </a>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Bright Purple Floating Action Button (Matches Screenshot 8) */}
      <button
        id="spaces-create-fab"
        type="button"
        className="sp-fab"
        aria-label="Start a Space"
        onClick={() => {
          setScheduleMode('now');
          setCreateOpen(true);
        }}
      >
        <SpacesPlusIcon size={25} />
      </button>

      {/* Join Preview Sheet (Matches Screenshots 9 & 10) */}
      {previewSpace &&
        createPortal(
          <div
            className="rb-sheet-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={previewSpace.title}
            onClick={() => {
              setPreviewSpaceId(null);
              setPreviewMenuOpen(false);
            }}
          >
            <div className="sp-preview-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="rb-sheet-handle" />
              <div className="sp-preview-head">
                <button
                  type="button"
                  className="sp-ghost-btn"
                  onClick={() => {
                    setPreviewSpaceId(null);
                    setPreviewMenuOpen(false);
                  }}
                >
                  <CloseIcon size={22} />
                </button>
                <div className="sp-menu-wrap">
                  <button
                    type="button"
                    className="sp-ghost-btn"
                    aria-label="Space options"
                    onClick={() => setPreviewMenuOpen((v) => !v)}
                  >
                    <MoreDotsIcon size={22} />
                  </button>
                  {previewMenuOpen && (
                    <div className="sp-popover-menu" role="menu">
                      <button type="button" onClick={() => handleHideSpace(previewSpace.id)}>
                        <BanIcon size={17} />
                        <span>Not interested in this Space</span>
                      </button>
                      <button type="button" className="is-danger" onClick={() => handleReportSpace(previewSpace)}>
                        <FlagIcon size={17} />
                        <span>Report this Space</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <h2 className="sp-preview-title">{previewSpace.title}</h2>

              <div className="sp-avatar-grid is-preview">
                {(previewParts.length > 0
                  ? previewParts
                  : [
                      {
                        userId: previewSpace.hostId,
                        username: previewSpace.hostUsername,
                        fullName: previewSpace.hostName,
                        avatar: previewSpace.hostAvatar,
                        verified: getUser(previewSpace.hostId)?.verified ?? previewSpace.hostVerified,
                        role: 'host' as const,
                        muted: true,
                        handRaised: false,
                        anonymous: false,
                        joinedAtMs: previewSpace.createdAtMs,
                      },
                    ]
                ).map((p) => (
                  <div key={p.userId} className="sp-grid-cell">
                    <div className="sp-cell-av">
                      {p.avatar ? (
                        <img src={p.avatar} alt={p.fullName} />
                      ) : (
                        <span>{p.anonymous ? '👤' : p.fullName.slice(0, 1).toUpperCase()}</span>
                      )}
                      {p.role === 'host' && (
                        <span className="sp-mic-badge is-muted">
                          <MicIcon muted={p.muted} size={11} />
                        </span>
                      )}
                    </div>
                    <strong className="sp-cell-name">
                      <span>{p.anonymous ? 'Anonymous' : p.fullName.split(' ')[0]}</span>
                      {(getUser(p.userId)?.verified ?? p.verified) && <VerifiedBadge size={11} />}
                    </strong>
                    <small className="sp-cell-role">
                      {p.role === 'host' ? 'Host' : p.role === 'speaker' ? 'Speaker' : 'Listener'}
                    </small>
                  </div>
                ))}
              </div>

              {previewSpace.allowAnonymous && (
                <div className="sp-anon-box">
                  <div className="sp-anon-row">
                    <strong>Listen anonymously</strong>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={listenAnon}
                      className={`sp-toggle ${listenAnon ? 'is-on' : ''}`}
                      onClick={() => setListenAnon((v) => !v)}
                    />
                  </div>
                  <p>
                    While listening in anonymous mode, you will not be visible, able to speak or send reactions.
                  </p>
                </div>
              )}

              <button
                type="button"
                className="sp-start-listening-btn"
                onClick={() => void handleStartListening(previewSpace)}
              >
                Start Listening
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Create / Start / Record a Space Sheet */}
      {createOpen &&
        createPortal(
          <div className="rb-sheet-backdrop" role="dialog" aria-modal="true" aria-label="Create your Space" onClick={() => setCreateOpen(false)}>
            <form className="sp-create-sheet" onClick={(e) => e.stopPropagation()} onSubmit={(e) => void handleCreateSpace(e)}>
              <div className="rb-sheet-handle" />
              <div className="sp-preview-head">
                <button type="button" className="sp-ghost-btn" onClick={() => setCreateOpen(false)}>
                  <CloseIcon size={22} />
                </button>
                <h3>Create your Space</h3>
                <span style={{ width: 32 }} />
              </div>

              <input
                type="text"
                className="sp-input"
                maxLength={120}
                placeholder="What do you want to talk about?"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
              />

              <input
                type="text"
                className="sp-input"
                maxLength={160}
                placeholder="Short description (optional)"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
              />

              <div className="sp-topics-row no-scrollbar">
                {SPACE_TOPICS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={newTopic === t ? 'is-active' : ''}
                    onClick={() => setNewTopic(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="sp-mode-seg">
                <button type="button" className={scheduleMode === 'now' ? 'is-active' : ''} onClick={() => setScheduleMode('now')}>
                  Start now
                </button>
                <button type="button" className={scheduleMode === 'later' ? 'is-active' : ''} onClick={() => setScheduleMode('later')}>
                  Schedule
                </button>
              </div>

              {scheduleMode === 'later' && (
                <input
                  type="datetime-local"
                  className="sp-input"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                />
              )}

              <div className="sp-switch-row">
                <span>Record your Space</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={allowRecording}
                  className={`sp-toggle ${allowRecording ? 'is-on' : ''}`}
                  onClick={() => setAllowRecording((v) => !v)}
                />
              </div>

              <div className="sp-switch-row">
                <span>Allow anonymous listening</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={allowAnonymous}
                  className={`sp-toggle ${allowAnonymous ? 'is-on' : ''}`}
                  onClick={() => setAllowAnonymous((v) => !v)}
                />
              </div>

              <button type="submit" className="sp-start-listening-btn" disabled={!newTitle.trim() || creating}>
                {creating
                  ? 'Starting…'
                  : scheduleMode === 'now'
                  ? 'Start now'
                  : 'Schedule Space'}
              </button>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};
