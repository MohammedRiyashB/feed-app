import React, { useEffect, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  extractVideoThumbnails,
  fetchIpfsHealth,
  formatBytes,
  inspectVideoFile,
  uploadReelToIpfsBackend,
  type VideoMetadataInfo,
} from '../services/ipfsClient';
import { detectCurrentLocationName } from '../services/locationService';
import type { SongTrack } from '../services/musicService';
import type { IpfsHealthStatus, ReelPublishStage } from '../types/reel';
import {
  ArrowLeftIcon,
  CameraIcon,
  CloseIcon,
  GalleryIcon,
  MapPinIcon,
  MusicNoteIcon,
  ShieldAlertIcon,
  VolumeIcon,
} from './Icons';
import { MusicPickerModal } from './MusicPickerModal';

type StudioStep = 'pick' | 'preview' | 'details';

const STAGE_LABEL: Record<ReelPublishStage, string> = {
  idle: 'Ready',
  preparing: 'Preparing video…',
  compressing: 'Checking video size & format…',
  uploading: 'Uploading video…',
  processing: 'Processing video…',
  pinning: 'Pinning to IPFS…',
  verifying: 'Verifying pin…',
  publishing: 'Publishing Reel…',
  completed: 'Published successfully!',
  failed: 'Upload failed',
};

export const ReelUploadPage: React.FC = () => {
  const { showToast } = useInstagram();
  const { navigate, goBack } = useRouter();

  const [step, setStep] = useState<StudioStep>('pick');
  const [health, setHealth] = useState<IpfsHealthStatus | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<VideoMetadataInfo | null>(null);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [selectedThumbIdx, setSelectedThumbIdx] = useState(0);
  const [selectedSong, setSelectedSong] = useState<SongTrack | null>(null);
  const [originalAudioMuted, setOriginalAudioMuted] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [locating, setLocating] = useState(false);
  const [audioName, setAudioName] = useState('Original Audio');
  const [aiGenerated, setAiGenerated] = useState(false);

  const [stage, setStage] = useState<ReelPublishStage>('idle');
  const [stageDetail, setStageDetail] = useState('');
  const [progress, setProgress] = useState(0);
  const [publishError, setPublishError] = useState('');
  const [idempotencyKey] = useState(() => `rk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    void fetchIpfsHealth().then(setHealth);
  }, []);

  useEffect(() => {
    return () => {
      if (meta?.previewUrl) URL.revokeObjectURL(meta.previewUrl);
    };
  }, [meta?.previewUrl]);

  // Sync external chosen song with looping preview video (automatically replaces original video audio!)
  useEffect(() => {
    const v = previewVideoRef.current;
    const a = previewAudioRef.current;
    if (step !== 'preview' || !v || !a || !selectedSong || !originalAudioMuted) return;
    a.currentTime = 0;
    void a.play().catch(() => {});
    return () => {
      a.pause();
    };
  }, [step, selectedSong, originalAudioMuted]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const maxBytes = health?.limits.maxVideoBytes ?? 50 * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast(`Video is too large (${formatBytes(file.size)}). Max allowed: ${formatBytes(maxBytes)}.`);
      return;
    }
    try {
      const info = await inspectVideoFile(file);
      const maxDur = health?.limits.maxDurationSec ?? 90;
      if (info.duration > maxDur + 1) {
        URL.revokeObjectURL(info.previewUrl);
        showToast(`Reel is ${Math.round(info.duration)}s — max allowed is ${maxDur}s.`);
        return;
      }
      setVideoFile(file);
      setMeta(info);
      setStep('preview');
      void extractVideoThumbnails(info.previewUrl, info.duration, 4).then((frames) => {
        setThumbnails(frames);
        setSelectedThumbIdx(0);
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid video file.');
    }
  };

  const handleSongSelect = (song: SongTrack) => {
    setSelectedSong(song);
    setOriginalAudioMuted(true); // Automatically mute original video audio & integrate selected song!
    setAudioName(`${song.title} · ${song.artist}`);
    showToast(`Integrated "${song.title}" (original video audio muted)`);
  };

  const handleDetectLocation = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const res = await detectCurrentLocationName();
      setLocation(res.displayName);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not detect location.');
    } finally {
      setLocating(false);
    }
  };

  const handlePublish = async () => {
    if (!videoFile || !meta || stage === 'uploading' || stage === 'pinning' || stage === 'verifying') return;
    setPublishError('');
    setProgress(0);
    try {
      const result = await uploadReelToIpfsBackend({
        videoFile,
        thumbnailDataUrl: thumbnails[selectedThumbIdx],
        caption,
        location,
        duration: meta.duration,
        width: meta.width,
        height: meta.height,
        audioName,
        audioTrack: selectedSong,
        originalAudioMuted,
        aiGenerated,
        idempotencyKey,
        onStage: (st, detail) => {
          setStage(st);
          setStageDetail(detail || '');
        },
        onProgress: setProgress,
      });
      showToast('Reel published & pinned on IPFS!');
      navigate(`/reels/${encodeURIComponent(result.reelId)}`);
    } catch (err) {
      setStage('failed');
      setPublishError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const isBusy =
    stage === 'preparing' ||
    stage === 'compressing' ||
    stage === 'uploading' ||
    stage === 'processing' ||
    stage === 'pinning' ||
    stage === 'verifying' ||
    stage === 'publishing';

  return (
    <div className="tr-reel-upload-root">
      <input
        ref={fileRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        style={{ display: 'none' }}
        onChange={(e) => void handleFileSelected(e)}
      />
      <input
        ref={camRef}
        type="file"
        accept="video/mp4,video/webm"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => void handleFileSelected(e)}
      />

      {/* ========== STEP 1: Picker (matches 5fam7m.jpg) ========== */}
      {step === 'pick' && (
        <>
          <header className="tr-ru-head">
            <button type="button" className="tr-ru-circle" aria-label="Close" onClick={() => goBack('/reels')}>
              <CloseIcon size={20} />
            </button>
            <h1>New reel</h1>
            <button
              type="button"
              className="tr-ru-circle"
              aria-label="Media admin settings"
              onClick={() => navigate('/admin/media')}
            >
              <ShieldAlertIcon size={18} />
            </button>
          </header>

          {health && !health.configured && (
            <div className="tr-ru-setup-banner">
              <ShieldAlertIcon size={18} />
              <div>
                <strong>IPFS Backend Setup Required</strong>
                <p>{health.reason}</p>
                <small>
                  Verified free tiers (no card): Filebase 5 GB pooled / Pinata 1 GB · 500 pinned files.
                  See <code>functions/ipfs-api/README.md</code>.
                </small>
              </div>
            </div>
          )}

          <div className="tr-ru-picker-body">
            <div className="tr-ru-grid">
              <button
                type="button"
                className="tr-ru-cam-tile"
                onClick={() => camRef.current?.click()}
              >
                <CameraIcon size={32} />
                <span>Record</span>
              </button>
              <button
                type="button"
                className="tr-ru-gallery-tile"
                onClick={() => fileRef.current?.click()}
              >
                <GalleryIcon size={30} />
                <strong>Choose MP4 / WebM</strong>
                <small>
                  Max {formatBytes(health?.limits.maxVideoBytes ?? 50 * 1024 * 1024)} ·{' '}
                  {health?.limits.maxDurationSec ?? 90}s
                </small>
              </button>
            </div>

            <div className="tr-ru-privacy-note">
              Public Reels are stored on IPFS via your configured backend pinning provider. Do not upload private media.
              Unpinning removes pins at the provider, but cannot guarantee removal from external caches.
            </div>
          </div>

          <div className="tr-ru-mode-bar">
            <button type="button" onClick={() => navigate('/create')}>POST</button>
            <button type="button" onClick={() => navigate('/compose/story')}>STORY</button>
            <button type="button" className="is-active">REEL</button>
          </div>
        </>
      )}

      {/* ========== STEP 2: Video Preview + Explore Audio (matches ye3wni.jpg, yellow toolbar REMOVED!) ========== */}
      {step === 'preview' && meta && (
        <div className="tr-ru-preview-wrap">
          <div className="tr-ru-preview-top">
            <button type="button" className="tr-ru-circle" aria-label="Close" onClick={() => setStep('pick')}>
              <CloseIcon size={20} />
            </button>

            <button
              id="reel-explore-audio-btn"
              type="button"
              className="tr-ru-audio-pill"
              onClick={() => setMusicOpen(true)}
            >
              {selectedSong?.artworkUrl ? (
                <img src={selectedSong.artworkUrl} alt="" />
              ) : (
                <MusicNoteIcon size={15} />
              )}
              <div>
                <strong>{selectedSong ? selectedSong.title : 'Explore audio'}</strong>
                <small>{selectedSong ? `${selectedSong.artist} · Original muted` : 'Tap to browse songs'}</small>
              </div>
              <span>›</span>
            </button>

            {selectedSong ? (
              <button
                type="button"
                className="tr-ru-circle"
                aria-label={originalAudioMuted ? 'Switch to original video audio' : 'Use selected song'}
                onClick={() => setOriginalAudioMuted((v) => !v)}
              >
                <VolumeIcon muted={!originalAudioMuted} size={17} />
              </button>
            ) : (
              <span style={{ width: 38 }} />
            )}
          </div>

          <div className="tr-ru-video-stage">
            <video
              ref={previewVideoRef}
              src={meta.previewUrl}
              autoPlay
              loop
              playsInline
              muted={originalAudioMuted}
            />
            {selectedSong && (
              <audio ref={previewAudioRef} src={selectedSong.previewUrl} loop preload="auto" />
            )}
          </div>

          <div className="tr-ru-preview-meta">
            <span>{Math.round(meta.duration)}s</span>
            <span>{meta.width}×{meta.height}</span>
            <span>{formatBytes(meta.fileSize)}</span>
            {selectedSong && originalAudioMuted && <span>Song active</span>}
          </div>

          {/* Clean bottom bar — NO Audio/Text/Voice/Captions/Stickers toolbar! */}
          <div className="tr-ru-preview-foot">
            <button type="button" className="tr-ru-ghost-btn" onClick={() => fileRef.current?.click()}>
              Change video
            </button>
            <button type="button" className="tr-ru-next-btn" onClick={() => setStep('details')}>
              Next →
            </button>
          </div>
        </div>
      )}

      {/* ========== STEP 3: Details, Cover, Metadata & IPFS Publish (matches yaqtxf.jpg / wsyyqr.jpg) ========== */}
      {step === 'details' && meta && (
        <>
          <header className="tr-ru-head">
            <button type="button" className="tr-ru-circle" aria-label="Back" onClick={() => setStep('preview')}>
              <ArrowLeftIcon size={20} />
            </button>
            <h1>New reel</h1>
            <span style={{ width: 38 }} />
          </header>

          <div className="tr-ru-details-body">
            <div className="tr-ru-cover-box">
              {thumbnails[selectedThumbIdx] ? (
                <img src={thumbnails[selectedThumbIdx]} alt="Reel cover" />
              ) : (
                <video src={meta.previewUrl} muted playsInline />
              )}
              <span className="tr-ru-cover-label">Edit cover</span>
            </div>

            {thumbnails.length > 1 && (
              <div className="tr-ru-thumb-strip">
                {thumbnails.map((src, i) => (
                  <button
                    key={i}
                    type="button"
                    className={i === selectedThumbIdx ? 'is-selected' : ''}
                    onClick={() => setSelectedThumbIdx(i)}
                  >
                    <img src={src} alt={`Frame ${i + 1}`} />
                  </button>
                ))}
              </div>
            )}

            <textarea
              className="tr-ru-caption"
              placeholder="Write a caption and add hashtags…"
              maxLength={2200}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />

            <div className="tr-ru-list">
              <div className="tr-ru-row">
                <MapPinIcon size={18} />
                <input
                  type="text"
                  placeholder="Add location (optional)"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
                <button type="button" className="tr-seg-btn" onClick={() => void handleDetectLocation()}>
                  {locating ? '…' : 'Detect'}
                </button>
              </div>

              <button type="button" className="tr-ru-row" onClick={() => setMusicOpen(true)}>
                <MusicNoteIcon size={18} />
                <span style={{ flex: 1, textAlign: 'left' }}>Audio</span>
                <small style={{ color: 'var(--rb-ink-2)' }}>{audioName}</small>
              </button>

              <label className="tr-ru-row" style={{ cursor: 'pointer' }}>
                <span style={{ flex: 1 }}>
                  <strong style={{ display: 'block', fontSize: 14 }}>Add AI label</strong>
                  <small style={{ color: 'var(--rb-ink-2)', fontSize: 12 }}>
                    Mark realistic AI-generated media
                  </small>
                </span>
                <input type="checkbox" checked={aiGenerated} onChange={(e) => setAiGenerated(e.target.checked)} />
              </label>
            </div>

            {stage !== 'idle' && (
              <div className={`tr-ru-progress-card ${stage === 'failed' ? 'is-error' : ''}`}>
                <div className="tr-ru-progress-head">
                  <strong>{STAGE_LABEL[stage]}</strong>
                  <span>{progress}%</span>
                </div>
                <div className="tr-ru-progress-track">
                  <div style={{ width: `${progress}%` }} />
                </div>
                {stageDetail && <small>{stageDetail}</small>}
                {publishError && <p className="tr-ru-err">{publishError}</p>}
              </div>
            )}

            {health && !health.configured && (
              <div className="tr-ru-setup-banner">
                <ShieldAlertIcon size={17} />
                <div>
                  <strong>Cannot publish until IPFS backend is configured</strong>
                  <small>Deploy <code>functions/ipfs-api</code> and set <code>VITE_IPFS_API_URL</code>.</small>
                </div>
              </div>
            )}
          </div>

          <div className="tr-ru-preview-foot">
            <button type="button" className="tr-ru-ghost-btn" disabled={isBusy} onClick={() => navigate('/drafts')}>
              Save draft
            </button>
            <button
              id="reel-publish-btn"
              type="button"
              className="tr-ru-next-btn"
              disabled={isBusy || !health?.configured}
              onClick={() => void handlePublish()}
            >
              {isBusy ? STAGE_LABEL[stage] : stage === 'failed' ? 'Retry publish' : 'Share Reel'}
            </button>
          </div>
        </>
      )}

      <MusicPickerModal
        open={musicOpen}
        onClose={() => setMusicOpen(false)}
        onSelect={handleSongSelect}
      />
    </div>
  );
};
