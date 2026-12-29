import React, { useEffect, useRef, useState } from 'react';
import { MusicPickerModal } from './MusicPickerModal';
import {
  attachSongToCaption,
  pauseSongPlayback,
  playSongForSource,
  type SongTrack,
} from '../services/musicService';
import { createReelThumbnail } from '../services/reelThumbnail';

const MAX_REEL_BYTES = 20 * 1024 * 1024;
const DRAFT_DB = 'feed-reel-creator';
const DRAFT_STORE = 'drafts';
const CREATOR_AUDIO_KEY = 'lightbox:reel-creator';

type CreatorStage = 'picker' | 'drafts' | 'preview' | 'cover' | 'share';

interface ReelDraft {
  id: string;
  files: File[];
  caption: string;
  createdAt: number;
  selectedSong?: SongTrack | null;
  coverBlob?: Blob | null;
}

interface ReelsCreatorFlowProps {
  onClose: () => void;
  onPublish: (files: File[], caption: string, coverBlob: Blob | null) => void;
  uploading: boolean;
  uploadProgress: number;
  uploadError: string;
  storageReady: boolean | null;
}

let draftDbPromise: Promise<IDBDatabase> | null = null;

function openDraftDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Draft storage is not available on this device.'));
  if (!draftDbPromise) {
    draftDbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DRAFT_DB, 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(DRAFT_STORE)) database.createObjectStore(DRAFT_STORE, { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not open draft storage.'));
    });
  }
  return draftDbPromise;
}

async function getDraftRecords(): Promise<ReelDraft[]> {
  const database = await openDraftDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction(DRAFT_STORE, 'readonly').objectStore(DRAFT_STORE).getAll();
    request.onsuccess = () => resolve((request.result as ReelDraft[]).sort((a, b) => b.createdAt - a.createdAt));
    request.onerror = () => reject(request.error || new Error('Could not load drafts.'));
  });
}

async function putDraftRecord(draft: ReelDraft): Promise<void> {
  const database = await openDraftDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DRAFT_STORE, 'readwrite');
    transaction.objectStore(DRAFT_STORE).put(draft);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('Could not save this draft.'));
  });
}

async function deleteDraftRecord(id: string): Promise<void> {
  const database = await openDraftDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DRAFT_STORE, 'readwrite');
    transaction.objectStore(DRAFT_STORE).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('Could not delete this draft.'));
  });
}

const CreatorIcon: React.FC<{ name: 'close' | 'back' | 'video' | 'drafts' | 'music' | 'check' | 'play' | 'pause' | 'trash'; size?: number }> = ({ name, size = 21 }) => {
  const paths: Record<string, React.ReactNode> = {
    close: <path d="m6 6 12 12M18 6 6 18" />,
    back: <path d="M19 12H5M12 19l-7-7 7-7" />,
    video: <><rect x="3" y="5" width="14" height="14" rx="2" /><path d="m17 10 4-2v8l-4-2Z" /></>,
    drafts: <><rect x="4" y="4" width="12" height="15" rx="2" /><path d="M8 8h4M8 12h4M16 9h3a1 1 0 0 1 1 1v9" /></>,
    music: <><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    play: <path d="m8 5 11 7-11 7Z" />,
    pause: <><path d="M8 5v14M16 5v14" /></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 14h10l1-14M9 7V4h6v3" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
};

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

async function captureVideoFrame(video: HTMLVideoElement): Promise<Blob> {
  if (!video.videoWidth || !video.videoHeight) throw new Error('The video frame is not ready yet.');
  const scale = Math.min(1, 480 / video.videoWidth, 854 / video.videoHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Could not prepare this cover image.');
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not create this cover image.')), 'image/jpeg', 0.82);
  });
}

export const ReelsCreatorFlow: React.FC<ReelsCreatorFlowProps> = ({
  onClose,
  onPublish,
  uploading,
  uploadProgress,
  uploadError,
  storageReady,
}) => {
  const [stage, setStage] = useState<CreatorStage>('picker');
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [coverPreviewUrl, setCoverPreviewUrl] = useState('');
  const [coverBlob, setCoverBlob] = useState<Blob | null>(null);
  const [coverDuration, setCoverDuration] = useState(0);
  const [coverTime, setCoverTime] = useState(0);
  const [coverSaving, setCoverSaving] = useState(false);
  const [coverNotice, setCoverNotice] = useState('');
  const [selectedSong, setSelectedSong] = useState<SongTrack | null>(null);
  const [musicPickerOpen, setMusicPickerOpen] = useState(false);
  const [drafts, setDrafts] = useState<ReelDraft[]>([]);
  const [draftsReady, setDraftsReady] = useState(true);
  const [localError, setLocalError] = useState('');
  const [videoPlaying, setVideoPlaying] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const coverVideoRef = useRef<HTMLVideoElement>(null);
  const coverUrlRef = useRef('');
  const preserveDraftCoverRef = useRef(false);

  const replaceCoverPreview = (blob: Blob) => {
    if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
    const nextUrl = URL.createObjectURL(blob);
    coverUrlRef.current = nextUrl;
    setCoverPreviewUrl(nextUrl);
    setCoverBlob(blob);
  };

  useEffect(() => {
    void getDraftRecords().then(setDrafts).catch(() => setDraftsReady(false));
    return () => {
      if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
      pauseSongPlayback(CREATOR_AUDIO_KEY);
    };
  }, []);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      setCoverPreviewUrl('');
      setCoverBlob(null);
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl(nextUrl);
    let alive = true;
    const preserveSavedCover = preserveDraftCoverRef.current;
    preserveDraftCoverRef.current = false;
    createReelThumbnail(file).then((blob) => {
      if (alive && !preserveSavedCover) replaceCoverPreview(blob);
    }).catch(() => {
      if (alive && !preserveSavedCover) {
        setCoverPreviewUrl('');
        setCoverBlob(null);
      }
    });
    return () => {
      alive = false;
      URL.revokeObjectURL(nextUrl);
    };
  }, [file]);

  useEffect(() => {
    const video = previewVideoRef.current;
    if (video) video.muted = Boolean(selectedSong);
  }, [selectedSong, previewUrl, stage]);

  useEffect(() => {
    const video = coverVideoRef.current;
    if (stage === 'cover' && video && Number.isFinite(coverTime)) {
      try { video.currentTime = coverTime; } catch { /* metadata is not ready yet */ }
    }
  }, [stage, coverTime]);

  const reloadDrafts = async () => {
    try {
      setDrafts(await getDraftRecords());
      setDraftsReady(true);
    } catch {
      setDraftsReady(false);
    }
  };

  const handleFileSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.currentTarget.files?.[0] || null;
    event.currentTarget.value = '';
    if (!selected) return;
    const isMp4 = selected.type === 'video/mp4' || selected.name.toLowerCase().endsWith('.mp4');
    if (!isMp4) {
      setLocalError('Choose an MP4 video file.');
      return;
    }
    if (selected.size > MAX_REEL_BYTES) {
      setLocalError(selected.name + ' is over the 20 MB upload limit.');
      return;
    }
    setLocalError('');
    preserveDraftCoverRef.current = false;
    setFile(selected);
    setSelectedSong(null);
    setCoverNotice('');
    setStage('preview');
  };

  const saveDraft = async () => {
    if (!file) return;
    try {
      await putDraftRecord({
        id: 'draft-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
        files: [file],
        caption: caption.slice(0, 1000),
        createdAt: Date.now(),
        selectedSong,
        coverBlob,
      });
      await reloadDrafts();
      setStage('drafts');
      setLocalError('');
    } catch {
      setLocalError('Draft storage is unavailable. Check device storage and try again.');
    }
  };

  const openDraft = (draft: ReelDraft) => {
    preserveDraftCoverRef.current = Boolean(draft.coverBlob);
    setFile(draft.files?.[0] || null);
    setCaption(draft.caption || '');
    setSelectedSong(draft.selectedSong || null);
    setCoverNotice(draft.coverBlob ? 'Cover updated' : '');
    if (draft.coverBlob) replaceCoverPreview(draft.coverBlob);
    setStage('preview');
    setLocalError('');
  };

  const removeDraft = async (id: string) => {
    try {
      await deleteDraftRecord(id);
      await reloadDrafts();
    } catch {
      setLocalError('Could not delete this draft.');
    }
  };

  const chooseMusic = (song: SongTrack) => {
    setSelectedSong(song);
    playSongForSource(song, CREATOR_AUDIO_KEY, true);
    if (previewVideoRef.current) previewVideoRef.current.muted = true;
  };

  const removeMusic = () => {
    pauseSongPlayback(CREATOR_AUDIO_KEY);
    setSelectedSong(null);
  };

  const handleCoverSeeked = () => {
    const video = coverVideoRef.current;
    if (!video) return;
    setCoverTime(video.currentTime || 0);
    void captureVideoFrame(video).then(replaceCoverPreview).catch(() => {});
  };

  const saveCoverSelection = async () => {
    const video = coverVideoRef.current;
    if (!video || coverSaving) return;
    setCoverSaving(true);
    setCoverNotice('Updating image…');
    try {
      const frame = await captureVideoFrame(video);
      replaceCoverPreview(frame);
      setCoverNotice('Cover updated');
      setStage('share');
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Could not update the cover.');
    } finally {
      setCoverSaving(false);
    }
  };

  const publish = () => {
    if (!file || uploading) return;
    if (file.size > MAX_REEL_BYTES) {
      setLocalError('This video is over the 20 MB upload limit.');
      return;
    }
    const finalCaption = attachSongToCaption(caption, selectedSong, 1000);
    onPublish([file], finalCaption, coverBlob);
  };

  const closeOrBack = () => {
    if (uploading) return;
    if (stage === 'cover') setStage('share');
    else if (stage === 'share') setStage('preview');
    else if (stage === 'preview' || stage === 'drafts') setStage('picker');
    else onClose();
  };

  const pageTitle = stage === 'picker' ? 'New reel'
    : stage === 'drafts' ? 'Drafts'
    : stage === 'preview' ? 'Preview'
    : stage === 'cover' ? 'Edit cover'
    : 'Share Reel';

  return (
    <>
      <div className={'fr-create-flow ' + (stage === 'picker' || stage === 'preview' || stage === 'cover' ? 'is-immersive' : 'is-form')} role="dialog" aria-modal="true" aria-label="Create a Reel">
        <header className={'fr-create-header ' + (stage === 'picker' ? 'is-picker' : 'is-pushed')}>
          <button type="button" className="fr-create-header-action" onClick={closeOrBack} aria-label={stage === 'picker' ? 'Close creator' : 'Go back'} disabled={uploading}>
            <CreatorIcon name={stage === 'picker' ? 'close' : 'back'} size={22} />
          </button>
          <strong>{pageTitle}</strong>
          {stage === 'cover' ? (
            <button type="button" className="fr-create-header-action fr-create-cover-confirm" onClick={() => void saveCoverSelection()} disabled={coverSaving || uploading} aria-label="Confirm cover">
              {coverSaving ? <span className="fr-create-saving-dot" /> : <CreatorIcon name="check" size={22} />}
            </button>
          ) : stage === 'picker' ? (
            <span className="fr-create-step"> </span>
          ) : stage === 'share' ? (
            <span className="fr-create-step">PUBLISH</span>
          ) : (
            <span className="fr-create-step" />
          )}
        </header>

        <input ref={fileInputRef} type="file" accept="video/mp4,.mp4" onChange={handleFileSelection} hidden />

        {stage === 'picker' && (
          <div className="fr-create-picker fr-create-scroll fr-create-picker-clean">
            <button type="button" className="fr-create-picker-drafts" onClick={() => { void reloadDrafts(); setStage('drafts'); }}>
              <CreatorIcon name="drafts" size={20} />
              <span>Drafts</span>
              <b>{drafts.length}</b>
            </button>
            <button type="button" className="fr-create-choose-video" onClick={() => fileInputRef.current?.click()}>
              <span><CreatorIcon name="video" size={28} /></span>
              <strong>Choose a video</strong>
              <small>Select an MP4 from your device · up to 20 MB</small>
            </button>
            {localError && <div className="fr-create-error">{localError}</div>}
          </div>
        )}

        {stage === 'drafts' && (
          <div className="fr-create-scroll fr-create-list-page">
            {!draftsReady ? (
              <div className="fr-create-empty"><CreatorIcon name="drafts" size={32} /><strong>Draft storage unavailable</strong><span>This browser could not access local draft storage.</span></div>
            ) : drafts.length === 0 ? (
              <div className="fr-create-empty"><CreatorIcon name="drafts" size={34} /><strong>No saved drafts yet</strong><span>Save a Reel before publishing and it will appear here.</span></div>
            ) : drafts.map((draft) => (
              <article className="fr-create-draft-card" key={draft.id}>
                <div className="fr-create-draft-thumb">
                  <CreatorIcon name="video" size={24} />
                </div>
                <div className="fr-create-draft-info">
                  <strong>{draft.files?.[0]?.name || 'Reel draft'}</strong>
                  <span>{new Date(draft.createdAt).toLocaleString()} · {draft.caption || 'No caption yet'}</span>
                </div>
                <button type="button" onClick={() => openDraft(draft)}>Open</button>
                <button type="button" className="fr-create-icon-button" onClick={() => void removeDraft(draft.id)} aria-label="Delete draft"><CreatorIcon name="trash" size={17} /></button>
              </article>
            ))}
          </div>
        )}

        {stage === 'preview' && (
          <div className="fr-create-preview-stage fr-create-preview-full">
            <div className="fr-create-preview-wrap fr-create-preview-viewport">
              {previewUrl ? (
                <video
                  ref={previewVideoRef}
                  className="fr-create-preview-video"
                  src={previewUrl}
                  poster={coverPreviewUrl || undefined}
                  muted={Boolean(selectedSong)}
                  playsInline
                  autoPlay
                  loop
                  preload="auto"
                  onPlay={() => setVideoPlaying(true)}
                  onPause={() => setVideoPlaying(false)}
                  onClick={(event) => {
                    const video = event.currentTarget;
                    if (video.paused) void video.play().catch(() => {});
                    else video.pause();
                  }}
                />
              ) : (
                <div className="fr-create-preview-empty"><CreatorIcon name="video" size={34} /><span>Select a video to preview</span></div>
              )}
              {previewUrl && !videoPlaying && (
                <button type="button" className="fr-create-preview-play" onClick={() => void previewVideoRef.current?.play().catch(() => {})} aria-label="Play video">
                  <CreatorIcon name="play" size={27} />
                </button>
              )}
            </div>
            {selectedSong && (
              <div className="fr-create-selected-music">
                <span><CreatorIcon name="music" size={18} /></span>
                <div><strong>{selectedSong.title}</strong><small>{selectedSong.artist}</small></div>
                <button type="button" onClick={removeMusic} aria-label="Remove music"><CreatorIcon name="close" size={17} /></button>
              </div>
            )}
            {localError && <div className="fr-create-error">{localError}</div>}
            <footer className="fr-create-footer fr-create-preview-footer fr-create-preview-actions">
              <button type="button" className="fr-create-muted-cta fr-create-music-cta" onClick={() => setMusicPickerOpen(true)}>
                <CreatorIcon name="music" size={19} /> {selectedSong ? 'Change music' : 'Add music'}
              </button>
              <button type="button" className="fr-create-primary-cta" disabled={!file} onClick={() => { setStage('share'); setLocalError(''); }}>
                Next <span>→</span>
              </button>
            </footer>
          </div>
        )}

        {stage === 'cover' && (
          <div className="fr-create-cover-stage">
            <div className="fr-create-cover-viewport">
              {previewUrl && (
                <video
                  ref={coverVideoRef}
                  src={previewUrl}
                  poster={coverPreviewUrl || undefined}
                  muted
                  playsInline
                  preload="auto"
                  onLoadedMetadata={(event) => {
                    const duration = Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0;
                    setCoverDuration(duration);
                    const nextTime = Math.min(0.1, Math.max(0, duration));
                    setCoverTime(nextTime);
                    try { event.currentTarget.currentTime = nextTime; } catch { /* wait for loaded data */ }
                  }}
                  onSeeked={handleCoverSeeked}
                />
              )}
            </div>
            <div className="fr-create-cover-controls">
              <div className="fr-create-cover-times"><span>Choose a frame</span><b>{formatDuration(coverTime)} / {formatDuration(coverDuration)}</b></div>
              <input
                type="range"
                min="0"
                max={Math.max(coverDuration, 0.1)}
                step="0.05"
                value={Math.min(coverTime, coverDuration || 0)}
                onChange={(event) => {
                  const nextTime = Number(event.currentTarget.value);
                  setCoverTime(nextTime);
                  if (coverVideoRef.current) {
                    try { coverVideoRef.current.currentTime = nextTime; } catch { /* wait for metadata */ }
                  }
                }}
                aria-label="Choose cover frame"
              />
              <div className="fr-create-cover-preview-row">
                {coverPreviewUrl && <img src={coverPreviewUrl} alt="Selected Reel cover" />}
                <div><strong>{coverNotice || 'Drag the timeline to choose a cover'}</strong><small>The frame updates as you move through the video.</small></div>
              </div>
              {localError && <div className="fr-create-error">{localError}</div>}
            </div>
          </div>
        )}

        {stage === 'share' && (
          <div className="fr-create-share-page fr-create-share-clean">
            <div className="fr-create-share-scroll">
              <section className="fr-create-section fr-create-share-top">
                <div className="fr-create-cover-block">
                  <button type="button" className="fr-create-cover-card fr-create-cover-card-clean" onClick={() => { setCoverNotice(''); setStage('cover'); }}>
                    {coverPreviewUrl ? <img src={coverPreviewUrl} alt="Selected Reel cover" /> : <span className="fr-create-cover-fallback"><CreatorIcon name="video" size={24} /></span>}
                    <span className="fr-create-cover-edit-label">Edit cover</span>
                  </button>
                  <div className="fr-create-cover-copy"><strong>Reel cover</strong><small>{coverNotice || 'Your first video frame is selected automatically.'}</small></div>
                </div>
                <label className="fr-create-caption-label" htmlFor="fr-create-caption">Write a caption</label>
                <textarea id="fr-create-caption" value={caption} onChange={(event) => setCaption(event.target.value.slice(0, 1000))} maxLength={1000} placeholder="Write a caption and add hashtags…" rows={5} />
                <div className="fr-create-caption-count">{caption.length}/1000</div>
              </section>

              {selectedSong && (
                <section className="fr-create-section fr-create-music-summary">
                  <div className="fr-create-section-title">Music added</div>
                  <div className="fr-create-selected-music">
                    <span><CreatorIcon name="music" size={18} /></span>
                    <div><strong>{selectedSong.title}</strong><small>{selectedSong.artist}</small></div>
                    <button type="button" onClick={() => setStage('preview')}>Change</button>
                  </div>
                </section>
              )}

              <section className="fr-create-section fr-create-share-status">
                <div className="fr-create-section-title">Publishing</div>
                <div className="fr-create-publish-row"><span>Audience</span><strong>Public</strong></div>
                <div className="fr-create-storage"><span className={storageReady ? 'is-ready' : ''} />{storageReady === null ? 'Checking video storage…' : storageReady ? 'Video storage connected' : 'Storage connection unavailable'}</div>
              </section>
              {localError && <div className="fr-create-error">{localError}</div>}
              {uploadError && <div className="fr-create-error">{uploadError}</div>}
            </div>
            <footer className="fr-create-footer fr-create-share-footer">
              <button type="button" className="fr-create-muted-cta" onClick={() => void saveDraft()} disabled={uploading || !file}>Save draft</button>
              <button type="button" className="fr-create-primary-cta" onClick={publish} disabled={!file || uploading}>
                {uploading ? 'Uploading ' + uploadProgress + '%' : 'Share Reel'}
              </button>
            </footer>
            {uploading && <div className="fr-create-upload-progress"><span style={{ width: uploadProgress + '%' }} /></div>}
          </div>
        )}
      </div>

      <MusicPickerModal
        open={musicPickerOpen}
        onClose={() => setMusicPickerOpen(false)}
        onSelect={chooseMusic}
      />
    </>
  );
};
