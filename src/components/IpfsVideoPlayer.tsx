import React, { useEffect, useMemo, useRef, useState } from 'react';
import { buildGatewayUrls } from '../services/ipfsClient';
import type { SongTrack } from '../services/musicService';
import { PauseIcon, PlayIcon, VolumeIcon } from './Icons';

interface IpfsVideoPlayerProps {
  cid: string;
  primaryUrl?: string;
  poster?: string;
  active: boolean;
  muted: boolean;
  onToggleMute: () => void;
  audioTrack?: SongTrack | null;
  originalAudioMuted?: boolean;
  playbackRate?: number;
  className?: string;
}

export const IpfsVideoPlayer: React.FC<IpfsVideoPlayerProps> = ({
  cid,
  primaryUrl,
  poster,
  active,
  muted,
  onToggleMute,
  audioTrack,
  originalAudioMuted = false,
  playbackRate = 1,
  className = '',
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const candidates = useMemo(() => {
    const gwList = buildGatewayUrls(cid);
    if (primaryUrl && /^https?:\/\//i.test(primaryUrl)) {
      return [primaryUrl, ...gwList.filter((u) => u !== primaryUrl)];
    }
    return gwList;
  }, [cid, primaryUrl]);

  const [srcIdx, setSrcIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [pausedByUser, setPausedByUser] = useState(false);

  const currentSrc = candidates[srcIdx] || '';
  const useExternalAudio = Boolean(audioTrack?.previewUrl && originalAudioMuted);

  useEffect(() => {
    setSrcIdx(0);
    setFailed(false);
    setLoading(true);
  }, [cid, primaryUrl]);

  useEffect(() => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (!v) return;
    v.playbackRate = playbackRate;
    if (active && !pausedByUser && !failed) {
      void v.play().catch(() => {});
      if (useExternalAudio && a && !muted) {
        void a.play().catch(() => {});
      }
    } else {
      v.pause();
      if (a) a.pause();
    }
  }, [active, pausedByUser, failed, useExternalAudio, muted, playbackRate, currentSrc]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (muted || !active || pausedByUser) a.pause();
    else if (useExternalAudio) void a.play().catch(() => {});
  }, [muted, active, pausedByUser, useExternalAudio]);

  const handleError = () => {
    if (srcIdx + 1 < candidates.length) {
      setSrcIdx((i) => i + 1);
      setLoading(true);
    } else {
      setLoading(false);
      setFailed(true);
    }
  };

  const togglePlay = () => {
    setPausedByUser((p) => !p);
  };

  const toggleFullscreen = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void el.requestFullscreen?.().catch(() => {});
    }
  };

  if (failed || !currentSrc) {
    return (
      <div className={`tr-reel-fallback ${className}`}>
        {poster && <img src={poster} alt="" className="tr-reel-fallback-bg" />}
        <div className="tr-reel-fallback-box">
          <strong>Video temporarily unavailable</strong>
          <small>All configured IPFS gateways failed to respond for this CID.</small>
          <button
            type="button"
            className="rb-primary-btn"
            style={{ height: 34, fontSize: 12.5, marginTop: 8 }}
            onClick={() => {
              setSrcIdx(0);
              setFailed(false);
              setLoading(true);
            }}
          >
            Retry playback
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`tr-ipfs-player ${className}`} onClick={togglePlay}>
      <video
        ref={videoRef}
        src={currentSrc}
        poster={poster}
        loop
        playsInline
        preload="metadata"
        muted={useExternalAudio || muted}
        onLoadStart={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onPlaying={() => setLoading(false)}
        onWaiting={() => setLoading(true)}
        onError={handleError}
      />

      {useExternalAudio && (
        <audio ref={audioRef} src={audioTrack!.previewUrl} loop preload="none" />
      )}

      {loading && (
        <div className="tr-reel-spinner" aria-label="Loading video" />
      )}

      {pausedByUser && !loading && (
        <span className="tr-reel-play-overlay" aria-hidden="true">
          <PlayIcon size={34} />
        </span>
      )}

      <div className="tr-reel-player-ctrl">
        <button
          type="button"
          className="tr-reel-mini-btn"
          aria-label={pausedByUser ? 'Play' : 'Pause'}
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
        >
          {pausedByUser ? <PlayIcon size={14} /> : <PauseIcon size={14} />}
        </button>
        <button
          type="button"
          className="tr-reel-mini-btn"
          aria-label={muted ? 'Unmute' : 'Mute'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute();
          }}
        >
          <VolumeIcon muted={muted} size={14} />
        </button>
        <button
          type="button"
          className="tr-reel-mini-btn"
          aria-label="Fullscreen"
          onClick={toggleFullscreen}
        >
          ⛶
        </button>
      </div>
    </div>
  );
};
