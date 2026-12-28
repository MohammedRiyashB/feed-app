import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { firestoreDb } from '../firebase';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { ReelsIcon } from './Icons';
import { PageHeader } from './NavigationShell';

const REELS_API_BASE = 'https://feed-akol.onrender.com';
const MAX_REEL_BYTES = 20 * 1024 * 1024;

interface ReelRecord {
  id: string;
  ownerId: string;
  ownerUsername: string;
  ownerName: string;
  ownerAvatar: string;
  caption: string;
  createdAtMs: number;
  telegramFileId: string;
  sizeBytes: number;
  durationSeconds: number;
  width: number;
  height: number;
}

interface ReelCardProps {
  reel: ReelRecord;
  authUser: { getIdToken: () => Promise<string> };
  currentUserId: string;
  onDelete: (reelId: string) => void;
}

const ReelCard: React.FC<ReelCardProps> = ({ reel, authUser, currentUserId, onDelete }) => {
  const [videoUrl, setVideoUrl] = useState('');
  const [videoError, setVideoError] = useState('');

  useEffect(() => {
    let active = true;
    const loadPlayback = async () => {
      try {
        const token = await authUser.getIdToken();
        const response = await fetch(
          REELS_API_BASE + '/api/reels/' + encodeURIComponent(reel.id) + '/playback',
          {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token },
          }
        );
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Unable to prepare video playback.');
        if (active) setVideoUrl(REELS_API_BASE + result.url);
      } catch (error) {
        if (active) {
          setVideoError(error instanceof Error ? error.message : 'Video could not be loaded.');
        }
      }
    };
    void loadPlayback();
    return () => {
      active = false;
    };
  }, [authUser, reel.id]);

  const dateLabel = Number.isFinite(reel.createdAtMs)
    ? new Date(reel.createdAtMs).toLocaleDateString()
    : '';
  const sizeLabel = (reel.sizeBytes / (1024 * 1024)).toFixed(1) + ' MB';

  return (
    <article
      style={{
        minWidth: 0,
        borderRadius: 19,
        overflow: 'hidden',
        border: '1px solid var(--ig-border)',
        background: 'var(--ig-card, var(--ig-bg))',
      }}
    >
      <div style={{ position: 'relative', width: '100%', aspectRatio: '9 / 16', background: '#090909' }}>
        {videoUrl ? (
          <video
            src={videoUrl}
            controls
            playsInline
            preload="metadata"
            style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#090909' }}
          />
        ) : (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              padding: 18,
              color: '#fff',
              textAlign: 'center',
            }}
          >
            <div>
              <ReelsIcon size={30} />
              <div style={{ marginTop: 10, fontSize: 12, opacity: 0.8 }}>
                {videoError || 'Preparing video…'}
              </div>
            </div>
          </div>
        )}
      </div>
      <div style={{ padding: 13 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
          {reel.ownerAvatar ? (
            <img
              src={reel.ownerAvatar}
              alt=""
              style={{ width: 31, height: 31, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
            />
          ) : (
            <div
              style={{
                width: 31,
                height: 31,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                background: 'rgba(118,86,232,.18)',
                color: '#a58cf5',
                fontWeight: 800,
                flexShrink: 0,
              }}
            >
              {(reel.ownerName || 'F').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 750, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {reel.ownerName || 'FEED user'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--ig-muted, #8b8b96)' }}>
              @{reel.ownerUsername || 'user'} · {dateLabel}
            </div>
          </div>
          {reel.ownerId === currentUserId && (
            <button
              type="button"
              onClick={() => onDelete(reel.id)}
              aria-label="Delete Reel"
              title="Delete Reel"
              style={{
                padding: '7px 9px',
                borderRadius: 9,
                color: '#ff6d78',
                background: 'rgba(255,80,100,.10)',
                fontSize: 11,
                fontWeight: 750,
              }}
            >
              Delete
            </button>
          )}
        </div>
        {reel.caption && (
          <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {reel.caption}
          </p>
        )}
        <div style={{ marginTop: 8, fontSize: 10, color: 'var(--ig-muted, #8b8b96)' }}>
          {sizeLabel}{reel.durationSeconds ? ' · ' + reel.durationSeconds + ' sec' : ''}
        </div>
      </div>
    </article>
  );
};

export const ReelsBetaPage: React.FC = () => {
  const { currentUser, authUser, authReady, showToast } = useInstagram();
  const { navigate } = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [reels, setReels] = useState<ReelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [videoWidth, setVideoWidth] = useState(0);
  const [videoHeight, setVideoHeight] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [storageReady, setStorageReady] = useState<boolean | null>(null);

  const loadReels = useCallback(async () => {
    if (!authUser) {
      setReels([]);
      setLoading(false);
      return;
    }
    setRefreshing(true);
    try {
      const result = await getDocs(
        query(
          collection(firestoreDb, 'reels'),
          where('visibility', '==', 'public'),
          limit(50)
        )
      );
      const records = result.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<ReelRecord, 'id'>),
      }));
      records.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      setReels(records);
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load Reels.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authUser]);

  useEffect(() => {
    if (!authReady) return;
    if (!authUser) {
      setLoading(false);
      return;
    }
    void loadReels();
  }, [authReady, authUser, loadReels]);

  useEffect(() => {
    let active = true;
    fetch(REELS_API_BASE + '/api/reels/status')
      .then((response) => response.json())
      .then((result) => {
        if (active) setStorageReady(Boolean(result.ready && result.channelReady));
      })
      .catch(() => {
        if (active) setStorageReady(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      setDurationSeconds(0);
      setVideoWidth(0);
      setVideoHeight(0);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const chooseVideo = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.mp4') && file.type !== 'video/mp4') {
      setError('Choose an MP4 video. Other formats are not accepted yet.');
      return;
    }
    if (file.size > MAX_REEL_BYTES) {
      setError('This video is ' + (file.size / (1024 * 1024)).toFixed(1) + ' MB. The current Telegram playback limit is 20 MB.');
      return;
    }
    setError('');
    setSelectedFile(file);
  };

  const uploadReel = async () => {
    if (!authUser || !selectedFile || uploading) return;
    if (selectedFile.size > MAX_REEL_BYTES) {
      setError('Reels are limited to 20 MB.');
      return;
    }
    setUploading(true);
    setUploadProgress(0);
    setError('');
    try {
      const idToken = await authUser.getIdToken();
      const avatar =
        currentUser.avatar &&
        /^https?:\/\//i.test(currentUser.avatar) &&
        currentUser.avatar.length <= 1200
          ? currentUser.avatar
          : '';
      const response = await new Promise<{ ok: boolean; status: number; body: any }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', REELS_API_BASE + '/api/reels/upload');
        xhr.setRequestHeader('Authorization', 'Bearer ' + idToken);
        xhr.setRequestHeader('Content-Type', 'video/mp4');
        xhr.setRequestHeader('X-Reel-Caption', encodeURIComponent(caption.slice(0, 1000)));
        xhr.setRequestHeader('X-Owner-Username', encodeURIComponent(currentUser.username || 'user'));
        xhr.setRequestHeader('X-Owner-Name', encodeURIComponent(currentUser.fullName || currentUser.username || 'FEED user'));
        xhr.setRequestHeader('X-Owner-Avatar', encodeURIComponent(avatar));
        xhr.setRequestHeader('X-Reel-Duration', String(durationSeconds));
        xhr.setRequestHeader('X-Reel-Width', String(videoWidth));
        xhr.setRequestHeader('X-Reel-Height', String(videoHeight));
        xhr.timeout = 180000;
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) setUploadProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
        };
        xhr.onload = () => {
          let body: any = {};
          try {
            body = JSON.parse(xhr.responseText || '{}');
          } catch {
            body = {};
          }
          resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, body });
        };
        xhr.onerror = () => reject(new Error('Network error while uploading. Check your connection and retry.'));
        xhr.ontimeout = () => reject(new Error('Upload timed out. Retry with a smaller MP4.'));
        xhr.onabort = () => reject(new Error('Upload cancelled.'));
        xhr.send(selectedFile);
      });

      if (!response.ok) {
        throw new Error(response.body.error || ('Upload failed (' + response.status + ').'));
      }

      setUploadProgress(100);
      setSelectedFile(null);
      setCaption('');
      setComposerOpen(false);
      await loadReels();
      showToast('Your Reel is live.');
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Reel upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const deleteReel = async (reelId: string) => {
    if (!authUser || !window.confirm('Delete this Reel and its Telegram storage message?')) return;
    setError('');
    try {
      const token = await authUser.getIdToken();
      const response = await fetch(REELS_API_BASE + '/api/reels/' + encodeURIComponent(reelId), {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + token },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not delete Reel.');
      setReels((items) => items.filter((item) => item.id !== reelId));
      showToast('Reel deleted.');
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete Reel.');
    }
  };

  return (
    <div style={{ width: '100%', maxWidth: 1100, margin: '0 auto', padding: '0 18px 44px' }}>
      <PageHeader
        title="Reels"
        right={
          <button
            type="button"
            onClick={() => setComposerOpen((value) => !value)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '9px 13px',
              borderRadius: 999,
              color: '#fff',
              background: '#7656e8',
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            <span style={{ fontSize: 17, lineHeight: 1 }}>＋</span> Create Reel
          </button>
        }
      />

      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 9, margin: '12px 0 20px' }}>
        <span
          style={{
            padding: '5px 9px',
            borderRadius: 999,
            color: '#a58cf5',
            background: 'rgba(118,86,232,.14)',
            fontSize: 10,
            fontWeight: 850,
            letterSpacing: '.06em',
          }}
        >
          BETA
        </span>
        <span style={{ fontSize: 12, color: 'var(--ig-muted, #8b8b96)' }}>
          Reels only · video storage is separate from posts and stories
        </span>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: storageReady ? '#25b982' : '#d59c45' }}>
          {storageReady === null ? 'Checking storage…' : storageReady ? 'Telegram storage connected' : 'Storage connection unavailable'}
        </span>
      </div>

      {!authReady ? (
        <div style={{ padding: 30, textAlign: 'center', color: 'var(--ig-muted, #8b8b96)' }}>Loading account…</div>
      ) : !authUser ? (
        <section style={{ padding: 28, borderRadius: 20, border: '1px solid var(--ig-border)', textAlign: 'center' }}>
          <ReelsIcon size={36} />
          <h2 style={{ margin: '12px 0 6px', fontSize: 19 }}>Sign in to view Reels</h2>
          <p style={{ color: 'var(--ig-muted, #8b8b96)', fontSize: 13 }}>Sign in to FEED to browse and publish public Reels.</p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            style={{ marginTop: 12, padding: '10px 17px', borderRadius: 999, color: '#fff', background: '#7656e8', fontWeight: 800 }}
          >
            Sign in
          </button>
        </section>
      ) : (
        <>
          {composerOpen && (
            <section
              style={{
                marginBottom: 22,
                padding: 17,
                borderRadius: 20,
                border: '1px solid var(--ig-border)',
                background: 'var(--ig-card, var(--ig-bg))',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Create a Reel</h2>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--ig-muted, #8b8b96)' }}>
                    MP4 · up to 20 MB · public
                  </p>
                </div>
                <button type="button" onClick={() => setComposerOpen(false)} style={{ padding: 7, fontSize: 20, color: 'var(--ig-muted, #8b8b96)' }} aria-label="Close uploader">×</button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,.mp4"
                onChange={chooseVideo}
                style={{ display: 'none' }}
              />

              {!selectedFile ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    width: '100%',
                    minHeight: 150,
                    marginTop: 15,
                    borderRadius: 16,
                    border: '1.5px dashed var(--ig-border)',
                    background: 'rgba(118,86,232,.06)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 9,
                    color: 'var(--ig-text)',
                  }}
                >
                  <ReelsIcon size={32} />
                  <strong style={{ fontSize: 14 }}>Choose an MP4 video</strong>
                  <span style={{ fontSize: 11, color: 'var(--ig-muted, #8b8b96)' }}>Select a video from your phone</span>
                </button>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, 180px) minmax(0, 1fr)', gap: 14, alignItems: 'start', marginTop: 15 }}>
                  <video
                    src={previewUrl}
                    controls
                    playsInline
                    onLoadedMetadata={(event) => {
                      setDurationSeconds(Math.max(0, Math.round(event.currentTarget.duration || 0)));
                      setVideoWidth(event.currentTarget.videoWidth || 0);
                      setVideoHeight(event.currentTarget.videoHeight || 0);
                    }}
                    style={{ width: '100%', maxHeight: 260, aspectRatio: '9 / 16', objectFit: 'contain', borderRadius: 12, background: '#090909' }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 750, overflowWrap: 'anywhere' }}>{selectedFile.name}</div>
                    <div style={{ marginTop: 5, fontSize: 11, color: 'var(--ig-muted, #8b8b96)' }}>
                      {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                      {durationSeconds ? ' · ' + durationSeconds + ' sec' : ''}
                      {videoWidth && videoHeight ? ' · ' + videoWidth + '×' + videoHeight : ''}
                    </div>
                    <textarea
                      value={caption}
                      onChange={(event) => setCaption(event.target.value.slice(0, 1000))}
                      maxLength={1000}
                      rows={4}
                      placeholder="Write a caption…"
                      style={{
                        width: '100%',
                        resize: 'vertical',
                        marginTop: 13,
                        padding: 11,
                        borderRadius: 12,
                        border: '1px solid var(--ig-border)',
                        background: 'var(--ig-bg)',
                        color: 'var(--ig-text)',
                        fontSize: 13,
                        outline: 'none',
                      }}
                    />
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => setSelectedFile(null)}
                        style={{ padding: '9px 13px', borderRadius: 999, border: '1px solid var(--ig-border)', fontSize: 12, fontWeight: 700 }}
                      >
                        Change video
                      </button>
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => void uploadReel()}
                        style={{ padding: '9px 16px', borderRadius: 999, color: '#fff', background: uploading ? '#7969b5' : '#7656e8', fontSize: 12, fontWeight: 850, opacity: uploading ? 0.75 : 1 }}
                      >
                        {uploading ? 'Uploading ' + uploadProgress + '%' : 'Share Reel'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {uploading && (
                <div style={{ marginTop: 14, height: 5, borderRadius: 99, background: 'rgba(118,86,232,.15)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: uploadProgress + '%', borderRadius: 99, background: '#8f72f1', transition: 'width .15s linear' }} />
                </div>
              )}
              <p style={{ margin: '12px 0 0', fontSize: 11, lineHeight: 1.5, color: 'var(--ig-muted, #8b8b96)' }}>
                Uploads are stored only in the private FEED MEDIA STORAGE Telegram channel. Keep this MP4 at or below 20 MB for in-app playback.
              </p>
            </section>
          )}

          {error && (
            <div role="alert" style={{ marginBottom: 16, padding: '11px 13px', borderRadius: 12, background: 'rgba(230,70,85,.10)', color: '#e46c78', fontSize: 12 }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 13 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Latest Reels</h2>
            <button
              type="button"
              onClick={() => void loadReels()}
              disabled={refreshing}
              style={{ padding: '7px 10px', borderRadius: 999, border: '1px solid var(--ig-border)', fontSize: 11, fontWeight: 700 }}
            >
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>

          {loading ? (
            <div style={{ padding: 30, textAlign: 'center', color: 'var(--ig-muted, #8b8b96)' }}>Loading Reels…</div>
          ) : reels.length === 0 ? (
            <section style={{ padding: '42px 20px', borderRadius: 20, border: '1px solid var(--ig-border)', textAlign: 'center' }}>
              <ReelsIcon size={42} />
              <h3 style={{ margin: '12px 0 5px', fontSize: 18 }}>Your Reels feed starts here</h3>
              <p style={{ maxWidth: 390, margin: '0 auto', fontSize: 12, lineHeight: 1.6, color: 'var(--ig-muted, #8b8b96)' }}>
                Publish the first short video. It will appear here for everyone signed in to FEED.
              </p>
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                style={{ marginTop: 15, padding: '10px 16px', borderRadius: 999, color: '#fff', background: '#7656e8', fontSize: 12, fontWeight: 800 }}
              >
                Create first Reel
              </button>
            </section>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 235px), 1fr))', gap: 15, alignItems: 'start' }}>
              {reels.map((reel) => (
                <ReelCard
                  key={reel.id}
                  reel={reel}
                  authUser={authUser}
                  currentUserId={currentUser.id}
                  onDelete={deleteReel}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
