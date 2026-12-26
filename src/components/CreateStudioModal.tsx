import React, { useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { compressImageFile } from '../services/instagramApi';
import type { AspectChoice, PhotoFilter, ReelMotionTheme } from '../types/instagram';
import { ChevronIcon, CloseIcon } from './Icons';

const CAMERA_ROLL = [
  { label: 'Tokyo Rain', src: '/images/post-tokyo-alley.jpg' },
  { label: 'Matcha Morning', src: '/images/post-matcha-latte.jpg' },
  { label: 'Big Sur Coast', src: '/images/post-coastal-cliff.jpg' },
  { label: 'Sourdough Table', src: '/images/post-sourdough-table.jpg' },
  { label: 'Ceramics Alcove', src: '/images/post-ceramics-studio.jpg' },
  { label: 'Synth Studio', src: '/images/post-synth-rack.jpg' },
  { label: 'Espresso & Figs', src: '/images/post-espresso-figs.jpg' },
  { label: 'Studio Window', src: '/images/post-studio-window.jpg' },
];

const FILTERS: { id: PhotoFilter; label: string }[] = [
  { id: 'normal', label: 'Original' },
  { id: 'clarendon', label: 'Clarendon' },
  { id: 'gingham', label: 'Gingham' },
  { id: 'moon', label: 'Moon' },
  { id: 'lark', label: 'Lark' },
  { id: 'reyes', label: 'Reyes' },
  { id: 'juno', label: 'Juno' },
  { id: 'slumber', label: 'Slumber' },
];

const REEL_THEMES: { id: ReelMotionTheme; label: string }[] = [
  { id: 'tokyo-rain', label: 'Tokyo Rain' },
  { id: 'coastal-swell', label: 'Coastal Mist' },
  { id: 'synth-pulse', label: 'Synth Waveform' },
  { id: 'matcha-steam', label: 'Sunlit Dust' },
];

export const CreateStudioModal: React.FC<{ initialMode?: 'post' | 'story' | 'reel' }> = ({
  initialMode = 'post',
}) => {
  const { currentUser, createPost, createStory, setModal } = useInstagram();

  const [mode, setMode] = useState<'post' | 'story' | 'reel'>(initialMode);
  const [selectedImages, setSelectedImages] = useState<string[]>([CAMERA_ROLL[0].src]);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [aspect, setAspect] = useState<AspectChoice>('4/5');
  const [filter, setFilter] = useState<PhotoFilter>('normal');
  const [brightness, setBrightness] = useState(1);
  const [contrast, setContrast] = useState(1);
  const [saturate, setSaturate] = useState(1);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('Photography');
  const [commentsDisabled, setCommentsDisabled] = useState(false);
  const [stickerText, setStickerText] = useState('');
  const [isCloseFriends, setIsCloseFriends] = useState(false);
  const [reelTheme, setReelTheme] = useState<ReelMotionTheme>('tokyo-rain');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    void Promise.all(files.slice(0, 5).map((file) => compressImageFile(file, 900, 0.8))).then(
      (urls) => {
        setSelectedImages(urls);
        setPreviewIdx(0);
      }
    );
  };

  const toggleCameraRollImage = (src: string) => {
    if (mode === 'story' || mode === 'reel') {
      setSelectedImages([src]);
      setPreviewIdx(0);
      return;
    }
    setSelectedImages((prev) => {
      if (prev.includes(src)) {
        if (prev.length === 1) return prev;
        const next = prev.filter((item) => item !== src);
        setPreviewIdx(0);
        return next;
      }
      return [...prev, src].slice(0, 5);
    });
  };

  const handlePublish = () => {
    if (selectedImages.length === 0) return;
    if (mode === 'story') {
      createStory({
        mediaSrc: selectedImages[0],
        caption,
        stickerText,
        filter,
        isCloseFriends,
      });
    } else {
      createPost({
        kind: mode === 'reel' ? 'reel' : selectedImages.length > 1 ? 'carousel' : 'post',
        images: selectedImages,
        aspect,
        filter,
        brightness,
        contrast,
        saturate,
        caption,
        location,
        category,
        commentsDisabled,
        reelTheme,
      });
    }
  };

  const activeImg = selectedImages[previewIdx] ?? selectedImages[0];
  const filterClass = filter !== 'normal' ? `ig-filter-${filter}` : '';
  const customFilterStyle =
    brightness !== 1 || contrast !== 1 || saturate !== 1
      ? `brightness(${brightness}) contrast(${contrast}) saturate(${saturate})`
      : undefined;

  return (
    <div
      className="ig-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Create new post"
      onClick={() => setModal({ type: 'none' })}
    >
      <button
        type="button"
        className="ig-modal-close-floating"
        aria-label="Close create dialog"
        onClick={() => setModal({ type: 'none' })}
      >
        <CloseIcon size={20} />
      </button>

      <div className="ig-create-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <div style={{ display: 'flex', gap: 6 }}>
            {(['post', 'story', 'reel'] as const).map((m) => (
              <button
                key={m}
                id={`create-mode-${m}`}
                type="button"
                className={`ig-chip ${mode === m ? 'is-active' : ''}`}
                style={{ padding: '4px 12px', textTransform: 'capitalize' }}
                onClick={() => {
                  setMode(m);
                  if (m !== 'post' && selectedImages.length > 1) {
                    setSelectedImages([selectedImages[0]]);
                    setPreviewIdx(0);
                  }
                }}
              >
                {m}
              </button>
            ))}
          </div>

          <span>Create new {mode}</span>

          <button
            id="create-publish-btn"
            type="button"
            className="ig-link-blue"
            style={{ fontSize: 15 }}
            onClick={handlePublish}
          >
            Share
          </button>
        </div>

        <div className="ig-create-body">
          {/* Left Live Preview */}
          <div className="ig-create-preview">
            <div
              style={{
                width: '100%',
                maxWidth: 380,
                aspectRatio: mode === 'story' || mode === 'reel' ? '9 / 16' : aspect.replace('/', ' / '),
                maxHeight: 430,
                overflow: 'hidden',
                borderRadius: 6,
                position: 'relative',
                background: '#000',
              }}
            >
              <img
                src={activeImg}
                alt="Preview"
                className={filterClass}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  filter: customFilterStyle,
                }}
              />
              {mode === 'story' && stickerText && (
                <div
                  style={{
                    position: 'absolute',
                    top: '48%',
                    left: '50%',
                    transform: 'translate(-50%, -50%) rotate(-2deg)',
                    background: '#fff',
                    color: '#111',
                    padding: '6px 14px',
                    borderRadius: 10,
                    fontWeight: 700,
                  }}
                >
                  {stickerText}
                </div>
              )}
              {selectedImages.length > 1 && (
                <>
                  <span className="ig-carousel-count">
                    {previewIdx + 1}/{selectedImages.length}
                  </span>
                  {previewIdx > 0 && (
                    <button
                      type="button"
                      className="ig-carousel-btn ig-carousel-btn--prev"
                      onClick={() => setPreviewIdx((i) => i - 1)}
                    >
                      <ChevronIcon dir="left" size={14} />
                    </button>
                  )}
                  {previewIdx < selectedImages.length - 1 && (
                    <button
                      type="button"
                      className="ig-carousel-btn ig-carousel-btn--next"
                      onClick={() => setPreviewIdx((i) => i + 1)}
                    >
                      <ChevronIcon dir="right" size={14} />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Right Controls & Metadata */}
          <div className="ig-create-controls">
            {/* Author Row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img
                src={currentUser.avatar}
                alt={currentUser.username}
                style={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover' }}
              />
              <strong style={{ fontSize: 14 }}>{currentUser.username}</strong>
            </div>

            {/* Upload or Pick from Camera Roll */}
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ig-text-secondary)' }}>
                  {mode === 'post' ? 'SELECT PHOTOS (MULTI-SELECT FOR CAROUSEL)' : 'SELECT MEDIA'}
                </span>
                <label
                  htmlFor="create-file-upload"
                  className="ig-link-blue"
                  style={{ cursor: 'pointer' }}
                >
                  Upload file
                </label>
                <input
                  id="create-file-upload"
                  type="file"
                  accept="image/*"
                  multiple={mode === 'post'}
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                />
              </div>
              <div
                className="no-scrollbar"
                style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}
              >
                {CAMERA_ROLL.map((item) => {
                  const selected = selectedImages.includes(item.src);
                  return (
                    <button
                      key={item.src}
                      type="button"
                      onClick={() => toggleCameraRollImage(item.src)}
                      style={{
                        flexShrink: 0,
                        width: 54,
                        height: 54,
                        borderRadius: 8,
                        overflow: 'hidden',
                        border: selected
                          ? '2.5px solid var(--ig-primary)'
                          : '1px solid var(--ig-border)',
                        position: 'relative',
                      }}
                      title={item.label}
                    >
                      <img
                        src={item.src}
                        alt={item.label}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect Ratio / Reel Motion */}
            {mode === 'post' && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ig-text-secondary)', marginBottom: 6 }}>
                  ASPECT RATIO
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['4/5', '1/1', '4/3'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      className={`ig-chip ${aspect === ratio ? 'is-active' : ''}`}
                      onClick={() => setAspect(ratio)}
                    >
                      {ratio === '4/5' ? 'Portrait 4:5' : ratio === '1/1' ? 'Square 1:1' : 'Landscape 4:3'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode === 'reel' && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ig-text-secondary)', marginBottom: 6 }}>
                  MOTION EFFECT
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {REEL_THEMES.map((rt) => (
                    <button
                      key={rt.id}
                      type="button"
                      className={`ig-chip ${reelTheme === rt.id ? 'is-active' : ''}`}
                      onClick={() => setReelTheme(rt.id)}
                    >
                      {rt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Classic Filters */}
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ig-text-secondary)', marginBottom: 6 }}>
                FILTERS
              </div>
              <div
                className="no-scrollbar"
                style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}
              >
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`ig-chip ${filter === f.id ? 'is-active' : ''}`}
                    style={{ padding: '5px 11px', fontSize: 12 }}
                    onClick={() => setFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Adjustments */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              <label style={{ fontSize: 11, color: 'var(--ig-text-secondary)' }}>
                Brightness
                <input
                  type="range"
                  min={0.7}
                  max={1.3}
                  step={0.05}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ fontSize: 11, color: 'var(--ig-text-secondary)' }}>
                Contrast
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.05}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ fontSize: 11, color: 'var(--ig-text-secondary)' }}>
                Saturation
                <input
                  type="range"
                  min={0}
                  max={1.6}
                  step={0.05}
                  value={saturate}
                  onChange={(e) => setSaturate(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </label>
            </div>

            {/* Caption */}
            <textarea
              id="create-caption-input"
              className="ig-input-field"
              rows={3}
              maxLength={mode === 'story' ? 300 : 2200}
              placeholder={
                mode === 'story'
                  ? 'Add a caption to your story...'
                  : 'Write a caption with #hashtags and @mentions...'
              }
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />

            {mode === 'story' ? (
              <>
                <input
                  type="text"
                  maxLength={80}
                  className="ig-input-field"
                  placeholder="Sticker text (e.g. San Francisco 📍)"
                  value={stickerText}
                  onChange={(e) => setStickerText(e.target.value)}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={isCloseFriends}
                    onChange={(e) => setIsCloseFriends(e.target.checked)}
                  />
                  <span>Highlight with Close Friends ring (green ring)</span>
                </label>
              </>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input
                    type="text"
                    maxLength={120}
                    className="ig-input-field"
                    placeholder="Add location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                  <select
                    className="ig-input-field"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="Photography">Photography</option>
                    <option value="Coffee & Food">Coffee & Food</option>
                    <option value="Nature">Nature</option>
                    <option value="Music">Music</option>
                    <option value="Ceramics">Ceramics</option>
                    <option value="Architecture">Architecture</option>
                  </select>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={commentsDisabled}
                    onChange={(e) => setCommentsDisabled(e.target.checked)}
                  />
                  <span>Turn off commenting</span>
                </label>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
