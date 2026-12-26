import React, { useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { isUploadThingConfigured, uploadMediaFile } from '../services/mediaStorage';
import type { AspectChoice, PhotoFilter, ReelMotionTheme } from '../types/instagram';
import { CheckIcon, ChevronIcon, CloseIcon, UploadCloudIcon } from './Icons';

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
  { id: 'tokyo-rain', label: 'Rain Shimmer' },
  { id: 'coastal-swell', label: 'Mist Drift' },
  { id: 'synth-pulse', label: 'Pulse Wave' },
  { id: 'matcha-steam', label: 'Sunlit Dust' },
];

const QUICK_TAGS = ['#photography', '#minimal', '#daily', '#friends', '#moments'];

interface SelectedAsset {
  url: string;
  isVideo: boolean;
}

export const CreateStudioModal: React.FC<{ initialMode?: 'post' | 'story' | 'reel' }> = ({
  initialMode = 'post',
}) => {
  const { currentUser, createPost, createStory, setModal, showToast } = useInstagram();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [mode, setMode] = useState<'post' | 'story' | 'reel'>(initialMode);
  const [assets, setAssets] = useState<SelectedAsset[]>([]);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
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
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);

  const uploadThingReady = isUploadThingConfigured();
  const acceptTypes = uploadThingReady && mode !== 'post' ? 'image/*,video/*' : uploadThingReady ? 'image/*,video/*' : 'image/*';

  const ingestFiles = async (rawFiles: File[]) => {
    const allowed = rawFiles.filter(
      (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
    );
    if (allowed.length === 0) {
      setUploadError('Please choose a valid image file.');
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      const slice = mode === 'post' ? allowed.slice(0, 5) : [allowed[0]];
      const purpose =
        mode === 'story'
          ? 'story'
          : mode === 'reel'
          ? 'reel'
          : slice.length > 1
          ? 'carousel'
          : 'post';
      const results = await Promise.all(slice.map((file) => uploadMediaFile(file, purpose)));
      setAssets(results.map((r) => ({ url: r.url, isVideo: r.isVideo })));
      setPreviewIdx(0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed. Please try another file.';
      setUploadError(msg);
      showToast(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length > 0) void ingestFiles(files);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void ingestFiles(Array.from(e.dataTransfer.files));
  };

  const resetAdjustments = () => {
    setBrightness(1);
    setContrast(1);
    setSaturate(1);
    setFilter('normal');
  };

  const handlePublish = async () => {
    if (assets.length === 0 || publishing || published) return;
    setPublishing(true);
    setUploadError(null);
    try {
      if (mode === 'story') {
        await createStory({
          mediaSrc: assets[0].url,
          caption,
          stickerText,
          filter,
          isCloseFriends,
        });
      } else {
        const hasVideo = assets[0].isVideo;
        await createPost({
          kind: mode === 'reel' ? 'reel' : assets.length > 1 ? 'carousel' : 'post',
          images: assets.map((a) => a.url),
          mediaType: hasVideo ? 'video' : mode === 'reel' ? 'reel' : 'image',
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
      setPublished(true);
    } catch {
      setUploadError('Could not publish to live Feed. Please try again.');
    } finally {
      setPublishing(false);
    }
  };

  const activeAsset = assets[previewIdx] ?? assets[0];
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
        <div className="ig-modal-header ig-create-header">
          <div style={{ minWidth: 68 }}>
            {step > 1 && !published ? (
              <button
                type="button"
                className="ig-icon-btn"
                aria-label="Previous step"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              >
                <ChevronIcon dir="left" size={18} />
              </button>
            ) : (
              <span style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>Step {step}/3</span>
            )}
          </div>

          <div className="ig-create-step-title">
            <span>
              {published
                ? 'Shared'
                : publishing
                ? 'Publishing...'
                : step === 1
                ? `Create new ${mode}`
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
                style={{ fontSize: 14, opacity: assets.length === 0 || uploading ? 0.45 : 1 }}
                disabled={assets.length === 0 || uploading}
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              >
                Next
              </button>
            ) : (
              <button
                id="create-publish-btn"
                type="button"
                className="ig-link-blue"
                style={{ fontSize: 14, opacity: assets.length === 0 || publishing ? 0.45 : 1 }}
                disabled={assets.length === 0 || publishing}
                onClick={() => void handlePublish()}
              >
                {publishing ? 'Sharing...' : 'Share'}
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
            <p>Live now on Feed.</p>
          </div>
        ) : (
          <div className="ig-create-body">
            {/* Left Live Preview / Real Upload Dropzone */}
            <div
              className={`ig-create-preview ${dragging ? 'is-dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              {activeAsset ? (
                <div
                  className="ig-create-preview-frame"
                  style={{
                    aspectRatio:
                      mode === 'story' || mode === 'reel' ? '9 / 16' : aspect.replace('/', ' / '),
                  }}
                >
                  {activeAsset.isVideo ? (
                    <video
                      src={activeAsset.url}
                      controls
                      muted
                      loop
                      playsInline
                      className={filterClass}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', filter: customFilterStyle }}
                    />
                  ) : (
                    <img
                      src={activeAsset.url}
                      alt="Upload preview"
                      className={filterClass}
                      style={{ filter: customFilterStyle }}
                    />
                  )}
                  {mode === 'story' && stickerText && (
                    <div className="ig-story-sticker">{stickerText}</div>
                  )}
                  {assets.length > 1 && (
                    <>
                      <span className="ig-carousel-count">
                        {previewIdx + 1}/{assets.length}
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
                      {previewIdx < assets.length - 1 && (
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
              ) : (
                <label htmlFor="create-file-upload" className="ig-create-empty-drop">
                  <UploadCloudIcon size={54} />
                  <h3>
                    {uploading
                      ? 'Optimizing your upload...'
                      : `Drag ${mode === 'reel' ? 'photo or video' : 'photos'} here`}
                  </h3>
                  <p>
                    {uploadThingReady
                      ? 'Connected to UploadThing CDN storage'
                      : 'Images upload directly; connect UploadThing endpoint for MP4/WebM video'}
                  </p>
                  <span className="ig-btn ig-btn--primary" style={{ marginTop: 10 }}>
                    Select from device
                  </span>
                </label>
              )}

              {dragging && (
                <div className="ig-create-drop-overlay">
                  <UploadCloudIcon size={40} />
                  <span>Drop media to upload</span>
                </div>
              )}
            </div>

            {/* Right Controls */}
            <div key={step} className="ig-create-controls ig-anim-rise">
              <input
                id="create-file-upload"
                type="file"
                accept={acceptTypes}
                multiple={mode === 'post'}
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />

              {uploadError && (
                <div className="ig-auth-error" role="alert">
                  {uploadError}
                </div>
              )}

              {step === 1 && (
                <>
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
                            if (m !== 'post' && assets.length > 1) {
                              setAssets([assets[0]]);
                              setPreviewIdx(0);
                            }
                          }}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label htmlFor="create-file-upload" className="ig-create-upload-box">
                    <UploadCloudIcon size={24} />
                    <span>{assets.length > 0 ? 'Replace media' : 'Choose from device'}</span>
                    <small>
                      {mode === 'post' ? 'Select up to 5 photos for a carousel' : 'Single photo'}
                      {uploadThingReady ? ' or video' : ''}
                    </small>
                  </label>

                  {assets.length > 0 && (
                    <div>
                      <div className="ig-create-section-label">
                        SELECTED ({assets.length})
                      </div>
                      <div className="ig-create-roll-grid">
                        {assets.map((item, idx) => (
                          <button
                            key={`${idx}-${item.url.slice(-12)}`}
                            type="button"
                            className={`ig-create-roll-item ${idx === previewIdx ? 'is-selected' : ''}`}
                            onClick={() => setPreviewIdx(idx)}
                          >
                            {item.isVideo ? (
                              <video src={item.url} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <img src={item.url} alt={`Slide ${idx + 1}`} />
                            )}
                            <span className="ig-create-roll-badge">{idx + 1}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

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

              {step === 2 && activeAsset && (
                <>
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
                          {activeAsset.isVideo ? (
                            <video
                              src={activeAsset.url}
                              muted
                              className={f.id !== 'normal' ? `ig-filter-${f.id}` : ''}
                              style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 8 }}
                            />
                          ) : (
                            <img
                              src={activeAsset.url}
                              alt={f.label}
                              className={f.id !== 'normal' ? `ig-filter-${f.id}` : ''}
                            />
                          )}
                          <span>{f.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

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
                            onClick={() =>
                              setCaption((prev) => `${prev}${prev ? ' ' : ''}${tag}`.slice(0, maxCaption))
                            }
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
                        placeholder="Sticker text (optional)"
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
