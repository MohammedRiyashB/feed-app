import React, { useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { compressImageFile } from '../services/instagramApi';
import type { AspectChoice, PhotoFilter, ReelMotionTheme } from '../types/instagram';
import { CheckIcon, ChevronIcon, CloseIcon, UploadCloudIcon } from './Icons';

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

const QUICK_TAGS = ['#photography', '#minimal', '#35mm', '#goldenhour', '#daily'];

export const CreateStudioModal: React.FC<{ initialMode?: 'post' | 'story' | 'reel' }> = ({
  initialMode = 'post',
}) => {
  const { currentUser, createPost, createStory, setModal } = useInstagram();

  const [step, setStep] = useState<1 | 2 | 3>(1);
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
  const [dragging, setDragging] = useState(false);
  const [published, setPublished] = useState(false);

  const ingestFiles = (files: File[]) => {
    if (files.length === 0) return;
    void Promise.all(files.slice(0, 5).map((file) => compressImageFile(file, 900, 0.8))).then(
      (urls) => {
        setSelectedImages(urls);
        setPreviewIdx(0);
      }
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    ingestFiles(Array.from(e.target.files ?? []));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    ingestFiles(files);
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

  const resetAdjustments = () => {
    setBrightness(1);
    setContrast(1);
    setSaturate(1);
    setFilter('normal');
  };

  const handlePublish = () => {
    if (selectedImages.length === 0 || published) return;
    setPublished(true);
    window.setTimeout(() => {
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
    }, 450);
  };

  const activeImg = selectedImages[previewIdx] ?? selectedImages[0];
  const filterClass = filter !== 'normal' ? `ig-filter-${filter}` : '';
  const customFilterStyle =
    brightness !== 1 || contrast !== 1 || saturate !== 1
      ? `brightness(${brightness}) contrast(${contrast}) saturate(${saturate})`
      : undefined;
  const maxCaption = mode === 'story' ? 300 : 2200;

  return (
    <div
      className="ig-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Create new ${mode}`}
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
        {/* Step Header */}
        <div className="ig-modal-header ig-create-header">
          <div style={{ minWidth: 68 }}>
            {step > 1 ? (
              <button
                type="button"
                className="ig-icon-btn"
                aria-label="Previous step"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              >
                <ChevronIcon dir="left" size={18} />
              </button>
            ) : (
              <span style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>Step 1/3</span>
            )}
          </div>

          <div className="ig-create-step-title">
            <span>
              {published
                ? 'Sharing...'
                : step === 1
                ? `Select ${mode}`
                : step === 2
                ? 'Edit'
                : `New ${mode}`}
            </span>
            <div className="ig-create-step-dots" aria-hidden="true">
              <span className={step >= 1 ? 'is-active' : ''} />
              <span className={step >= 2 ? 'is-active' : ''} />
              <span className={step >= 3 ? 'is-active' : ''} />
            </div>
          </div>

          <div style={{ minWidth: 68, textAlign: 'right' }}>
            {step < 3 ? (
              <button
                id="create-next-btn"
                type="button"
                className="ig-link-blue"
                style={{ fontSize: 14 }}
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              >
                Next
              </button>
            ) : (
              <button
                id="create-publish-btn"
                type="button"
                className="ig-link-blue"
                style={{ fontSize: 14 }}
                disabled={published}
                onClick={handlePublish}
              >
                {published ? 'Shared' : 'Share'}
              </button>
            )}
          </div>
        </div>

        {published ? (
          <div className="ig-create-published ig-anim-rise">
            <div className="ig-create-published__ring">
              <CheckIcon size={36} />
            </div>
            <h3>Your {mode} has been shared</h3>
            <p>Adding it to your Feed right now...</p>
          </div>
        ) : (
          <div className="ig-create-body">
            {/* Left Live Preview Stage */}
            <div
              className={`ig-create-preview ${dragging ? 'is-dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <div
                className="ig-create-preview-frame"
                style={{
                  aspectRatio:
                    mode === 'story' || mode === 'reel' ? '9 / 16' : aspect.replace('/', ' / '),
                }}
              >
                <img
                  src={activeImg}
                  alt="Preview"
                  className={filterClass}
                  style={{ filter: customFilterStyle }}
                />
                {mode === 'story' && stickerText && (
                  <div className="ig-story-sticker">{stickerText}</div>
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
                        aria-label="Previous slide"
                        onClick={() => setPreviewIdx((i) => i - 1)}
                      >
                        <ChevronIcon dir="left" size={14} />
                      </button>
                    )}
                    {previewIdx < selectedImages.length - 1 && (
                      <button
                        type="button"
                        className="ig-carousel-btn ig-carousel-btn--next"
                        aria-label="Next slide"
                        onClick={() => setPreviewIdx((i) => i + 1)}
                      >
                        <ChevronIcon dir="right" size={14} />
                      </button>
                    )}
                  </>
                )}
              </div>
              {dragging && (
                <div className="ig-create-drop-overlay">
                  <UploadCloudIcon size={40} />
                  <span>Drop photos to upload</span>
                </div>
              )}
            </div>

            {/* Right Step Panel */}
            <div key={step} className="ig-create-controls ig-anim-rise">
              {step === 1 && (
                <>
                  {/* Mode Switcher */}
                  <div>
                    <div className="ig-create-section-label">CREATE MODE</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {(['post', 'story', 'reel'] as const).map((m) => (
                        <button
                          key={m}
                          id={`create-mode-${m}`}
                          type="button"
                          className={`ig-chip ${mode === m ? 'is-active' : ''}`}
                          style={{ flex: 1, textTransform: 'capitalize' }}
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
                  </div>

                  {/* Upload drop trigger */}
                  <label htmlFor="create-file-upload" className="ig-create-upload-box">
                    <UploadCloudIcon size={26} />
                    <span>Upload from device</span>
                    <small>{mode === 'post' ? 'Up to 5 photos for carousel' : 'Single photo or cover'}</small>
                  </label>
                  <input
                    id="create-file-upload"
                    type="file"
                    accept="image/*"
                    multiple={mode === 'post'}
                    onChange={handleFileUpload}
                    style={{ display: 'none' }}
                  />

                  {/* Camera Roll with numbered multi-select badges */}
                  <div>
                    <div className="ig-create-section-label">
                      CAMERA ROLL ({selectedImages.length} selected)
                    </div>
                    <div className="ig-create-roll-grid">
                      {CAMERA_ROLL.map((item) => {
                        const orderIdx = selectedImages.indexOf(item.src);
                        const selected = orderIdx !== -1;
                        return (
                          <button
                            key={item.src}
                            type="button"
                            className={`ig-create-roll-item ${selected ? 'is-selected' : ''}`}
                            onClick={() => toggleCameraRollImage(item.src)}
                            title={item.label}
                          >
                            <img src={item.src} alt={item.label} />
                            {selected && (
                              <span className="ig-create-roll-badge">
                                {mode === 'post' ? orderIdx + 1 : '✓'}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Aspect / Motion */}
                  {mode === 'post' ? (
                    <div>
                      <div className="ig-create-section-label">ASPECT RATIO</div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {(['4/5', '1/1', '4/3'] as const).map((ratio) => (
                          <button
                            key={ratio}
                            type="button"
                            className={`ig-chip ${aspect === ratio ? 'is-active' : ''}`}
                            style={{ flex: 1, fontSize: 12 }}
                            onClick={() => setAspect(ratio)}
                          >
                            {ratio === '4/5' ? '4:5' : ratio === '1/1' ? '1:1' : '4:3'}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : mode === 'reel' ? (
                    <div>
                      <div className="ig-create-section-label">MOTION EFFECT</div>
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
                  ) : null}
                </>
              )}

              {step === 2 && (
                <>
                  {/* Live Filter Thumbnail Grid */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span className="ig-create-section-label" style={{ marginBottom: 0 }}>FILTERS</span>
                      <button type="button" className="ig-link-blue" style={{ fontSize: 12 }} onClick={resetAdjustments}>
                        Reset
                      </button>
                    </div>
                    <div className="ig-filter-grid">
                      {FILTERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`ig-filter-thumb ${filter === f.id ? 'is-active' : ''}`}
                          onClick={() => setFilter(f.id)}
                        >
                          <img
                            src={activeImg}
                            alt={f.label}
                            className={f.id !== 'normal' ? `ig-filter-${f.id}` : ''}
                          />
                          <span>{f.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Minimalist Custom Sliders */}
                  <div className="ig-adjust-group">
                    <div className="ig-create-section-label">ADJUSTMENTS</div>
                    <label className="ig-slider-row">
                      <div>
                        <span>Brightness</span>
                        <span>{Math.round((brightness - 1) * 100)}</span>
                      </div>
                      <input
                        type="range"
                        className="ig-range-slider"
                        min={0.7}
                        max={1.3}
                        step={0.05}
                        value={brightness}
                        onChange={(e) => setBrightness(Number(e.target.value))}
                      />
                    </label>
                    <label className="ig-slider-row">
                      <div>
                        <span>Contrast</span>
                        <span>{Math.round((contrast - 1) * 100)}</span>
                      </div>
                      <input
                        type="range"
                        className="ig-range-slider"
                        min={0.7}
                        max={1.4}
                        step={0.05}
                        value={contrast}
                        onChange={(e) => setContrast(Number(e.target.value))}
                      />
                    </label>
                    <label className="ig-slider-row">
                      <div>
                        <span>Saturation</span>
                        <span>{Math.round((saturate - 1) * 100)}</span>
                      </div>
                      <input
                        type="range"
                        className="ig-range-slider"
                        min={0}
                        max={1.6}
                        step={0.05}
                        value={saturate}
                        onChange={(e) => setSaturate(Number(e.target.value))}
                      />
                    </label>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.username}
                      style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }}
                    />
                    <strong style={{ fontSize: 14 }}>{currentUser.username}</strong>
                  </div>

                  <div>
                    <textarea
                      id="create-caption-input"
                      className="ig-input-field"
                      rows={4}
                      maxLength={maxCaption}
                      placeholder={
                        mode === 'story'
                          ? 'Add a caption to your story...'
                          : 'Write a caption with #hashtags and @mentions...'
                      }
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                    />
                    <div className="ig-create-caption-meta">
                      <div className="ig-create-quick-tags">
                        {QUICK_TAGS.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setCaption((prev) => `${prev}${prev ? ' ' : ''}${tag}`.slice(0, maxCaption))}
                          >
                            {tag}
                          </button>
                        ))}
                      </div>
                      <span>
                        {caption.length}/{maxCaption}
                      </span>
                    </div>
                  </div>

                  {mode === 'story' ? (
                    <>
                      <input
                        type="text"
                        maxLength={80}
                        className="ig-input-field"
                        placeholder="Sticker text (e.g. San Francisco)"
                        value={stickerText}
                        onChange={(e) => setStickerText(e.target.value)}
                      />
                      <label className="ig-toggle-row">
                        <span>Close Friends ring</span>
                        <input
                          type="checkbox"
                          checked={isCloseFriends}
                          onChange={(e) => setIsCloseFriends(e.target.checked)}
                        />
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

                      <label className="ig-toggle-row">
                        <span>Turn off commenting</span>
                        <input
                          type="checkbox"
                          checked={commentsDisabled}
                          onChange={(e) => setCommentsDisabled(e.target.checked)}
                        />
                      </label>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
