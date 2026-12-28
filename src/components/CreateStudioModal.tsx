import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import {
  buildFilterCss,
  captureVideoFrame,
  deleteDraft,
  loadDrafts,
  renderCroppedImageCanvas,
  renderLayoutCollageCanvas,
  renderTextStoryCanvas,
  saveDraft,
  STORY_GRADIENTS,
  type CreateDraft,
  type LayoutPreset,
  type StoryFontStyle,
} from '../services/createStudioHelpers';
import { isUploadThingConfigured, uploadMediaFile } from '../services/mediaStorage';
import type { AspectChoice, PhotoFilter } from '../types/instagram';
import {
  AspectCropIcon,
  CameraIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  DraftsIcon,
  FlashIcon,
  FlipCameraIcon,
  GalleryIcon,
  InfinityIcon,
  LayoutGridIcon,
  MultiSelectIcon,
  PlayIcon,
  PlusIcon,
  PollIcon,
  SettingsGearIcon,
  TrashIcon,
  UploadCloudIcon,
  VerifiedBadge,
} from './Icons';
import { SmartAutocomplete } from './SmartAutocomplete';

interface SessionAsset {
  id: string;
  url: string;
  isVideo: boolean;
  name: string;
  provider: 'uploadthing' | 'firestore-inline' | 'canvas';
}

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

const QUICK_TAGS = ['#tech', '#design', '#daily', '#thoughts', '#moments'];
const STORY_FILTER_CYCLE: PhotoFilter[] = ['normal', 'clarendon', 'gingham', 'moon', 'lark', 'juno'];
const ASPECT_CYCLE: AspectChoice[] = ['1/1', '4/5', '4/3'];

type StoryTool = 'camera' | 'create' | 'boomerang' | 'layout';
type MediaFilter = 'all' | 'photos' | 'videos';

export const CreateStudioModal: React.FC<{
  initialMode?: 'post' | 'story';
  quotedPostId?: string;
}> = ({ initialMode = 'post', quotedPostId }) => {
  const { db, currentUser, getUser, createPost, createStory, setModal, showToast, allHashtags } = useInstagram();

  const [mode, setMode] = useState<'post' | 'story'>(initialMode);
  const [step, setStep] = useState<1 | 2 | 3>(quotedPostId ? 3 : 1);

  const quotedPost = quotedPostId ? db.posts.find((p) => p.id === quotedPostId) : undefined;
  const quotedAuthor = quotedPost ? getUser(quotedPost.userId) : undefined;

  // Session gallery (strictly real media uploaded or captured by the user — zero dummy assets)
  const [sessionMedia, setSessionMedia] = useState<SessionAsset[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [multiSelect, setMultiSelect] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  const [recentsMenuOpen, setRecentsMenuOpen] = useState(false);

  // Upload & Drag state
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Crop & Zoom (Post preview)
  const [aspect, setAspect] = useState<AspectChoice>('4/5');
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const dragOriginRef = useRef<{ x: number; y: number; startPanX: number; startPanY: number } | null>(null);

  // Story Camera / Create / Boomerang / Layout
  const [storyTool, setStoryTool] = useState<StoryTool>('camera');
  const [storyToolsExpanded, setStoryToolsExpanded] = useState(true);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraState, setCameraState] = useState<'idle' | 'active' | 'unavailable'>('idle');
  const [flashOn, setFlashOn] = useState(false);
  const [screenFlashing, setScreenFlashing] = useState(false);
  const [boomerangPreview, setBoomerangPreview] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storyText, setStoryText] = useState('');
  const [storyGradientIdx, setStoryGradientIdx] = useState(0);
  const [storyFontStyle, setStoryFontStyle] = useState<StoryFontStyle>('modern');
  const [layoutPreset, setLayoutPreset] = useState<LayoutPreset>('2-vertical');
  const [layoutSlots, setLayoutSlots] = useState<(string | null)[]>([null, null, null, null]);
  const [activeLayoutSlotIdx, setActiveLayoutSlotIdx] = useState<number | null>(null);

  // Drafts drawer
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [drafts, setDrafts] = useState<CreateDraft[]>(() => loadDrafts());

  // Edit & Share state
  const [filter, setFilter] = useState<PhotoFilter>('normal');
  const [brightness, setBrightness] = useState(1);
  const [contrast, setContrast] = useState(1);
  const [saturate, setSaturate] = useState(1);
  const [warmth, setWarmth] = useState(0);
  const [fade, setFade] = useState(0);
  const [caption, setCaption] = useState('');
  const [topic, setTopic] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('General');
  const [showPoll, setShowPoll] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [stickerText, setStickerText] = useState('');
  const [isCloseFriends, setIsCloseFriends] = useState(false);
  const [storyDurationMs, setStoryDurationMs] = useState(5000);
  const [commentsDisabled, setCommentsDisabled] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraCaptureInputRef = useRef<HTMLInputElement>(null);
  const layoutInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextAssetCounterRef = useRef(1);

  const uploadThingReady = isUploadThingConfigured();
  const acceptTypes = uploadThingReady ? 'image/*,video/*' : 'image/*';

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraRetryNonce, setCameraRetryNonce] = useState(0);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const attachCameraStream = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      void el.play().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const needsCamera =
      mode === 'story' && step === 1 && !published && (storyTool === 'camera' || storyTool === 'boomerang');

    if (!needsCamera) {
      stopCameraStream();
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setCameraError('Live camera requires HTTPS and a supported browser. You can still take or upload a photo below.');
          setCameraState('unavailable');
        }
        return;
      }
      if (!cancelled) {
        setCameraError(null);
        setCameraState('idle');
      }

      const attempts: MediaStreamConstraints[] = [
        { video: { facingMode: { ideal: cameraFacing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
        { video: { facingMode: { ideal: cameraFacing } }, audio: false },
        { video: true, audio: false },
      ];

      let stream: MediaStream | null = null;
      let lastErr: unknown = null;

      for (const constraints of attempts) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastErr = err;
          const name = err instanceof Error ? err.name : '';
          // Stop retrying immediately if the user/OS denied permission
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') break;
        }
      }

      if (cancelled) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      if (!stream) {
        const name = lastErr instanceof Error ? lastErr.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError('Camera permission is blocked. Allow Camera access in browser or app settings, then tap Retry.');
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setCameraError('Camera is busy in another app. Close it and tap Retry.');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError('No camera was detected on this device.');
        } else {
          setCameraError('Could not open live camera. Use "Take photo" or upload from gallery.');
        }
        setCameraState('unavailable');
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {});
      }
      setCameraState('active');
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [mode, step, storyTool, cameraFacing, published, cameraRetryNonce, stopCameraStream]);

  // Ensure stream always binds even when <video> mounts after cameraState flips to 'active'
  useEffect(() => {
    if (cameraState === 'active' && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      void videoRef.current.play().catch(() => {});
    }
  }, [cameraState]);

  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || typeof track.applyConstraints !== 'function') return;
    const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
    if (caps.torch) {
      void track
        .applyConstraints({ advanced: [{ torch: flashOn } as MediaTrackConstraintSet] })
        .catch(() => {});
    }
  }, [flashOn, cameraState]);

  const selectedAssets = useMemo(() => {
    const map = new Map(sessionMedia.map((item) => [item.id, item]));
    return selectedIds.map((id) => map.get(id)).filter((item): item is SessionAsset => Boolean(item));
  }, [sessionMedia, selectedIds]);

  const filteredMedia = useMemo(() => {
    if (mediaFilter === 'photos') return sessionMedia.filter((m) => !m.isVideo);
    if (mediaFilter === 'videos') return sessionMedia.filter((m) => m.isVideo);
    return sessionMedia;
  }, [sessionMedia, mediaFilter]);

  const activeAsset = selectedAssets[previewIdx] ?? selectedAssets[0] ?? null;
  const isDirty =
    !published &&
    (selectedAssets.length > 0 ||
      storyText.trim().length > 0 ||
      caption.trim().length > 0 ||
      layoutSlots.some(Boolean));

  const requestClose = useCallback(() => {
    if (isDirty) setConfirmDiscard(true);
    else {
      stopCameraStream();
      setModal({ type: 'none' });
    }
  }, [isDirty, stopCameraStream, setModal]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDiscard) setConfirmDiscard(false);
        else if (draftsOpen || settingsOpen || recentsMenuOpen) {
          setDraftsOpen(false);
          setSettingsOpen(false);
          setRecentsMenuOpen(false);
        } else requestClose();
      } else if (selectedAssets.length > 1 && step <= 2) {
        if (e.key === 'ArrowLeft') setPreviewIdx((i) => Math.max(0, i - 1));
        if (e.key === 'ArrowRight') setPreviewIdx((i) => Math.min(selectedAssets.length - 1, i + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmDiscard, draftsOpen, settingsOpen, recentsMenuOpen, requestClose, selectedAssets.length, step]);

  const appendAsset = (url: string, isVideo: boolean, name: string, provider: SessionAsset['provider']) => {
    const id = `asset-${nextAssetCounterRef.current++}`;
    const newAsset: SessionAsset = { id, url, isVideo, name, provider };
    setSessionMedia((prev) => [newAsset, ...prev]);
    if (mode === 'post' && multiSelect) {
      setSelectedIds((prev) => (prev.length >= 5 ? prev : [...prev, id]));
    } else {
      setSelectedIds([id]);
      setPreviewIdx(0);
    }
    setZoom(1);
    setPanX(0);
    setPanY(0);
    return newAsset;
  };

  const ingestFiles = async (rawFiles: File[], targetMode: 'post' | 'story' = mode) => {
    const allowed = rawFiles.filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));
    if (allowed.length === 0) {
      setUploadError('Please select a valid photo or video file.');
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      const slice = targetMode === 'post' ? allowed.slice(0, 5) : [allowed[0]];
      const purpose = targetMode === 'story' ? 'story' : slice.length > 1 || multiSelect ? 'carousel' : 'post';
      const results = await Promise.all(
        slice.map(async (file) => {
          const uploaded = await uploadMediaFile(file, purpose);
          return { uploaded, name: file.name || 'Upload' };
        })
      );

      const added: SessionAsset[] = results.map(({ uploaded, name }) => ({
        id: `asset-${nextAssetCounterRef.current++}`,
        url: uploaded.url,
        isVideo: uploaded.isVideo,
        name,
        provider: uploaded.provider,
      }));

      setSessionMedia((prev) => [...added, ...prev]);

      if (targetMode === 'post' && (multiSelect || added.length > 1)) {
        setMultiSelect(true);
        setSelectedIds((prev) => [...prev, ...added.map((a) => a.id)].slice(0, 5));
      } else {
        setSelectedIds([added[0].id]);
        setPreviewIdx(0);
      }

      setZoom(1);
      setPanX(0);
      setPanY(0);

      if (targetMode === 'story') {
        setStoryTool('camera');
        setStep(2);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed. Please try another file.';
      setUploadError(msg);
      showToast(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length > 0) void ingestFiles(files);
  };

  const handleLayoutSlotFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || activeLayoutSlotIdx === null) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image for the layout panel.');
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file, 'carousel');
      setLayoutSlots((prev) => prev.map((val, i) => (i === activeLayoutSlotIdx ? uploaded.url : val)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load image.');
    } finally {
      setUploading(false);
      setActiveLayoutSlotIdx(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void ingestFiles(Array.from(e.dataTransfer.files));
  };

  const handleTileClick = (item: SessionAsset) => {
    if (mode === 'post' && multiSelect) {
      setSelectedIds((prev) => {
        if (prev.includes(item.id)) {
          const next = prev.filter((id) => id !== item.id);
          setPreviewIdx((pi) => Math.min(pi, Math.max(0, next.length - 1)));
          return next;
        }
        if (prev.length >= 5) {
          showToast('Up to 5 items per carousel post.');
          return prev;
        }
        const next = [...prev, item.id];
        setPreviewIdx(next.length - 1);
        return next;
      });
    } else {
      setSelectedIds([item.id]);
      setPreviewIdx(0);
      setZoom(1);
      setPanX(0);
      setPanY(0);
      if (mode === 'story') setStep(2);
    }
  };

  const handleRemoveSessionAsset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessionMedia((prev) => prev.filter((a) => a.id !== id));
    setSelectedIds((prev) => {
      const next = prev.filter((x) => x !== id);
      setPreviewIdx((pi) => Math.min(pi, Math.max(0, next.length - 1)));
      return next;
    });
  };

  const handleCycleAspect = () => {
    setAspect((prev) => ASPECT_CYCLE[(ASPECT_CYCLE.indexOf(prev) + 1) % ASPECT_CYCLE.length]);
    setShowGrid(true);
    window.setTimeout(() => setShowGrid(false), 1100);
  };

  const handlePreviewPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeAsset || activeAsset.isVideo || mode !== 'post') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setShowGrid(true);
    dragOriginRef.current = { x: e.clientX, y: e.clientY, startPanX: panX, startPanY: panY };
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    const dx = ((e.clientX - origin.x) / 220) * 100;
    const dy = ((e.clientY - origin.y) / 220) * 100;
    setPanX(Math.max(-100, Math.min(100, origin.startPanX + dx)));
    setPanY(Math.max(-100, Math.min(100, origin.startPanY + dy)));
  };

  const handlePreviewPointerUp = () => {
    dragOriginRef.current = null;
    setShowGrid(false);
  };

  const handleModeChange = (nextMode: 'post' | 'story') => {
    setMode(nextMode);
    setStep(1);
    setUploadError(null);
    setRecentsMenuOpen(false);
    setDraftsOpen(false);
    setSettingsOpen(false);
    if (nextMode !== 'post') {
      setMultiSelect(false);
      setSelectedIds((prev) => (prev.length > 1 ? [prev[0]] : prev));
      setPreviewIdx(0);
    }
  };

  const activeGradient = STORY_GRADIENTS[storyGradientIdx] ?? STORY_GRADIENTS[0];
  const liveFilterCss = buildFilterCss(filter, brightness, contrast, saturate, warmth, fade);
  const filterClass = filter !== 'normal' ? `ig-filter-${filter}` : '';
  const customFilterStyle = liveFilterCss !== 'none' ? liveFilterCss : undefined;

  const handleStoryShutter = async () => {
    if (storyTool === 'create') {
      const url = renderTextStoryCanvas({
        text: storyText,
        gradient: activeGradient,
        fontStyle: storyFontStyle,
      });
      appendAsset(url, false, 'text-story.jpg', 'canvas');
      setStep(2);
      return;
    }

    if (storyTool === 'layout') {
      const requiredCount = layoutPreset === '2-vertical' ? 2 : 4;
      const picked = layoutSlots.slice(0, requiredCount).filter((s): s is string => Boolean(s));
      if (picked.length < requiredCount) {
        showToast(`Add ${requiredCount - picked.length} more photo${requiredCount - picked.length === 1 ? '' : 's'} to complete the layout.`);
        return;
      }
      setUploading(true);
      try {
        const url = await renderLayoutCollageCanvas(picked, layoutPreset);
        appendAsset(url, false, 'layout-story.jpg', 'canvas');
        setStep(2);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not build layout.');
      } finally {
        setUploading(false);
      }
      return;
    }

    if (cameraState === 'active' && videoRef.current) {
      if (flashOn) {
        setScreenFlashing(true);
        window.setTimeout(() => setScreenFlashing(false), 180);
      }
      if (storyTool === 'boomerang') {
        setBoomerangPreview(true);
        window.setTimeout(() => {
          if (videoRef.current) {
            const frame = captureVideoFrame(videoRef.current, liveFilterCss, cameraFacing === 'user');
            appendAsset(frame, false, 'boomerang-story.jpg', 'canvas');
            setBoomerangPreview(false);
            setStep(2);
          }
        }, 420);
      } else {
        const frame = captureVideoFrame(videoRef.current, liveFilterCss, cameraFacing === 'user');
        appendAsset(frame, false, 'camera-story.jpg', 'canvas');
        setStep(2);
      }
      return;
    }

    fileInputRef.current?.click();
  };

  const handleSaveDraft = () => {
    const draft: CreateDraft = {
      id: `draft-${Date.now()}`,
      mode,
      caption,
      topic,
      location,
      category,
      aspect,
      filter,
      stickerText,
      isCloseFriends,
      commentsDisabled,
      thumbnail: activeAsset && !activeAsset.isVideo ? activeAsset.url : undefined,
      savedAt: Date.now(),
    };
    const res = saveDraft(draft);
    setDrafts(res.drafts);
    showToast(res.ok ? 'Saved to Drafts' : 'Could not save draft locally.');
    setConfirmDiscard(false);
  };

  const handleApplyDraft = (draft: CreateDraft) => {
    setMode(draft.mode);
    setCaption(draft.caption);
    setTopic(draft.topic || '');
    setLocation(draft.location);
    setCategory(draft.category);
    setAspect(draft.aspect);
    setFilter(draft.filter);
    setStickerText(draft.stickerText);
    setIsCloseFriends(draft.isCloseFriends);
    setCommentsDisabled(draft.commentsDisabled);
    if (draft.thumbnail) {
      appendAsset(draft.thumbnail, false, 'draft.jpg', 'canvas');
    }
    setDraftsOpen(false);
    setStep(3);
    showToast('Draft loaded');
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts(deleteDraft(id));
  };

  const resetAdjustments = () => {
    setBrightness(1);
    setContrast(1);
    setSaturate(1);
    setWarmth(0);
    setFade(0);
    setFilter('normal');
  };

  const handleNextStep = () => {
    if (mode === 'story' && step === 1) {
      void handleStoryShutter();
      return;
    }
    if (mode === 'post' && step === 1 && selectedAssets.length === 0) {
      // Allow jumping directly to text-only thread/poll composer
      setStep(3);
      return;
    }
    setStep((s) => (s === 1 ? 2 : 3));
  };

  const canPublishPost =
    selectedAssets.length > 0 ||
    caption.trim().length > 0 ||
    Boolean(quotedPostId) ||
    (showPoll && pollOptions.filter((o) => o.trim()).length >= 2);

  const handlePublish = async () => {
    if (publishing || published) return;
    if (mode === 'story' && selectedAssets.length === 0) return;
    if (mode === 'post' && !canPublishPost) return;

    setPublishing(true);
    setUploadError(null);
    try {
      const processedUrls = await Promise.all(
        selectedAssets.map(async (asset) => {
          if (asset.isVideo || asset.provider === 'uploadthing') return asset.url;
          const needsCropBake = mode === 'post' && (zoom > 1 || panX !== 0 || panY !== 0);
          if (needsCropBake) {
            return renderCroppedImageCanvas({
              src: asset.url,
              aspect,
              zoom,
              panX,
              panY,
              maxChars: selectedAssets.length > 1 ? 160000 : 320000,
            });
          }
          return asset.url;
        })
      );

      if (mode === 'story') {
        await createStory({
          mediaSrc: processedUrls[0],
          caption,
          stickerText,
          filter,
          isCloseFriends,
          durationMs: storyDurationMs,
        });
      } else {
        const hasVideo = selectedAssets[0]?.isVideo;
        await createPost({
          kind: processedUrls.length > 1 ? 'carousel' : processedUrls.length === 0 ? 'thread' : 'post',
          images: processedUrls,
          mediaType: hasVideo ? 'video' : 'image',
          aspect,
          filter,
          brightness,
          contrast,
          saturate,
          caption,
          topic,
          location,
          category,
          quotedPostId,
          pollOptions: showPoll ? pollOptions.filter((o) => o.trim()) : undefined,
          commentsDisabled,
        });
      }
      stopCameraStream();
      setPublished(true);
    } catch {
      setUploadError('Could not publish to live Feed. Please try again.');
    } finally {
      setPublishing(false);
    }
  };

  const maxCaption = mode === 'story' ? 300 : 2200;
  const isStoryFullCamera = mode === 'story' && step === 1 && !published;
  const headerTitle = published
    ? 'Shared'
    : publishing
    ? 'Publishing...'
    : quotedPostId
    ? 'Quote post'
    : step === 1
    ? mode === 'story'
      ? 'Add to story'
      : 'New post'
    : step === 2
    ? 'Edit'
    : `New ${mode}`;

  return (
    <div
      className={`ig-modal-backdrop ig-studio-backdrop ${isStoryFullCamera ? 'is-story-cam' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
      onClick={() => requestClose()}
    >
      <input
        ref={fileInputRef}
        id="create-file-upload"
        type="file"
        accept={acceptTypes}
        multiple={mode === 'post'}
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />
      <input
        ref={cameraCaptureInputRef}
        type="file"
        accept={acceptTypes}
        capture="environment"
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />
      <input
        ref={layoutInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleLayoutSlotFileChange(e)}
        style={{ display: 'none' }}
      />

      <div
        className={`ig-studio-shell ${isStoryFullCamera ? 'is-story-cam' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {!isStoryFullCamera && (
          <header className="ig-studio-header">
            <button
              id="create-close-or-back-btn"
              type="button"
              className="ig-studio-header__btn"
              aria-label={step > 1 && !published && !quotedPostId ? 'Previous step' : 'Close create dialog'}
              onClick={() => {
                if (step > 1 && !published && !quotedPostId) {
                  setStep((s) => (s === 3 ? (selectedAssets.length > 0 ? 2 : 1) : 1));
                } else {
                  requestClose();
                }
              }}
            >
              {step > 1 && !published && !quotedPostId ? (
                <ChevronIcon dir="left" size={22} />
              ) : (
                <CloseIcon size={22} />
              )}
            </button>

            <h2 className="ig-studio-header__title">{headerTitle}</h2>

            <div className="ig-studio-header__right">
              {published ? (
                <button
                  type="button"
                  className="ig-studio-next-btn"
                  onClick={() => setModal({ type: 'none' })}
                >
                  Done
                </button>
              ) : step < 3 ? (
                <button
                  id="create-next-btn"
                  type="button"
                  className="ig-studio-next-btn"
                  disabled={uploading || (mode === 'story' && storyTool !== 'create' && storyTool !== 'layout' && selectedAssets.length === 0)}
                  onClick={handleNextStep}
                >
                  {mode === 'post' && selectedAssets.length === 0 ? 'Write' : 'Next'}
                </button>
              ) : (
                <button
                  id="create-publish-btn"
                  type="button"
                  className="ig-studio-next-btn"
                  disabled={(mode === 'post' ? !canPublishPost : selectedAssets.length === 0) || publishing}
                  onClick={() => void handlePublish()}
                >
                  {publishing ? 'Sharing...' : 'Post'}
                </button>
              )}
            </div>
          </header>
        )}

        {uploadError && !published && (
          <div className="ig-studio-error" role="alert">
            <span>{uploadError}</span>
            <button type="button" aria-label="Dismiss error" onClick={() => setUploadError(null)}>
              <CloseIcon size={14} />
            </button>
          </div>
        )}

        {published ? (
          <div className="ig-create-published ig-anim-rise">
            <div className="ig-create-published__ring">
              <CheckIcon size={36} />
            </div>
            <h3>Your {mode} has been shared</h3>
            <p>Live now on Feed.</p>
            <button
              type="button"
              className="ig-btn ig-btn--primary"
              style={{ marginTop: 8 }}
              onClick={() => setModal({ type: 'none' })}
            >
              Back to Feed
            </button>
          </div>
        ) : isStoryFullCamera ? (
          /* ================= STORY MODE (Full-bleed 9:16 Camera / Create / Boomerang / Layout) ================= */
          <div className="ig-story-cam-stage">
            {screenFlashing && <div className="ig-story-screen-flash" aria-hidden="true" />}

            <div
              className={`ig-story-cam-viewport ${boomerangPreview ? 'is-boomerang' : ''}`}
              style={storyTool === 'create' ? { background: activeGradient.css } : undefined}
            >
              {storyTool === 'create' ? (
                <div className="ig-story-create-canvas">
                  <textarea
                    className={`ig-story-create-textarea is-font-${storyFontStyle}`}
                    placeholder="Type something..."
                    maxLength={220}
                    value={storyText}
                    onChange={(e) => setStoryText(e.target.value)}
                  />
                  <div className="ig-story-font-pills">
                    {(['modern', 'classic', 'bold'] as const).map((fs) => (
                      <button
                        key={fs}
                        type="button"
                        className={storyFontStyle === fs ? 'is-active' : ''}
                        onClick={() => setStoryFontStyle(fs)}
                      >
                        {fs === 'modern' ? 'Modern' : fs === 'classic' ? 'Classic' : 'Bold'}
                      </button>
                    ))}
                  </div>
                </div>
              ) : storyTool === 'layout' ? (
                <div className="ig-story-layout-builder">
                  <div className="ig-story-layout-presets">
                    <button
                      type="button"
                      className={layoutPreset === '2-vertical' ? 'is-active' : ''}
                      onClick={() => setLayoutPreset('2-vertical')}
                    >
                      2 Split
                    </button>
                    <button
                      type="button"
                      className={layoutPreset === '4-grid' ? 'is-active' : ''}
                      onClick={() => setLayoutPreset('4-grid')}
                    >
                      4 Grid
                    </button>
                  </div>
                  <div className={`ig-story-layout-grid is-${layoutPreset}`}>
                    {Array.from({ length: layoutPreset === '2-vertical' ? 2 : 4 }, (_, idx) => {
                      const img = layoutSlots[idx];
                      return (
                        <button
                          key={idx}
                          type="button"
                          className="ig-story-layout-slot"
                          onClick={() => {
                            setActiveLayoutSlotIdx(idx);
                            layoutInputRef.current?.click();
                          }}
                        >
                          {img ? (
                            <>
                              <img src={img} alt={`Layout panel ${idx + 1}`} />
                              <span
                                className="ig-story-slot-clear"
                                role="button"
                                tabIndex={0}
                                aria-label="Remove panel photo"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLayoutSlots((prev) => prev.map((v, i) => (i === idx ? null : v)));
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.stopPropagation();
                                    setLayoutSlots((prev) => prev.map((v, i) => (i === idx ? null : v)));
                                  }
                                }}
                              >
                                <CloseIcon size={12} />
                              </span>
                            </>
                          ) : (
                            <span className="ig-story-slot-empty">
                              <PlusIcon size={24} />
                              <small>Photo {idx + 1}</small>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : cameraState === 'active' ? (
                <video
                  ref={attachCameraStream}
                  autoPlay
                  playsInline
                  muted
                  className={`ig-story-cam-video ${filterClass}`}
                  style={{ transform: cameraFacing === 'user' ? 'scaleX(-1)' : undefined }}
                />
              ) : (
                <div className="ig-story-cam-fallback">
                  <div className="ig-story-cam-fallback__icon">
                    <CameraIcon size={32} />
                  </div>
                  <h3>{cameraState === 'idle' ? 'Opening camera...' : 'Camera unavailable'}</h3>
                  <p>
                    {cameraError ||
                      'Take a photo, upload from your device, build a layout collage, or create a text story.'}
                  </p>
                  <div className="ig-story-cam-fallback__actions">
                    {cameraState === 'unavailable' && (
                      <button
                        type="button"
                        className="ig-btn ig-btn--primary"
                        onClick={() => setCameraRetryNonce((n) => n + 1)}
                      >
                        Retry camera
                      </button>
                    )}
                    <button
                      type="button"
                      className="ig-btn ig-btn--secondary"
                      onClick={() => cameraCaptureInputRef.current?.click()}
                    >
                      Take photo
                    </button>
                    <button
                      type="button"
                      className="ig-btn ig-btn--secondary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Upload photo
                    </button>
                    <button
                      type="button"
                      className="ig-btn ig-btn--secondary"
                      onClick={() => setStoryTool('create')}
                    >
                      Aa Text story
                    </button>
                  </div>
                </div>
              )}

              <div className="ig-story-cam-top">
                <button
                  type="button"
                  className="ig-story-cam-iconbtn"
                  aria-label="Close create dialog"
                  onClick={requestClose}
                >
                  <CloseIcon size={24} />
                </button>
                <button
                  type="button"
                  className={`ig-story-cam-iconbtn ${flashOn ? 'is-lit' : ''}`}
                  aria-label={flashOn ? 'Turn flash off' : 'Turn flash on'}
                  onClick={() => setFlashOn((f) => !f)}
                >
                  <FlashIcon off={!flashOn} size={22} />
                </button>
                <button
                  type="button"
                  className="ig-story-cam-iconbtn"
                  aria-label="Story settings"
                  onClick={() => setSettingsOpen((v) => !v)}
                >
                  <SettingsGearIcon size={22} />
                </button>
              </div>

              {settingsOpen && (
                <div className="ig-studio-popover">
                  <label className="ig-toggle-row">
                    <span>Close Friends only</span>
                    <input
                      type="checkbox"
                      checked={isCloseFriends}
                      onChange={(e) => setIsCloseFriends(e.target.checked)}
                    />
                  </label>
                  <button
                    type="button"
                    className="ig-studio-popover__btn"
                    onClick={() => {
                      setSettingsOpen(false);
                      fileInputRef.current?.click();
                    }}
                  >
                    Upload from device
                  </button>
                </div>
              )}

              <div className="ig-story-tool-rail">
                <button
                  type="button"
                  className={`ig-story-tool-btn ${storyTool === 'create' ? 'is-active' : ''}`}
                  onClick={() => setStoryTool((t) => (t === 'create' ? 'camera' : 'create'))}
                >
                  <span className="ig-story-tool-aa">Aa</span>
                  <span>Create</span>
                </button>

                {storyToolsExpanded && (
                  <>
                    <button
                      type="button"
                      className={`ig-story-tool-btn ${storyTool === 'boomerang' ? 'is-active' : ''}`}
                      onClick={() => setStoryTool((t) => (t === 'boomerang' ? 'camera' : 'boomerang'))}
                    >
                      <InfinityIcon size={22} />
                      <span>Boomerang</span>
                    </button>

                    <button
                      type="button"
                      className={`ig-story-tool-btn ${storyTool === 'layout' ? 'is-active' : ''}`}
                      onClick={() => setStoryTool((t) => (t === 'layout' ? 'camera' : 'layout'))}
                    >
                      <LayoutGridIcon size={21} />
                      <span>Layout</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className="ig-story-tool-btn ig-story-tool-toggle"
                  aria-label={storyToolsExpanded ? 'Collapse tools' : 'Expand tools'}
                  onClick={() => setStoryToolsExpanded((v) => !v)}
                >
                  <ChevronIcon dir={storyToolsExpanded ? 'down' : 'up'} size={18} />
                </button>
              </div>

              <div className="ig-story-shutter-row">
                <div className="ig-story-swatch-strip">
                  {storyTool === 'create' ? (
                    STORY_GRADIENTS.slice(0, 2).map((g, i) => (
                      <button
                        key={g.id}
                        type="button"
                        aria-label={`${g.label} gradient`}
                        className={`ig-story-swatch ${storyGradientIdx === i ? 'is-active' : ''}`}
                        style={{ background: g.css }}
                        onClick={() => setStoryGradientIdx(i)}
                      />
                    ))
                  ) : (
                    STORY_FILTER_CYCLE.slice(0, 1).map((f) => (
                      <button
                        key={f}
                        type="button"
                        aria-label="Original look"
                        className={`ig-story-swatch ${filter === f ? 'is-active' : ''}`}
                        onClick={() => setFilter(f)}
                      />
                    ))
                  )}
                </div>

                <button
                  id="story-shutter-btn"
                  type="button"
                  className={`ig-story-shutter ${storyTool === 'boomerang' ? 'is-boomerang' : ''}`}
                  aria-label={
                    storyTool === 'create'
                      ? 'Use text story'
                      : storyTool === 'layout'
                      ? 'Use layout collage'
                      : 'Capture story photo'
                  }
                  disabled={uploading}
                  onClick={() => void handleStoryShutter()}
                >
                  <span className="ig-story-shutter__inner">
                    {storyTool === 'create' || storyTool === 'layout' ? (
                      <ChevronIcon dir="right" size={24} />
                    ) : storyTool === 'boomerang' ? (
                      <InfinityIcon size={24} />
                    ) : null}
                  </span>
                </button>

                <div className="ig-story-swatch-strip">
                  {storyTool === 'create'
                    ? STORY_GRADIENTS.slice(2, 4).map((g, i) => (
                        <button
                          key={g.id}
                          type="button"
                          aria-label={`${g.label} gradient`}
                          className={`ig-story-swatch ${storyGradientIdx === i + 2 ? 'is-active' : ''}`}
                          style={{ background: g.css }}
                          onClick={() => setStoryGradientIdx(i + 2)}
                        />
                      ))
                    : STORY_FILTER_CYCLE.slice(1, 3).map((f) => (
                        <button
                          key={f}
                          type="button"
                          aria-label={`${f} filter`}
                          className={`ig-story-swatch is-filter-${f} ${filter === f ? 'is-active' : ''}`}
                          onClick={() => setFilter(f)}
                        />
                      ))}
                </div>
              </div>
            </div>

            <div className="ig-story-cam-dock">
              <button
                type="button"
                className="ig-story-gallery-btn"
                aria-label="Open device gallery"
                onClick={() => fileInputRef.current?.click()}
              >
                {sessionMedia[0] && !sessionMedia[0].isVideo ? (
                  <img src={sessionMedia[0].url} alt="" />
                ) : (
                  <GalleryIcon size={20} />
                )}
              </button>

              <nav className="ig-studio-mode-pill" aria-label="Create mode">
                {(['post', 'story'] as const).map((m) => (
                  <button
                    key={m}
                    id={`create-mode-${m}`}
                    type="button"
                    className={mode === m ? 'is-active' : ''}
                    onClick={() => handleModeChange(m)}
                  >
                    {m.toUpperCase()}
                  </button>
                ))}
              </nav>

              <button
                type="button"
                className="ig-story-cam-iconbtn"
                aria-label="Flip camera"
                onClick={() => setCameraFacing((f) => (f === 'user' ? 'environment' : 'user'))}
              >
                <FlipCameraIcon size={22} />
              </button>
            </div>
          </div>
        ) : step === 1 ? (
          /* ================= STEP 1: NEW POST / PHOTO PICKER ================= */
          <div className="ig-studio-step1">
            <div
              className={`ig-studio-crop-stage ${dragging ? 'is-dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              {activeAsset ? (
                <div
                  className="ig-studio-crop-frame"
                  style={{ aspectRatio: aspect.replace('/', ' / ') }}
                  onPointerDown={handlePreviewPointerDown}
                  onPointerMove={handlePreviewPointerMove}
                  onPointerUp={handlePreviewPointerUp}
                  onPointerCancel={handlePreviewPointerUp}
                >
                  {activeAsset.isVideo ? (
                    <video
                      src={activeAsset.url}
                      controls
                      muted
                      loop
                      playsInline
                      className={filterClass}
                      style={{ filter: customFilterStyle }}
                    />
                  ) : (
                    <img
                      src={activeAsset.url}
                      alt="Selected preview"
                      draggable={false}
                      className={filterClass}
                      style={{
                        filter: customFilterStyle,
                        transform: `translate(${panX * 0.25}%, ${panY * 0.25}%) scale(${zoom})`,
                      }}
                    />
                  )}

                  {!activeAsset.isVideo && (
                    <div className={`ig-crop-grid ${showGrid ? 'is-bright' : ''}`} aria-hidden="true">
                      <span className="v1" />
                      <span className="v2" />
                      <span className="h1" />
                      <span className="h2" />
                    </div>
                  )}

                  <button
                    type="button"
                    className="ig-crop-aspect-btn"
                    aria-label={`Change aspect ratio (currently ${aspect})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCycleAspect();
                    }}
                  >
                    <AspectCropIcon size={17} />
                    <span>{aspect.replace('/', ':')}</span>
                  </button>

                  {selectedAssets.length > 1 && (
                    <>
                      <span className="ig-carousel-count">
                        {previewIdx + 1}/{selectedAssets.length}
                      </span>
                      {previewIdx > 0 && (
                        <button
                          type="button"
                          className="ig-carousel-btn ig-carousel-btn--prev"
                          aria-label="Previous slide"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewIdx((i) => i - 1);
                          }}
                        >
                          <ChevronIcon dir="left" size={14} />
                        </button>
                      )}
                      {previewIdx < selectedAssets.length - 1 && (
                        <button
                          type="button"
                          className="ig-carousel-btn ig-carousel-btn--next"
                          aria-label="Next slide"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewIdx((i) => i + 1);
                          }}
                        >
                          <ChevronIcon dir="right" size={14} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="ig-create-empty-drop">
                  <UploadCloudIcon size={48} />
                  <h3>{uploading ? 'Optimizing your upload...' : 'Select photos or write a thread'}</h3>
                  <p>Upload up to 5 photos, or tap “Write” to post text, topics, or a poll.</p>
                  <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <label htmlFor="create-file-upload" className="ig-btn ig-btn--primary" style={{ cursor: 'pointer' }}>
                      Select photos
                    </label>
                    <button
                      type="button"
                      className="ig-btn ig-btn--secondary"
                      onClick={() => cameraCaptureInputRef.current?.click()}
                    >
                      Take photo
                    </button>
                    <button
                      type="button"
                      className="ig-btn ig-btn--secondary"
                      onClick={() => setStep(3)}
                    >
                      Write thread
                    </button>
                  </div>
                </div>
              )}

              {dragging && (
                <div className="ig-create-drop-overlay">
                  <UploadCloudIcon size={38} />
                  <span>Drop media to upload</span>
                </div>
              )}
            </div>

            <div className="ig-studio-picker-pane">
              <div className="ig-studio-quick-pills">
                <button
                  type="button"
                  className={`ig-studio-pill-btn ${draftsOpen ? 'is-active' : ''}`}
                  onClick={() => {
                    setDrafts(loadDrafts());
                    setDraftsOpen((v) => !v);
                  }}
                >
                  <DraftsIcon size={18} />
                  <span>Drafts{drafts.length > 0 ? ` (${drafts.length})` : ''}</span>
                </button>
                <button
                  type="button"
                  className="ig-studio-pill-btn"
                  onClick={() => {
                    setShowPoll(true);
                    setStep(3);
                  }}
                >
                  <PollIcon size={18} />
                  <span>Poll</span>
                </button>
              </div>

              {draftsOpen && (
                <div className="ig-studio-inline-drawer">
                  <div className="ig-studio-drawer-head">
                    <strong>Saved Drafts</strong>
                    <button type="button" onClick={() => setDraftsOpen(false)}>
                      Done
                    </button>
                  </div>
                  {drafts.length === 0 ? (
                    <p className="ig-studio-muted">No drafts yet. Save any post to resume later.</p>
                  ) : (
                    <div className="ig-studio-drafts-list">
                      {drafts.map((d) => (
                        <div key={d.id} className="ig-studio-draft-row">
                          <button type="button" className="ig-studio-draft-load" onClick={() => handleApplyDraft(d)}>
                            {d.thumbnail ? (
                              <img src={d.thumbnail} alt="" />
                            ) : (
                              <span className="ig-studio-draft-thumb">{d.mode.toUpperCase()}</span>
                            )}
                            <div>
                              <strong>{d.caption || `Untitled ${d.mode}`}</strong>
                              <small>{d.mode} · {d.filter}</small>
                            </div>
                          </button>
                          <button
                            type="button"
                            aria-label="Delete draft"
                            className="ig-icon-btn"
                            onClick={() => handleDeleteDraft(d.id)}
                          >
                            <TrashIcon size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeAsset && !activeAsset.isVideo && (
                <div className="ig-studio-zoom-bar">
                  <span>Zoom</span>
                  <input
                    type="range"
                    className="ig-range-slider"
                    min={1}
                    max={2.4}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => {
                      setZoom(Number(e.target.value));
                      setShowGrid(true);
                    }}
                    onPointerUp={() => setShowGrid(false)}
                  />
                  <span>{Math.round(zoom * 100)}%</span>
                </div>
              )}

              <div className="ig-studio-subbar">
                <div className="ig-studio-recents-wrap">
                  <button
                    type="button"
                    className="ig-studio-recents-btn"
                    onClick={() => setRecentsMenuOpen((v) => !v)}
                  >
                    <span>
                      {mediaFilter === 'all' ? 'Recents' : mediaFilter === 'photos' ? 'Photos' : 'Videos'}
                    </span>
                    <ChevronIcon dir="down" size={14} />
                  </button>

                  {recentsMenuOpen && (
                    <div className="ig-studio-recents-menu">
                      <button type="button" onClick={() => { setMediaFilter('all'); setRecentsMenuOpen(false); }}>
                        All session media
                      </button>
                      <button type="button" onClick={() => { setMediaFilter('photos'); setRecentsMenuOpen(false); }}>
                        Photos only
                      </button>
                      <button type="button" onClick={() => { setMediaFilter('videos'); setRecentsMenuOpen(false); }}>
                        Videos only
                      </button>
                      <button type="button" onClick={() => { setRecentsMenuOpen(false); fileInputRef.current?.click(); }}>
                        + Add from device
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className={`ig-studio-select-pill ${multiSelect ? 'is-active' : ''}`}
                  onClick={() => {
                    setMultiSelect((prev) => {
                      const next = !prev;
                      if (!next && selectedIds.length > 1) {
                        setSelectedIds([selectedIds[0]]);
                        setPreviewIdx(0);
                      }
                      return next;
                    });
                  }}
                >
                  <MultiSelectIcon size={15} />
                  <span>{multiSelect && selectedIds.length > 0 ? `Select (${selectedIds.length}/5)` : 'Select'}</span>
                </button>
              </div>

              <div className="ig-studio-grid is-post-grid">
                <button
                  type="button"
                  className="ig-studio-tile ig-studio-tile--action"
                  aria-label="Open camera"
                  onClick={() => cameraCaptureInputRef.current?.click()}
                >
                  <CameraIcon size={24} />
                  <span>Camera</span>
                </button>

                <button
                  type="button"
                  className="ig-studio-tile ig-studio-tile--action"
                  aria-label="Add photos from device"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <PlusIcon size={24} />
                  <span>{uploading ? 'Loading...' : 'Add media'}</span>
                </button>

                {filteredMedia.map((item) => {
                  const selIndex = selectedIds.indexOf(item.id);
                  const isSelected = selIndex >= 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`ig-studio-tile ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => handleTileClick(item)}
                    >
                      {item.isVideo ? (
                        <>
                          <video src={item.url} muted playsInline />
                          <span className="ig-studio-tile-play" aria-hidden="true">
                            <PlayIcon size={12} />
                          </span>
                        </>
                      ) : (
                        <img src={item.url} alt={item.name} />
                      )}

                      {multiSelect ? (
                        <span className={`ig-studio-tile-badge ${isSelected ? 'is-numbered' : ''}`}>
                          {isSelected ? selIndex + 1 : ''}
                        </span>
                      ) : (
                        isSelected && (
                          <span className="ig-studio-tile-badge is-numbered">
                            <CheckIcon size={12} />
                          </span>
                        )
                      )}

                      <span
                        className="ig-studio-tile-rm"
                        role="button"
                        tabIndex={0}
                        aria-label="Remove item"
                        onClick={(e) => handleRemoveSessionAsset(item.id, e)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            handleRemoveSessionAsset(item.id, e as unknown as React.MouseEvent);
                          }
                        }}
                      >
                        <CloseIcon size={10} />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="ig-studio-mode-dock">
                <nav className="ig-studio-mode-pill" aria-label="Create mode">
                  {(['post', 'story'] as const).map((m) => (
                    <button
                      key={m}
                      id={`create-mode-${m}`}
                      type="button"
                      className={mode === m ? 'is-active' : ''}
                      onClick={() => handleModeChange(m)}
                    >
                      {m.toUpperCase()}
                    </button>
                  ))}
                </nav>
              </div>
            </div>
          </div>
        ) : (
          /* ================= STEP 2 (EDIT) & STEP 3 (SHARE / THREAD / QUOTE / POLL) ================= */
          <div className={`ig-studio-edit-body ${!activeAsset ? 'is-text-only' : ''}`}>
            {activeAsset && (
              <div className="ig-studio-edit-preview">
                <div
                  className="ig-create-preview-frame"
                  style={{ aspectRatio: mode === 'story' ? '9 / 16' : aspect.replace('/', ' / ') }}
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
                      style={{
                        filter: customFilterStyle,
                        transform:
                          mode === 'post' ? `translate(${panX * 0.25}%, ${panY * 0.25}%) scale(${zoom})` : undefined,
                      }}
                    />
                  )}
                  {mode === 'story' && stickerText && <div className="ig-story-sticker">{stickerText}</div>}
                </div>
              </div>
            )}

            <div key={step} className="ig-create-controls ig-anim-rise">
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
                      <div><span>Brightness</span><span>{Math.round((brightness - 1) * 100)}</span></div>
                      <input type="range" className="ig-range-slider" min={0.7} max={1.3} step={0.05} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} />
                    </label>
                    <label className="ig-slider-row">
                      <div><span>Contrast</span><span>{Math.round((contrast - 1) * 100)}</span></div>
                      <input type="range" className="ig-range-slider" min={0.7} max={1.4} step={0.05} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} />
                    </label>
                    <label className="ig-slider-row">
                      <div><span>Saturation</span><span>{Math.round((saturate - 1) * 100)}</span></div>
                      <input type="range" className="ig-range-slider" min={0} max={1.6} step={0.05} value={saturate} onChange={(e) => setSaturate(Number(e.target.value))} />
                    </label>
                    <label className="ig-slider-row">
                      <div><span>Warmth</span><span>{Math.round(warmth * 100)}</span></div>
                      <input type="range" className="ig-range-slider" min={0} max={1} step={0.05} value={warmth} onChange={(e) => setWarmth(Number(e.target.value))} />
                    </label>
                    <label className="ig-slider-row">
                      <div><span>Fade</span><span>{Math.round(fade * 100)}</span></div>
                      <input type="range" className="ig-range-slider" min={0} max={1} step={0.05} value={fade} onChange={(e) => setFade(Number(e.target.value))} />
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
                    {mode === 'post' && (
                      <input
                        type="text"
                        maxLength={32}
                        className="hy-topic-input"
                        placeholder="› Add topic"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                      />
                    )}
                  </div>

                  <div className="up-ac-anchor">
                    <textarea
                      id="create-caption-input"
                      className="ig-input-field"
                      rows={activeAsset ? 4 : 5}
                      maxLength={maxCaption}
                      placeholder={
                        mode === 'story'
                          ? 'Add a caption to your story...'
                          : quotedPost
                          ? 'Add your commentary...'
                          : "What's new? Share a post, #hashtag, @mention, or link..."
                      }
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      autoFocus={!activeAsset}
                    />
                    <SmartAutocomplete
                      value={caption}
                      users={db.users}
                      hashtags={allHashtags}
                      onSelect={(next) => setCaption(next.slice(0, maxCaption))}
                      position="below"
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
                      <span>{caption.length}/{maxCaption}</span>
                    </div>
                  </div>

                  {quotedPost && quotedAuthor && (
                    <div className="hy-quote-card">
                      <div className="hy-quote-head">
                        <img src={quotedAuthor.avatar} alt={quotedAuthor.username} />
                        <strong>{quotedAuthor.fullName}</strong>
                        {quotedAuthor.verified && <VerifiedBadge size={12} />}
                        <span>@{quotedAuthor.username} · {quotedPost.createdAt}</span>
                      </div>
                      {quotedPost.caption && <p className="hy-quote-text">{quotedPost.caption.replace(/\s*\[\[song:[\s\S]*?(?:\]\]|$)/gi, '').trim().slice(0, 160)}</p>}
                      {quotedPost.media[0] && (
                        <img src={quotedPost.media[0].src} alt={(quotedPost.media[0].alt || '').replace(/\s*\[\[song:[\s\S]*?(?:\]\]|$)/gi, '').trim() || 'Shared photo'} className="hy-quote-img" />
                      )}
                    </div>
                  )}

                  {mode === 'post' && showPoll && (
                    <div className="hy-composer-poll">
                      {pollOptions.map((opt, idx) => (
                        <div key={idx} className="hy-composer-poll-row">
                          <input
                            type="text"
                            maxLength={60}
                            placeholder={`Option ${idx + 1}`}
                            value={opt}
                            onChange={(e) =>
                              setPollOptions((prev) =>
                                prev.map((v, i) => (i === idx ? e.target.value : v))
                              )
                            }
                          />
                          {pollOptions.length > 2 && (
                            <button
                              type="button"
                              aria-label="Remove option"
                              onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                            >
                              <CloseIcon size={14} />
                            </button>
                          )}
                        </div>
                      ))}
                      <div className="hy-composer-poll-foot">
                        {pollOptions.length < 4 && (
                          <button
                            type="button"
                            className="ig-link-blue"
                            style={{ fontSize: 12 }}
                            onClick={() => setPollOptions((prev) => [...prev, ''])}
                          >
                            + Add option
                          </button>
                        )}
                        <button
                          type="button"
                          style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}
                          onClick={() => {
                            setShowPoll(false);
                            setPollOptions(['', '']);
                          }}
                        >
                          Remove poll
                        </button>
                      </div>
                    </div>
                  )}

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
                        <span>Photo story duration</span>
                        <select
                          value={storyDurationMs}
                          onChange={(e) => setStoryDurationMs(Number(e.target.value))}
                          aria-label="Photo story duration"
                        >
                          <option value={5000}>5 seconds</option>
                          <option value={10000}>10 seconds</option>
                          <option value={15000}>15 seconds</option>
                          <option value={30000}>30 seconds</option>
                        </select>
                      </label>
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
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="hy-pill"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <GalleryIcon size={14} />
                          <span>{selectedAssets.length > 0 ? 'Add photo' : 'Attach photo'}</span>
                        </button>
                        <button
                          type="button"
                          className={`hy-pill ${showPoll ? 'is-active' : ''}`}
                          onClick={() => setShowPoll((v) => !v)}
                        >
                          <PollIcon size={14} />
                          <span>Poll</span>
                        </button>
                      </div>

                      <div className="ig-studio-meta-grid">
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
                          <option value="General">General</option>
                          <option value="Tech">Tech</option>
                          <option value="Design">Design</option>
                          <option value="Photography">Photography</option>
                          <option value="News">News</option>
                          <option value="Sports">Sports</option>
                        </select>
                      </div>

                      <label className="ig-toggle-row">
                        <span>Turn off replies</span>
                        <input
                          type="checkbox"
                          checked={commentsDisabled}
                          onChange={(e) => setCommentsDisabled(e.target.checked)}
                        />
                      </label>
                    </>
                  )}

                  <div className="ig-studio-share-actions">
                    <button type="button" className="ig-btn ig-btn--secondary" onClick={handleSaveDraft}>
                      Save draft
                    </button>
                    <button
                      type="button"
                      className="ig-btn ig-btn--primary"
                      disabled={(mode === 'post' ? !canPublishPost : selectedAssets.length === 0) || publishing}
                      onClick={() => void handlePublish()}
                    >
                      {publishing ? 'Sharing...' : quotedPost ? 'Post quote' : `Share ${mode}`}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {confirmDiscard && (
          <div className="ig-studio-discard-backdrop" onClick={() => setConfirmDiscard(false)}>
            <div className="ig-studio-discard-card" onClick={(e) => e.stopPropagation()}>
              <h3>Discard {mode}?</h3>
              <p>If you leave now, your edits won’t be shared. You can save them as a draft.</p>
              <button
                type="button"
                className="ig-studio-discard-btn is-danger"
                onClick={() => {
                  stopCameraStream();
                  setModal({ type: 'none' });
                }}
              >
                Discard
              </button>
              <button type="button" className="ig-studio-discard-btn" onClick={handleSaveDraft}>
                Save draft
              </button>
              <button type="button" className="ig-studio-discard-btn" onClick={() => setConfirmDiscard(false)}>
                Keep editing
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
