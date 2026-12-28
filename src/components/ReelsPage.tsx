import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { getAlgorithmSeed, rankPostsInstagramStyle } from '../services/feedAlgorithm';
import { checkDistributedReelsNetwork, uploadReelToDistributedNetwork, type ReelsNetworkStatus } from '../services/reelsStorage';
import type { Post } from '../types/instagram';

type ReelTab = 'for-you' | 'following';

const ReelMark: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.8" />
    <path d="M10 8.2 16 12l-6 3.8V8.2Z" fill="currentColor" />
    <path d="M8 3 12 8M15 3l4 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const buildEnv = import.meta.env as unknown as Record<string, string | undefined>;

function getPlaybackCandidates(source: string): string[] {
  const cid = source.match(/\/ipfs\/([^/?#]+)/)?.[1];
  if (!cid) return [source];
  const configured = String(buildEnv.VITE_FEED_REELS_GATEWAYS || '')
    .split(',')
    .map((value) => value.trim().replace(/\/+$/, ''))
    .filter((value) => /^https:\/\//i.test(value));
  return [...new Set([source, ...configured.map((base) => base + '/' + cid)])];
}

const ReelCard: React.FC<{ post: Post; scrollRoot: HTMLDivElement | null }> = ({ post, scrollRoot }) => {
  const { db, currentUser, toggleLikePost, toggleSavePost, toggleFollow, isFollowing, openProfile, setModal } = useInstagram();
  const media = post.media.find((item) => item.type === 'video');
  const author = db.users.find((user) => user.id === post.userId);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [sourceIndex, setSourceIndex] = useState(0);
  const playbackCandidates = useMemo(() => getPlaybackCandidates(media?.src || ''), [media?.src]);
  const [playing, setPlaying] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const liked = post.likedByIds.includes(currentUser.id);
  const saved = post.savedByUserIds.includes(currentUser.id);
  const following = isFollowing(post.userId);

  useEffect(() => { setSourceIndex(0); }, [media?.src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.62);
      if (visible) void video.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      else { video.pause(); setPlaying(false); }
    }, { root: scrollRoot, threshold: [0, 0.35, 0.62, 0.9] });
    observer.observe(video);
    return () => observer.disconnect();
  }, [scrollRoot, media?.src, sourceIndex]);

  useEffect(() => { if (videoRef.current) videoRef.current.muted = muted; }, [muted]);
  if (!media) return null;

  return (
    <article className="feed-reel-card" data-reel-id={post.id}>
      <video ref={videoRef} className="feed-reel-video" src={playbackCandidates[sourceIndex] || media.src} playsInline loop muted={muted} preload="metadata"
        onError={() => {
          if (sourceIndex + 1 < playbackCandidates.length) setSourceIndex((index) => index + 1);
          else setPlaying(false);
        }}
        onClick={() => {
          const video = videoRef.current;
          if (!video) return;
          if (video.paused) void video.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
          else { video.pause(); setPlaying(false); }
        }}
      />
      {!playing && <button type="button" className="feed-reel-center-play" aria-label="Play Reel" onClick={() => {
        void videoRef.current?.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      }}><span>▶</span></button>}
      <div className="feed-reel-shade" />
      <div className="feed-reel-topline">
        <span className="feed-reel-beta-chip">FEED REELS <small>BETA</small></span>
        <button type="button" className="feed-reel-sound" aria-label={muted ? 'Unmute Reel' : 'Mute Reel'} onClick={() => setMuted((value) => !value)}>{muted ? '♪×' : '♪'}</button>
      </div>
      <div className="feed-reel-bottom">
        <div className="feed-reel-author">
          <button type="button" className="feed-reel-author-main" onClick={() => openProfile(post.userId)}>
            <img src={author?.avatar || ''} alt="" /><strong>{author?.fullName || post.userId}</strong>
            {author?.verified && <span className="feed-reel-verified">✓</span>}
          </button>
          {post.userId !== currentUser.id && !following && <button type="button" className="feed-reel-follow" onClick={() => toggleFollow(post.userId)}>Follow</button>}
        </div>
        {post.caption && <button type="button" className={'feed-reel-caption ' + (expanded ? 'is-expanded' : '')} onClick={() => setExpanded((value) => !value)}>{post.caption}</button>}
        {post.topic && <span className="feed-reel-topic">#{post.topic.replace(/^#/, '')}</span>}
      </div>
      <div className="feed-reel-actions" aria-label="Reel actions">
        <button type="button" aria-label={liked ? 'Unlike Reel' : 'Like Reel'} onClick={() => toggleLikePost(post.id)}><span className={liked ? 'is-liked' : ''}>{liked ? '♥' : '♡'}</span><small>{post.likedByIds.length}</small></button>
        <button type="button" aria-label="Comments" onClick={() => setModal({ type: 'post', postId: post.id })}><span>▢</span><small>{post.comments.length}</small></button>
        <button type="button" aria-label="Share Reel" onClick={() => setModal({ type: 'share', postId: post.id })}><span>➤</span><small>Share</small></button>
        <button type="button" aria-label={saved ? 'Unsave Reel' : 'Save Reel'} onClick={() => toggleSavePost(post.id)}><span>{saved ? '▣' : '▢'}</span><small>{saved ? 'Saved' : 'Save'}</small></button>
      </div>
    </article>
  );
};

export const ReelsPage: React.FC = () => {
  const { db, currentUser, isFollowing } = useInstagram();
  const { navigate } = useRouter();
  const [tab, setTab] = useState<ReelTab>('for-you');
  const [seed] = useState(() => getAlgorithmSeed());
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const reels = useMemo(() => {
    const videos = db.posts.filter((post) => post.category.toLowerCase() === 'reels' && post.media.some((item) => item.type === 'video'));
    const selected = tab === 'following' ? videos.filter((post) => isFollowing(post.userId)) : videos;
    return rankPostsInstagramStyle(selected, { seed, currentUserId: currentUser.id, isFollowing, mode: 'media' });
  }, [db.posts, tab, seed, currentUser.id, isFollowing]);
  useEffect(() => { setScrollRoot(scrollRef.current); }, []);

  return (
    <section className="feed-reels-page" aria-label="Feed Reels">
      <header className="feed-reels-header">
        <div className="feed-reels-title"><ReelMark size={25} /><strong>Reels</strong><span className="feed-reel-beta-label">BETA</span></div>
        <div className="feed-reels-tabs" role="tablist" aria-label="Reel feed">
          <button type="button" role="tab" aria-selected={tab === 'for-you'} className={tab === 'for-you' ? 'is-active' : ''} onClick={() => { setTab('for-you'); scrollRef.current?.scrollTo({ top: 0 }); }}>For you</button>
          <button type="button" role="tab" aria-selected={tab === 'following'} className={tab === 'following' ? 'is-active' : ''} onClick={() => { setTab('following'); scrollRef.current?.scrollTo({ top: 0 }); }}>Following</button>
        </div>
        <button type="button" className="feed-reels-create-link" onClick={() => navigate('/reels/create')}>＋ <span>Create</span></button>
      </header>
      {reels.length === 0 ? (
        <div className="feed-reels-empty">
          <span className="feed-reels-empty-icon"><ReelMark size={36} /></span>
          <h1>{tab === 'following' ? 'No Reels from people you follow yet' : 'Your Reels feed starts here'}</h1>
          <p>Upload a vertical video in Reel Studio. Once durable storage is connected, it can play even when the creator is offline.</p>
          <button type="button" className="feed-reels-primary" onClick={() => navigate('/reels/create')}>Create a Reel <span>→</span></button>
          <span className="feed-reels-beta-note">A new FEED feature · Beta</span>
        </div>
      ) : (
        <div className="feed-reels-scroll no-scrollbar" ref={scrollRef}>{reels.map((post) => <ReelCard key={post.id} post={post} scrollRoot={scrollRoot} />)}</div>
      )}
    </section>
  );
};

export const ReelStudioPage: React.FC = () => {
  const { createPost, currentUser, showToast } = useInstagram();
  const { navigate, goBack } = useRouter();
  const pickerRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [duration, setDuration] = useState(0);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [network, setNetwork] = useState<ReelsNetworkStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    void checkDistributedReelsNetwork().then((status) => { if (alive) setNetwork(status); }).finally(() => { if (alive) setChecking(false); });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (!file) { setPreviewUrl(''); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const is4K = dimensions.width >= 3840 || dimensions.height >= 2160;
  const canPublish = Boolean(file && network?.canAcceptUploads && !uploading && !checking);
  const chooseFile = (next: File | undefined) => {
    if (!next) return;
    if (!next.type.startsWith('video/')) { setError('Choose a video file to create a Reel.'); return; }
    setError(''); setDimensions({ width: 0, height: 0 }); setDuration(0); setFile(next);
  };

  const handlePublish = async () => {
    if (!file || !canPublish) return;
    setError(''); setUploading(true); setProgress(0);
    try {
      const stored = await uploadReelToDistributedNetwork(file, setProgress);
      const postId = await createPost({
        kind: 'post', images: [stored.playbackUrl], mediaType: 'video', aspect: '4/5',
        filter: 'normal', brightness: 1, contrast: 1, saturate: 1, caption: caption.trim(),
        topic: '', location: '', category: 'Reels', commentsDisabled: false,
      });
      if (!postId) throw new Error('The video was stored, but FEED could not publish its Reel record. Please retry.');
      showToast('Your Reel is now public');
      navigate('/reels', { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Reel upload failed.';
      setError(message); showToast(message);
    } finally { setUploading(false); }
  };

  const refreshNetwork = async () => {
    setChecking(true);
    try { setNetwork(await checkDistributedReelsNetwork()); }
    finally { setChecking(false); }
  };

  return (
    <section className="feed-reel-studio">
      <header className="feed-reel-studio-header">
        <button type="button" aria-label="Go back" onClick={() => goBack('/reels')}>‹</button>
        <div><strong>Reel Studio</strong><span>BETA CREATOR</span></div>
        <button type="button" className="feed-reel-studio-drafts" onClick={() => navigate('/drafts')}>Drafts</button>
      </header>
      <div className="feed-reel-studio-layout">
        <div className="feed-reel-studio-preview">
          {previewUrl ? (
            <video src={previewUrl} controls playsInline onLoadedMetadata={(event) => {
              const video = event.currentTarget;
              setDimensions({ width: video.videoWidth, height: video.videoHeight });
              setDuration(Number.isFinite(video.duration) ? video.duration : 0);
            }} />
          ) : (
            <button type="button" className="feed-reel-dropzone" onClick={() => pickerRef.current?.click()}>
              <span><ReelMark size={38} /></span><strong>Select a video</strong>
              <small>Vertical video recommended · 4K source supported</small><em>Choose from device</em>
            </button>
          )}
          {file && <div className="feed-reel-file-meta">
            <span>{file.name}</span><span>{(file.size / (1024 * 1024)).toFixed(1)} MB</span>
            {dimensions.width > 0 && <span>{dimensions.width} × {dimensions.height}</span>}
            {is4K && <b>4K SOURCE</b>}
            {duration > 0 && <span>{Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, '0')}</span>}
            <button type="button" onClick={() => { setFile(null); setDimensions({ width: 0, height: 0 }); }}>Remove</button>
          </div>}
        </div>
        <div className="feed-reel-studio-panel">
          <div className="feed-reel-creator"><img src={currentUser.avatar} alt="" /><span><strong>{currentUser.fullName}</strong><small>@{currentUser.username}</small></span><b>PUBLIC</b></div>
          <label className="feed-reel-caption-label" htmlFor="feed-reel-caption">Caption</label>
          <textarea id="feed-reel-caption" value={caption} maxLength={2200} onChange={(event) => setCaption(event.target.value)} placeholder="Write a caption for your Reel…" />
          <div className="feed-reel-caption-count">{caption.length}/2200</div>
          <div className="feed-reel-storage-card">
            <div className="feed-reel-storage-heading"><span className="feed-reel-storage-pulse" /><strong>Distributed storage network</strong><button type="button" onClick={() => void refreshNetwork()} disabled={checking || uploading}>↻</button></div>
            <div className="feed-reel-network-status"><span className={network?.canAcceptUploads ? 'is-online' : 'is-offline'} /><strong>{checking ? 'Checking network…' : network?.canAcceptUploads ? 'Storage network ready' : 'Network not connected'}</strong></div>
            <p>{network?.canAcceptUploads
              ? network.onlineNodes + ' storage nodes online · at least ' + network.minReplicas + ' nodes are required before publishing. Your phone can go offline after upload.'
              : 'Reels cannot be published until independent storage nodes are connected and enough replicas are online. FEED will not save large videos in Firestore or silently use cloud storage.'}</p>
            <small>Target: 3 replicas · minimum 2 verified copies before public publishing</small>
          </div>
          {uploading && <div className="feed-reel-progress">
            <div><span>Uploading and verifying copies</span><b>{Math.round(progress)}%</b></div>
            <div className="feed-reel-progress-track"><i style={{ width: progress + '%' }} /></div>
            <small>Keep this screen open until the network confirms the replicas.</small>
          </div>}
          {error && <div className="feed-reel-error" role="alert">{error}</div>}
          <button type="button" className="feed-reel-publish" disabled={!canPublish} onClick={() => void handlePublish()}>
            {uploading ? 'Uploading Reel…' : checking ? 'Checking storage…' : network?.canAcceptUploads ? 'Share Reel' : 'Storage network required'}{!uploading && <span>→</span>}
          </button>
          <button type="button" className="feed-reel-change-video" onClick={() => pickerRef.current?.click()} disabled={uploading}>{file ? 'Choose another video' : 'Browse videos'}</button>
          <p className="feed-reel-publish-note">Public Reels are added to the Reels tab and the recommendation feed after storage verification. Uploading here does not create a 24-hour Story.</p>
        </div>
      </div>
      <input ref={pickerRef} type="file" accept="video/*" hidden onChange={(event) => chooseFile(event.target.files?.[0])} />
    </section>
  );
};
