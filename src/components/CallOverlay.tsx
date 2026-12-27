import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useCall } from '../context/CallContext';
import { formatCallDuration } from '../services/callAudio';
import {
  AspectCropIcon,
  CloseIcon,
  FlipCameraIcon,
  LockShieldIcon,
  MicIcon,
  MinimizeArrowsIcon,
  PhoneCallIcon,
  PhoneOffIcon,
  SignalBarsIcon,
  SpeakerIcon,
  VideoCallIcon,
  VideoOffIcon,
} from './Icons';

export const CallOverlay: React.FC = () => {
  const ctx = useCall();
  if (ctx.callState === 'idle' || !ctx.peer) return null;
  return <CallOverlayInner key={ctx.callId ?? ctx.peer.id} />;
};

const CallOverlayInner: React.FC = () => {
  const {
    callState,
    callType,
    peer,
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
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleVideo,
    flipCamera,
    toggleSpeaker,
    upgradeToVideo,
  } = useCall();

  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  const [controlsVisible, setControlsVisible] = useState(true);
  const [containFit, setContainFit] = useState(false);
  const [swappedViews, setSwappedViews] = useState(false);

  // Draggable PiP position (defaults to bottom-right above controls)
  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  // Attach remote stream to video + dedicated audio elements
  const bindRemoteAudio = useCallback(
    (el: HTMLAudioElement | null) => {
      remoteAudioRef.current = el;
      if (el && remoteStream && el.srcObject !== remoteStream) {
        el.srcObject = remoteStream;
        el.volume = speakerOn ? 1 : 0.45;
        void el.play().catch(() => {});
      }
    },
    [remoteStream, speakerOn]
  );

  const bindRemoteVideo = useCallback(
    (el: HTMLVideoElement | null) => {
      remoteVideoRef.current = el;
      const targetStream = swappedViews || callState === 'outgoing' ? localStream : remoteStream;
      if (el && targetStream && el.srcObject !== targetStream) {
        el.srcObject = targetStream;
        void el.play().catch(() => {});
      }
    },
    [localStream, remoteStream, swappedViews, callState]
  );

  const bindLocalVideo = useCallback(
    (el: HTMLVideoElement | null) => {
      localVideoRef.current = el;
      const targetStream = swappedViews ? remoteStream : localStream;
      if (el && targetStream && el.srcObject !== targetStream) {
        el.srcObject = targetStream;
        void el.play().catch(() => {});
      }
    },
    [localStream, remoteStream, swappedViews]
  );

  useEffect(() => {
    if (remoteAudioRef.current) {
      if (remoteAudioRef.current.srcObject !== remoteStream) {
        remoteAudioRef.current.srcObject = remoteStream;
      }
      if (remoteStream && (callState === 'connected' || callState === 'connecting')) {
        void remoteAudioRef.current.play().catch(() => {});
      }
    }
    if (remoteVideoRef.current) {
      const targetStream = swappedViews || callState === 'outgoing' ? localStream : remoteStream;
      if (remoteVideoRef.current.srcObject !== targetStream) {
        remoteVideoRef.current.srcObject = targetStream;
      }
      if (targetStream) {
        void remoteVideoRef.current.play().catch(() => {});
      }
    }
  }, [remoteStream, localStream, swappedViews, callState, callType, minimized, videoOff, remoteVideoOff]);

  // Attach local stream to PiP video element
  useEffect(() => {
    if (localVideoRef.current) {
      const targetStream = swappedViews ? remoteStream : localStream;
      if (localVideoRef.current.srcObject !== targetStream) {
        localVideoRef.current.srcObject = targetStream;
      }
      if (targetStream) {
        void localVideoRef.current.play().catch(() => {});
      }
    }
  }, [localStream, remoteStream, swappedViews, callState, callType, minimized, videoOff, remoteVideoOff]);

  // Auto-hide controls on connected video calls after inactivity
  const canAutoHide =
    callState === 'connected' && callType === 'video' && !minimized && !securitySheetOpen;

  useEffect(() => {
    if (!canAutoHide || !controlsVisible) {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      return;
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 4500);
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [canAutoHide, controlsVisible]);

  // Sync output volume with speaker toggle (graceful fallback on browsers without setSinkId)
  useEffect(() => {
    if (remoteAudioRef.current) {
      remoteAudioRef.current.volume = speakerOn ? 1 : 0.45;
    }
  }, [speakerOn]);

  if (callState === 'idle' || !peer) return null;

  const effectiveControlsVisible = canAutoHide ? controlsVisible : true;

  const isVideo = callType === 'video';
  const isRinging = callState === 'outgoing' || callState === 'incoming';
  const statusLabel =
    callState === 'outgoing'
      ? 'Calling…'
      : callState === 'incoming'
      ? isVideo
        ? 'Incoming Feed Video call'
        : 'Incoming Feed Voice call'
      : callState === 'connecting'
      ? 'Securing connection…'
      : callState === 'ended'
      ? endReason || 'Call ended'
      : formatCallDuration(durationSec);

  const hdBadgeText =
    callState === 'connected'
      ? isVideo
        ? stats.resolution || 'HD Video'
        : stats.codec
        ? `HD · ${stats.codec}`
        : 'HD Voice'
      : isVideo
      ? 'HD Video'
      : 'HD Voice';

  const speakingScale = 1 + Math.min(0.45, remoteSpeakingLevel * 0.6);

  const handleStageTap = () => {
    if (isVideo && callState === 'connected') {
      setControlsVisible((v) => !v);
    }
  };

  const onPipPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPipPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.moved = true;
    const maxX = Math.max(12, window.innerWidth - 118);
    const maxY = Math.max(76, window.innerHeight - 164);
    setPipPos({
      x: Math.min(maxX, Math.max(12, drag.origX + dx)),
      y: Math.min(maxY, Math.max(72, drag.origY + dy)),
    });
  };

  const onPipPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (drag && !drag.moved && callState === 'connected') {
      setSwappedViews((prev) => !prev);
    }
  };

  // Hidden persistent audio output element so audio plays smoothly even when minimized or video swapped
  const audioSink = (
    <audio
      ref={bindRemoteAudio}
      autoPlay
      playsInline
      style={{ display: 'none' }}
    />
  );

  // Minimized Floating Call Pill (active across all routes)
  if (minimized && callState !== 'incoming') {
    return (
      <>
        {audioSink}
        <div className="call-mini-pill" role="region" aria-label="Active call">
          <button
            type="button"
            className="call-mini-main"
            onClick={() => setMinimized(false)}
            aria-label="Return to call screen"
          >
            <img src={peer.avatar} alt={peer.username} className="call-mini-avatar" />
            <span className="call-mini-meta">
              <strong>{peer.fullName}</strong>
              <small>
                <LockShieldIcon size={10} />
                <span>{statusLabel}</span>
              </small>
            </span>
          </button>
          <button
            type="button"
            className={`call-mini-btn ${audioMuted ? 'is-active' : ''}`}
            aria-label={audioMuted ? 'Unmute microphone' : 'Mute microphone'}
            onClick={toggleMute}
          >
            <MicIcon muted={audioMuted} size={15} />
          </button>
          <button
            type="button"
            className="call-mini-btn is-end"
            aria-label="End call"
            onClick={() => void endCall()}
          >
            <PhoneOffIcon size={16} />
          </button>
        </div>
      </>
    );
  }

  const showRemoteVideoSurface =
    isVideo &&
    ((!swappedViews && !remoteVideoOff && callState !== 'outgoing' && callState !== 'incoming') ||
      (swappedViews && !videoOff) ||
      (callState === 'outgoing' && !videoOff));

  const mainVideoIsLocal = swappedViews || callState === 'outgoing';
  const showPipCard = isVideo && (callState === 'connecting' || callState === 'connected');

  return (
    <>
      {audioSink}
      <div
        className={`call-overlay ${isVideo && !effectiveControlsVisible ? 'is-controls-hidden' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={`${isVideo ? 'Video' : 'Voice'} call with ${peer.fullName}`}
        onClick={handleStageTap}
      >
        {/* Background: Ambient Avatar Blur OR Edge-to-Edge Video */}
        {showRemoteVideoSurface ? (
          <>
            <video
              ref={bindRemoteVideo}
              autoPlay
              playsInline
              muted={mainVideoIsLocal}
              className={`call-remote-video ${containFit ? 'is-contain' : ''}`}
              style={
                mainVideoIsLocal && facingMode === 'user'
                  ? { transform: 'scaleX(-1)' }
                  : undefined
              }
            />
            <div className="call-video-scrim-top" />
            <div className="call-video-scrim-bottom" />
          </>
        ) : (
          <>
            <div
              className="call-ambient-bg"
              style={{ backgroundImage: `url("${peer.avatar}")` }}
            />
            <div className="call-ambient-vignette" />
          </>
        )}

        {/* Top Bar */}
        <header className="call-topbar" onClick={(e) => e.stopPropagation()}>
          {callState !== 'incoming' ? (
            <button
              id="call-minimize-btn"
              type="button"
              className="call-top-icon-btn"
              aria-label="Minimize call"
              onClick={() => setMinimized(true)}
            >
              <MinimizeArrowsIcon size={20} />
            </button>
          ) : (
            <span />
          )}

          <div className="call-top-center">
            <div className="call-top-badges">
              <button
                id="call-e2ee-badge-btn"
                type="button"
                className="call-e2ee-pill"
                onClick={() => setSecuritySheetOpen(true)}
                aria-label="View end-to-end encryption details"
              >
                <LockShieldIcon size={11} />
                <span>
                  {frameE2eeActive ? 'E2EE · AES-256' : 'End-to-end encrypted'}
                </span>
              </button>
              <span
                className={`call-hd-pill ${
                  stats.qualityTier === 'poor'
                    ? 'is-poor'
                    : stats.qualityTier === 'hd' || stats.qualityTier === 'good'
                    ? 'is-hd'
                    : ''
                }`}
              >
                <SignalBarsIcon size={10} />
                <span>{hdBadgeText}</span>
              </span>
            </div>

            {isVideo && callState !== 'incoming' && (
              <>
                <span className="call-top-name">{peer.fullName}</span>
                <span className="call-top-status">{statusLabel}</span>
              </>
            )}
          </div>

          {isVideo && callState === 'connected' ? (
            <button
              type="button"
              className="call-top-icon-btn"
              aria-label={containFit ? 'Fill screen' : 'Fit video'}
              title={containFit ? 'Fill screen' : 'Fit video'}
              onClick={() => setContainFit((v) => !v)}
            >
              <AspectCropIcon size={18} />
            </button>
          ) : (
            <span />
          )}
        </header>

        {/* Center Identity Stage (Audio Call / Incoming / Camera Off) */}
        {!showRemoteVideoSurface ? (
          <div className="call-center-stage">
            <div
              className={`call-avatar-halo-wrap ${isRinging ? 'is-ringing' : ''}`}
              style={{ '--speak-scale': speakingScale } as React.CSSProperties}
            >
              <span className="call-avatar-pulse" />
              <span className="call-avatar-pulse is-delay" />
              <img src={peer.avatar} alt={peer.username} className="call-avatar-lg" />
            </div>

            <h2 className="call-stage-name">{peer.fullName}</h2>
            <p className="call-stage-sub">{statusLabel}</p>

            {isVideo && remoteVideoOff && callState === 'connected' && (
              <span className="call-muted-banner">
                <VideoOffIcon size={14} />
                <span>{peer.fullName.split(' ')[0]}’s camera is off</span>
              </span>
            )}

            {remoteAudioMuted && callState === 'connected' && (
              <span className="call-muted-banner">
                <MicIcon muted size={14} />
                <span>{peer.fullName.split(' ')[0]} is muted</span>
              </span>
            )}

            {callState === 'connected' && stats.rttMs !== null && (
              <span className="call-stage-chip">
                <SignalBarsIcon size={12} />
                <span>
                  {hdBadgeText}
                  {stats.bitrateKbps ? ` · ${stats.bitrateKbps} kbps` : ''}
                  {` · ${stats.rttMs} ms`}
                </span>
              </span>
            )}
          </div>
        ) : (
          <div style={{ flex: 1, position: 'relative', pointerEvents: 'none', zIndex: 4 }}>
            {remoteAudioMuted && callState === 'connected' && (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
                <span className="call-muted-banner">
                  <MicIcon muted size={14} />
                  <span>{peer.fullName.split(' ')[0]} is muted</span>
                </span>
              </div>
            )}
          </div>
        )}

        {/* Draggable Local Self-View PiP Card */}
        {showPipCard && (
          <div
            className="call-pip"
            style={
              pipPos
                ? { left: pipPos.x, top: pipPos.y }
                : { right: 16, bottom: 118 }
            }
            onPointerDown={onPipPointerDown}
            onPointerMove={onPipPointerMove}
            onPointerUp={onPipPointerUp}
            onClick={(e) => e.stopPropagation()}
            aria-label="Local video preview — drag to move, tap to swap"
          >
            {(swappedViews ? remoteVideoOff : videoOff) ? (
              <div className="call-pip-off">
                <VideoOffIcon size={20} />
                <span>{swappedViews ? 'Camera off' : 'You'}</span>
              </div>
            ) : (
              <video
                ref={bindLocalVideo}
                autoPlay
                playsInline
                muted
                className={!swappedViews && facingMode === 'user' ? 'is-mirrored' : ''}
              />
            )}
            <div className="call-pip-label">
              <span>{swappedViews ? peer.fullName.split(' ')[0] : 'You'}</span>
              {!swappedViews && audioMuted && <MicIcon muted size={11} />}
            </div>
          </div>
        )}

        {/* Bottom Controls */}
        <footer className="call-controls-wrap" onClick={(e) => e.stopPropagation()}>
          {callState === 'incoming' ? (
            <div className="call-incoming-actions">
              <div className="call-inc-action">
                <button
                  id="call-decline-btn"
                  type="button"
                  className="call-inc-circle is-decline"
                  aria-label="Decline call"
                  onClick={() => void declineCall()}
                >
                  <PhoneOffIcon size={28} />
                </button>
                <span>Decline</span>
              </div>
              <div className="call-inc-action">
                <button
                  id="call-accept-btn"
                  type="button"
                  className="call-inc-circle is-accept"
                  aria-label={isVideo ? 'Accept video call' : 'Accept voice call'}
                  onClick={() => void acceptCall()}
                >
                  {isVideo ? <VideoCallIcon size={28} filled /> : <PhoneCallIcon size={26} filled />}
                </button>
                <span>Accept</span>
              </div>
            </div>
          ) : (
            <div className="call-dock" role="toolbar" aria-label="Call controls">
              <button
                type="button"
                className={`call-ctrl-btn ${!speakerOn ? 'is-active' : ''}`}
                aria-label={speakerOn ? 'Turn off speaker' : 'Turn on speaker'}
                onClick={toggleSpeaker}
              >
                <SpeakerIcon muted={!speakerOn} size={22} />
              </button>

              {isVideo ? (
                <>
                  <button
                    type="button"
                    className="call-ctrl-btn"
                    aria-label="Flip camera"
                    onClick={() => void flipCamera()}
                  >
                    <FlipCameraIcon size={21} />
                  </button>
                  <button
                    id="call-video-toggle-btn"
                    type="button"
                    className={`call-ctrl-btn ${videoOff ? 'is-active' : ''}`}
                    aria-label={videoOff ? 'Turn camera on' : 'Turn camera off'}
                    onClick={() => void toggleVideo()}
                  >
                    {videoOff ? <VideoOffIcon size={21} /> : <VideoCallIcon size={21} />}
                  </button>
                </>
              ) : (
                <button
                  id="call-upgrade-video-btn"
                  type="button"
                  className="call-ctrl-btn"
                  aria-label="Switch to video call"
                  onClick={() => void upgradeToVideo()}
                >
                  <VideoCallIcon size={21} />
                </button>
              )}

              <button
                id="call-mute-btn"
                type="button"
                className={`call-ctrl-btn ${audioMuted ? 'is-active' : ''}`}
                aria-label={audioMuted ? 'Unmute microphone' : 'Mute microphone'}
                onClick={toggleMute}
              >
                <MicIcon muted={audioMuted} size={21} />
              </button>

              <button
                id="call-end-btn"
                type="button"
                className="call-ctrl-btn is-end"
                aria-label="End call"
                onClick={() => void endCall()}
              >
                <PhoneOffIcon size={26} />
              </button>
            </div>
          )}
        </footer>

        {/* End-to-End Encryption Safety Number Verification Sheet */}
        {securitySheetOpen && (
          <div
            className="call-sec-backdrop"
            onClick={(e) => {
              e.stopPropagation();
              setSecuritySheetOpen(false);
            }}
          >
            <div className="call-sec-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="call-sec-head">
                <span className="call-sec-title">
                  <LockShieldIcon size={17} />
                  <span>Encryption Verification</span>
                </span>
                <button
                  type="button"
                  className="call-top-icon-btn"
                  style={{ width: 32, height: 32 }}
                  aria-label="Close security details"
                  onClick={() => setSecuritySheetOpen(false)}
                >
                  <CloseIcon size={16} />
                </button>
              </div>

              <p className="call-sec-desc">
                Calls with <strong>{peer.fullName}</strong> use ephemeral ECDH P-256 key exchange
                and AES-256-GCM encryption so nobody else—not even Feed—can listen or watch.
              </p>

              {e2eeActive && sasEmojis.length > 0 ? (
                <>
                  <div className="call-sas-row" aria-label="Verification emojis">
                    {sasEmojis.map((em, i) => (
                      <span key={`${em}-${i}`}>{em}</span>
                    ))}
                  </div>
                  <div className="call-safety-grid" aria-label="60-digit safety number">
                    {safetyNumber}
                  </div>
                  <p className="call-sec-desc" style={{ fontSize: 12, textAlign: 'center' }}>
                    Compare these emojis or 60-digit security code with {peer.fullName.split(' ')[0]} to verify zero interception.
                  </p>
                </>
              ) : (
                <p className="call-sec-desc" style={{ textAlign: 'center' }}>
                  Safety number appears as soon as the encrypted key exchange completes.
                </p>
              )}

              <div className="call-sec-facts">
                <div className="call-sec-fact">
                  <span>Key Exchange</span>
                  <strong>ECDH P-256 + HKDF-SHA-256</strong>
                </div>
                <div className="call-sec-fact">
                  <span>Signaling Encryption</span>
                  <strong>AES-256-GCM (per-call key)</strong>
                </div>
                <div className="call-sec-fact">
                  <span>Media Transport</span>
                  <strong>{frameE2eeActive ? 'AES-256-GCM Frames + DTLS-SRTP' : 'DTLS-SRTP (Peer-to-Peer)'}</strong>
                </div>
                <div className="call-sec-fact">
                  <span>Audio / Video Profile</span>
                  <strong>{isVideo ? `${stats.resolution || '1080p HD'} · Opus 48 kHz` : 'Opus 48 kHz · 128 kbps HD'}</strong>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
