import React, { useEffect, useRef, useState } from 'react';

const MAX_REEL_BYTES = 20 * 1024 * 1024;
const DRAFT_DB = 'feed-reel-creator';
const DRAFT_STORE = 'drafts';

type CreatorStage = 'picker' | 'drafts' | 'templates' | 'preview' | 'editor' | 'share' | 'more';
type QuickTool = 'audio' | 'text' | 'voice' | 'captions' | 'stickers' | null;

interface ReelDraft {
  id: string;
  files: File[];
  caption: string;
  createdAt: number;
}

interface ReelsCreatorFlowProps {
  onClose: () => void;
  onPublish: (files: File[], caption: string) => void;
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
        if (!database.objectStoreNames.contains(DRAFT_STORE)) {
          database.createObjectStore(DRAFT_STORE, { keyPath: 'id' });
        }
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

const CreatorIcon: React.FC<{ name: string; size?: number }> = ({ name, size = 21 }) => {
  const paths: Record<string, React.ReactNode> = {
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    back: <><path d="M19 12H5M12 19l-7-7 7-7" /></>,
    gear: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z" transform="translate(-1 -1) scale(1.08)" /></>,
    camera: <><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.2-1.5h4.6L15.5 6h2A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5Z" /><circle cx="12" cy="13" r="3.4" /></>,
    grid: <><rect x="4" y="4" width="6" height="7" rx="1" /><rect x="14" y="4" width="6" height="7" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>,
    drafts: <><rect x="4" y="4" width="12" height="15" rx="2" /><path d="M8 8h4M8 12h4M16 9h3a1 1 0 0 1 1 1v9" /><path d="M9 22h8" /></>,
    layers: <><rect x="4" y="5" width="12" height="14" rx="2" /><path d="M8 3h10a2 2 0 0 1 2 2v12M8 9h4M8 13h4" /></>,
    video: <><rect x="3" y="5" width="14" height="14" rx="2" /><path d="m17 10 4-2v8l-4-2Z" /></>,
    audio: <><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>,
    text: <><path d="M4 6V4h16v2M12 4v16M8 20h8" /></>,
    mic: <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" /></>,
    captions: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M7 10h4M7 14h2M14 10h3M14 14h3" /></>,
    sticker: <><path d="M20 13v-6a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h6" /><path d="M14 20v-4a2 2 0 0 1 2-2h4" /><path d="M14 20 20 14" /><path d="M8 9h8M8 13h4" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    tag: <><path d="m3 12 9-9h8v8l-9 9Z" /><circle cx="16" cy="7" r="1" /></>,
    link: <><path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.2 1.2M14 11a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1.2-1.2" /></>,
    globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    download: <><path d="M12 3v12m-5-5 5 5 5-5M4 18v3h16v-3" /></>,
    shield: <><path d="M12 3 20 6v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6Z" /><path d="m9 12 2 2 4-4" /></>,
    spark: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7Z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8Z" /></>,
    more: <><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.video}</svg>;
};

const formatDuration = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const minutes = Math.floor(seconds / 60);
  return minutes + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
};

export const ReelsCreatorFlow: React.FC<ReelsCreatorFlowProps> = ({
  onClose,
  onPublish,
  uploading,
  uploadProgress,
  uploadError,
  storageReady,
}) => {
  const [stage, setStage] = useState<CreatorStage>('picker');
  const [moreOrigin, setMoreOrigin] = useState<'picker' | 'share'>('share');
  const [files, setFiles] = useState<File[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [multiSelect, setMultiSelect] = useState(false);
  const [caption, setCaption] = useState('');
  const [localError, setLocalError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [duration, setDuration] = useState(0);
  const [tool, setTool] = useState<QuickTool>(null);
  const [drafts, setDrafts] = useState<ReelDraft[]>([]);
  const [draftsReady, setDraftsReady] = useState(true);
  const [templateName, setTemplateName] = useState('');
  const [overlayText, setOverlayText] = useState('');
  const [sticker, setSticker] = useState('✨');
  const [location, setLocation] = useState('');
  const [taggedPeople, setTaggedPeople] = useState('');
  const [link, setLink] = useState('');
  const [audioName, setAudioName] = useState('Original audio');
  const [audience, setAudience] = useState('Everyone');
  const [aiLabel, setAiLabel] = useState(false);
  const [trial, setTrial] = useState(false);
  const [shareThreads, setShareThreads] = useState(false);
  const [shareFacebook, setShareFacebook] = useState(false);
  const [shareWhatsApp, setShareWhatsApp] = useState(false);
  const [shareStory, setShareStory] = useState(false);
  const [allowSchedule, setAllowSchedule] = useState(false);
  const [highestQuality, setHighestQuality] = useState(false);
  const [allowTemplates, setAllowTemplates] = useState(true);
  const [showLikes, setShowLikes] = useState(true);
  const [showShares, setShowShares] = useState(true);
  const [allowDownloads, setAllowDownloads] = useState(false);
  const [sharePart, setSharePart] = useState(1);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const shareScrollRef = useRef<HTMLDivElement>(null);

  const activeFile = files[activeIndex] || null;

  useEffect(() => {
    void getDraftRecords().then(setDrafts).catch(() => setDraftsReady(false));
  }, []);

  useEffect(() => {
    if (!activeFile) {
      setPreviewUrl('');
      setDuration(0);
      return;
    }
    const url = URL.createObjectURL(activeFile);
    setPreviewUrl(url);
    setDuration(0);
    return () => URL.revokeObjectURL(url);
  }, [activeFile]);

  useEffect(() => {
    if (stage === 'share' && shareScrollRef.current) shareScrollRef.current.scrollTop = 0;
  }, [stage, sharePart]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !uploading) {
        if (stage === 'more') setStage(moreOrigin);
        else if (stage === 'editor' || stage === 'share' || stage === 'templates' || stage === 'drafts') setStage('picker');
        else if (stage === 'preview') setStage('picker');
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, uploading, onClose]);

  const reloadDrafts = async () => {
    try {
      setDrafts(await getDraftRecords());
      setDraftsReady(true);
    } catch {
      setDraftsReady(false);
    }
  };

  const handleFileSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files || []);
    event.currentTarget.value = '';
    if (!selected.length) return;
    const rejected = selected.find((file) => {
      const isMp4 = file.type === 'video/mp4' || file.name.toLowerCase().endsWith('.mp4');
      return !isMp4 || file.size > MAX_REEL_BYTES;
    });
    if (rejected) {
      setLocalError(!rejected.name.toLowerCase().endsWith('.mp4') && rejected.type !== 'video/mp4'
        ? 'Choose MP4 video clips. Other formats are not supported yet.'
        : rejected.name + ' is over the 20 MB upload limit.');
      return;
    }
    setLocalError('');
    const nextFiles = multiSelect ? selected : [selected[0]];
    setFiles(nextFiles);
    setActiveIndex(0);
    setStage('preview');
  };

  const saveDraft = async () => {
    if (!files.length) {
      setLocalError('Choose a video before saving a draft.');
      return;
    }
    try {
      const draft: ReelDraft = {
        id: 'draft-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
        files,
        caption: caption.slice(0, 1000),
        createdAt: Date.now(),
      };
      await putDraftRecord(draft);
      await reloadDrafts();
      setStage('drafts');
      setLocalError('');
    } catch {
      setLocalError('Draft storage is unavailable. Check device storage and try again.');
    }
  };

  const openDraft = (draft: ReelDraft) => {
    setFiles(draft.files || []);
    setCaption(draft.caption || '');
    setActiveIndex(0);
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

  const openPicker = (camera: boolean) => {
    if (camera) cameraInputRef.current?.click();
    else fileInputRef.current?.click();
  };

  const publish = () => {
    if (!files.length || uploading) return;
    const invalid = files.find((file) => file.size > MAX_REEL_BYTES);
    if (invalid) {
      setLocalError(invalid.name + ' is over the 20 MB upload limit.');
      setSharePart(1);
      return;
    }
    onPublish(files, caption.slice(0, 1000));
  };

  const updatePlayhead = (event: React.ChangeEvent<HTMLInputElement>) => {
    const video = previewVideoRef.current;
    const nextTime = Number(event.currentTarget.value);
    if (video && Number.isFinite(nextTime)) video.currentTime = nextTime;
  };

  const pageTitle = stage === 'picker' ? 'New reel'
    : stage === 'drafts' ? 'Drafts'
    : stage === 'templates' ? 'Templates'
    : stage === 'preview' ? 'Preview'
    : stage === 'editor' ? 'Edit video'
    : stage === 'more' ? 'More options'
    : 'New reel';

  const isImmersive = stage === 'picker' || stage === 'preview' || stage === 'editor';
  const isBackStage = stage === 'share' || stage === 'more' || stage === 'drafts' || stage === 'templates';

  const closeOrBack = () => {
    if (uploading) return;
    if (stage === 'more') setStage(moreOrigin);
    else if (stage === 'share') setStage('preview');
    else if (stage === 'editor') setStage('preview');
    else if (stage === 'drafts' || stage === 'templates' || stage === 'preview') setStage('picker');
    else onClose();
  };

  const renderToggle = (checked: boolean, onChange: (value: boolean) => void, label: string) => (
    <button type="button" className={'fr-create-toggle ' + (checked ? 'is-on' : '')} onClick={() => onChange(!checked)} aria-label={label} aria-pressed={checked}>
      <span />
    </button>
  );

  return (
    <div className={'fr-create-flow ' + (isImmersive ? 'is-immersive' : 'is-form')} role="dialog" aria-modal="true" aria-label="Create a Reel">
      <header className={'fr-create-header ' + (stage === 'picker' ? 'is-picker' : (isBackStage || stage === 'editor' ? 'is-pushed' : ''))}>
        <button type="button" className="fr-create-header-action" onClick={closeOrBack} aria-label={isBackStage ? 'Go back' : 'Close creator'} disabled={uploading}>
          <CreatorIcon name={isBackStage || stage === 'editor' || stage === 'share' ? 'back' : 'close'} size={22} />
        </button>
        <strong>{pageTitle}</strong>
        {stage === 'picker' ? (
          <button type="button" className="fr-create-header-action" onClick={() => { setMoreOrigin('picker'); setStage('more'); }} aria-label="Creator settings">
            <CreatorIcon name="gear" size={20} />
          </button>
        ) : stage === 'preview' ? (
          <button type="button" className="fr-create-header-text" onClick={() => setStage('editor')}>Edit</button>
        ) : stage === 'share' ? (
          <span className="fr-create-step">PUBLISH</span>
        ) : (
          <span className="fr-create-step">{stage === 'more' ? 'SETTINGS' : ''}</span>
        )}
      </header>

      <input ref={fileInputRef} type="file" accept="video/mp4,.mp4" multiple={multiSelect} onChange={handleFileSelection} hidden />
      <input ref={cameraInputRef} type="file" accept="video/mp4,.mp4" capture="environment" onChange={handleFileSelection} hidden />

      {stage === 'picker' && (
        <div className="fr-create-picker fr-create-scroll">
          <div className="fr-create-shortcuts">
            <button type="button" onClick={() => { void reloadDrafts(); setStage('drafts'); }}>
              <CreatorIcon name="drafts" size={19} />
              <span>Drafts <b>· {drafts.length}</b></span>
            </button>
            <button type="button" onClick={() => setStage('templates')}>
              <CreatorIcon name="layers" size={19} />
              <span>Templates</span>
            </button>
          </div>

          <div className="fr-create-gallery-bar">
            <button type="button" className="fr-create-album"><span>Recents</span><span>⌄</span></button>
            <button type="button" className={'fr-create-select ' + (multiSelect ? 'is-selected' : '')} onClick={() => setMultiSelect((value) => !value)}>
              <CreatorIcon name="layers" size={16} /> {multiSelect ? 'Done' : 'Select'}
            </button>
          </div>

          <div className="fr-create-gallery-grid">
            <button type="button" className="fr-create-media-tile is-camera" onClick={() => openPicker(true)}>
              <CreatorIcon name="camera" size={27} />
              <span>Camera</span>
            </button>
            {files.length > 0 ? files.map((file, index) => (
              <button type="button" className={'fr-create-media-tile is-picked ' + (activeIndex === index ? 'is-active' : '')} key={file.name + file.lastModified + index} onClick={() => { setActiveIndex(index); setStage('preview'); }}>
                <span className="fr-create-media-placeholder"><CreatorIcon name="video" size={25} /></span>
                <small>{file.name}</small>
                {multiSelect && <i>{index + 1}</i>}
              </button>
            )) : (
              <button type="button" className="fr-create-media-tile is-add" onClick={() => openPicker(false)}>
                <CreatorIcon name="grid" size={25} />
                <span>Choose from device</span>
              </button>
            )}
            <button type="button" className="fr-create-media-tile is-add" onClick={() => openPicker(false)}>
              <CreatorIcon name="video" size={23} />
              <span>{files.length ? 'Add videos' : 'Browse videos'}</span>
            </button>
          </div>

          {multiSelect && <p className="fr-create-hint">Batch mode is on. Each selected clip will publish as its own Reel.</p>}
          {templateName && <p className="fr-create-template-chip"><CreatorIcon name="spark" size={14} /> {templateName} selected</p>}
          <p className="fr-create-picker-note">Your device gallery opens when you choose videos. MP4 · up to 20 MB per Reel.</p>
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
              <div className="fr-create-draft-thumb"><CreatorIcon name="video" size={26} /></div>
              <div className="fr-create-draft-info">
                <strong>{draft.files.length > 1 ? draft.files.length + ' clips' : draft.files[0]?.name || 'Reel draft'}</strong>
                <span>{new Date(draft.createdAt).toLocaleString()} · {draft.caption ? draft.caption.slice(0, 52) : 'No caption yet'}</span>
              </div>
              <button type="button" onClick={() => openDraft(draft)}>Open</button>
              <button type="button" className="fr-create-icon-button" onClick={() => void removeDraft(draft.id)} aria-label="Delete draft"><CreatorIcon name="close" size={16} /></button>
            </article>
          ))}
          <button type="button" className="fr-create-secondary-wide" onClick={() => setStage('picker')}>Back to gallery</button>
        </div>
      )}

      {stage === 'templates' && (
        <div className="fr-create-scroll fr-create-list-page">
          <p className="fr-create-intro">Start with a simple structure, then add your own video.</p>
          <div className="fr-create-template-grid">
            {[
              { name: 'Quick cut', detail: 'Short, energetic sequence', time: '00:15', icon: '✦' },
              { name: 'Story mode', detail: 'A beginning, middle and end', time: '00:30', icon: '◫' },
              { name: 'Beat edit', detail: 'A rhythm-first layout', time: '00:20', icon: '♫' },
              { name: 'Daily moments', detail: 'A clean personal recap', time: '00:45', icon: '▣' },
            ].map((template) => (
              <button type="button" className="fr-create-template-card" key={template.name} onClick={() => { setTemplateName(template.name); setStage('picker'); window.setTimeout(() => fileInputRef.current?.click(), 80); }}>
                <span>{template.icon}</span>
                <strong>{template.name}</strong>
                <small>{template.detail}</small>
                <i>{template.time}</i>
              </button>
            ))}
          </div>
          <p className="fr-create-picker-note">Templates are visual starting points; your original video remains unchanged.</p>
        </div>
      )}

      {stage === 'preview' && (
        <div className="fr-create-preview-stage">
          <div className="fr-create-preview-wrap">
            {previewUrl ? (
              <video ref={previewVideoRef} className="fr-create-preview-video" src={previewUrl} controls playsInline onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)} />
            ) : (
              <div className="fr-create-preview-empty"><CreatorIcon name="video" size={34} /><span>Select a video to preview</span></div>
            )}
            {overlayText && <div className="fr-create-text-overlay">{overlayText}</div>}
            {sticker !== '✨' && <div className="fr-create-sticker-overlay">{sticker}</div>}
          </div>
          <div className="fr-create-clip-count">
            <span>{files.length > 1 ? files.length + ' clips selected' : activeFile?.name || 'Preview your Reel'}</span>
            <span>{formatDuration(duration)}{activeFile ? ' · ' + (activeFile.size / (1024 * 1024)).toFixed(1) + ' MB' : ''}</span>
          </div>
          {files.length > 1 && (
            <div className="fr-create-clip-strip">
              {files.map((file, index) => (
                <button type="button" className={activeIndex === index ? 'is-active' : ''} key={file.name + file.lastModified + index} onClick={() => setActiveIndex(index)}>
                  <span>{index + 1}</span><small>{file.name}</small>
                </button>
              ))}
            </div>
          )}
          <div className="fr-create-tool-dock">
            {([
              ['audio', 'Audio', 'audio'],
              ['text', 'Text', 'text'],
              ['voice', 'Voice', 'mic'],
              ['captions', 'Captions', 'captions'],
              ['stickers', 'Stickers', 'sticker'],
            ] as const).map(([key, label, icon]) => (
              <button type="button" className={tool === key ? 'is-active' : ''} key={key} onClick={() => setTool(tool === key ? null : key)}>
                <span><CreatorIcon name={icon} size={22} /></span><small>{label}</small>
              </button>
            ))}
          </div>
          {tool && (
            <div className="fr-create-tool-panel">
              <div className="fr-create-tool-panel-head">
                <strong>{tool === 'audio' ? 'Audio' : tool === 'text' ? 'Text overlay' : tool === 'voice' ? 'Voice' : tool === 'captions' ? 'Captions' : 'Stickers'}</strong>
                <button type="button" onClick={() => setTool(null)} aria-label="Close tool"><CreatorIcon name="close" size={18} /></button>
              </div>
              {tool === 'text' ? (
                <input value={overlayText} onChange={(event) => setOverlayText(event.target.value.slice(0, 70))} placeholder="Add text to preview…" maxLength={70} />
              ) : tool === 'stickers' ? (
                <div className="fr-create-sticker-choices">{['✨', '🔥', '❤️', '😂', '🌙', '⚡'].map((item) => <button type="button" className={sticker === item ? 'is-active' : ''} key={item} onClick={() => setSticker(item)}>{item}</button>)}</div>
              ) : (
                <p>{tool === 'audio' ? 'Original audio stays with your selected video.' : tool === 'voice' ? 'Voice recording controls will be added to the full editor.' : 'Caption overlays can be added in the full editor.'}</p>
              )}
              <span className="fr-create-tool-note">Quick preview controls · the uploaded MP4 remains unchanged.</span>
            </div>
          )}
          {localError && <div className="fr-create-error">{localError}</div>}
          <footer className="fr-create-footer fr-create-preview-footer">
            <button type="button" className="fr-create-muted-cta" onClick={() => setStage('editor')}>Edit video</button>
            <button type="button" className="fr-create-primary-cta" disabled={!files.length} onClick={() => { setTool(null); setStage('share'); }}>Next <span>→</span></button>
          </footer>
        </div>
      )}

      {stage === 'editor' && (
        <div className="fr-create-editor-stage">
          <div className="fr-create-editor-preview">
            {previewUrl && <video ref={previewVideoRef} src={previewUrl} controls playsInline className="fr-create-preview-video" />}
            {overlayText && <span className="fr-create-text-overlay">{overlayText}</span>}
          </div>
          <div className="fr-create-editor-meta"><strong>Timeline</strong><span>{formatDuration(duration)} · {files.length} clip{files.length === 1 ? '' : 's'}</span></div>
          <div className="fr-create-timeline">
            {files.map((file, index) => (
              <button type="button" className={activeIndex === index ? 'is-active' : ''} key={file.name + file.lastModified + index} onClick={() => setActiveIndex(index)}>
                <span className="fr-create-timeline-thumb"><CreatorIcon name="video" size={17} /></span>
                <small>{file.name}</small>
              </button>
            ))}
          </div>
          <label className="fr-create-scrubber">Preview position
            <input type="range" min="0" max={Math.max(duration, 0.1)} step="0.1" defaultValue="0" onChange={updatePlayhead} />
          </label>
          <div className="fr-create-editor-tools">
            <button type="button" onClick={() => setTool('audio')}><CreatorIcon name="audio" size={19} /> Audio</button>
            <button type="button" onClick={() => setTool('text')}><CreatorIcon name="text" size={19} /> Text</button>
            <button type="button" onClick={() => setTool('captions')}><CreatorIcon name="captions" size={19} /> Captions</button>
            <button type="button" onClick={() => setStage('preview')}>Done</button>
          </div>
          <p className="fr-create-tool-note">Timeline preview only. FEED keeps the selected source MP4 intact during publishing.</p>
        </div>
      )}

      {stage === 'share' && (
        <div className="fr-create-share-page">
          <div className="fr-create-share-scroll" ref={shareScrollRef}>
            <div className="fr-create-cover-block">
              <div className="fr-create-cover-card">
                {previewUrl ? <video src={previewUrl} muted playsInline /> : <CreatorIcon name="video" size={27} />}
                <span>Edit cover</span>
              </div>
            </div>

            <section className="fr-create-section">
              <label className="fr-create-caption-label" htmlFor="fr-create-caption">Write a caption</label>
              <textarea id="fr-create-caption" value={caption} onChange={(event) => setCaption(event.target.value.slice(0, 1000))} maxLength={1000} placeholder="Write a caption and add hashtags…" rows={4} />
              <div className="fr-create-caption-count">{caption.length}/1000</div>
              <div className="fr-create-chip-row">
                <button type="button" onClick={() => setCaption((value) => value + (value.endsWith(' ') || !value ? '' : ' ') + '#')}># Hashtags</button>
                <button type="button" onClick={() => setLink((value) => value ? '' : 'https://')}>Link a reel</button>
                <button type="button" onClick={() => setCaption((value) => value + (value.endsWith(' ') || !value ? '' : ' ') + 'Poll: ')}>Poll</button>
                <button type="button" onClick={() => setCaption((value) => value + (value.endsWith(' ') || !value ? '' : ' ') + 'Prompt: ')}>Prompt</button>
              </div>
              {link && <input className="fr-create-inline-input" value={link} onChange={(event) => setLink(event.target.value)} placeholder="Paste a link…" />}
            </section>

            <section className="fr-create-section fr-create-row-section">
              <label className="fr-create-field-row"><span><CreatorIcon name="tag" size={21} /> Tag people</span><input value={taggedPeople} onChange={(event) => setTaggedPeople(event.target.value)} placeholder="Add usernames" /></label>
              <div className="fr-create-field-row fr-create-location-row">
                <span><CreatorIcon name="pin" size={21} /> Add location</span>
                <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Search places" />
              </div>
              <div className="fr-create-location-chips">
                {['Rasipuram', 'Namma Rasipuram', 'Rasipuram & Salem'].map((place) => <button type="button" key={place} onClick={() => setLocation(place)}>{place}</button>)}
              </div>
              <p className="fr-create-helper">People you share this content with can see the location you tag.</p>
            </section>

            <section className="fr-create-section fr-create-settings-section">
              <div className="fr-create-section-title">More about this Reel</div>
              <button type="button" className="fr-create-setting-row" onClick={() => setLink((value) => value ? '' : 'https://')}>
                <span><CreatorIcon name="link" /> <span><b>Add link</b><small>Connect a destination to your Reel</small></span></span><i>›</i>
              </button>
              <label className="fr-create-setting-row">
                <span><CreatorIcon name="audio" /> <span><b>Rename audio</b><small>Set the sound name shown to viewers</small></span></span>
                <input value={audioName} onChange={(event) => setAudioName(event.target.value)} aria-label="Audio name" />
              </label>
              <div className="fr-create-setting-row fr-create-toggle-row">
                <span><CreatorIcon name="spark" /> <span><b>Add AI label</b><small>Label content that was generated or meaningfully altered with AI.</small></span></span>
                {renderToggle(aiLabel, setAiLabel, 'Add AI label')}
              </div>
            </section>

            <section className="fr-create-section fr-create-settings-section">
              <div className="fr-create-section-title">Audience & discovery</div>
              <label className="fr-create-setting-row">
                <span><CreatorIcon name="globe" /> <b>Audience</b></span>
                <select value={audience} onChange={(event) => setAudience(event.target.value)} aria-label="Reel audience">
                  <option>Everyone</option><option>Followers</option><option>Close friends</option>
                </select>
              </label>
              <div className="fr-create-setting-row fr-create-toggle-row">
                <span><CreatorIcon name="spark" /> <span><b>Trial</b><small>Test a Reel with a wider audience before sharing it to your profile.</small></span></span>
                {renderToggle(trial, setTrial, 'Trial')}
              </div>
            </section>

            <section className="fr-create-section fr-create-settings-section">
              <div className="fr-create-section-title">Also share on…</div>
              {[
                { label: 'Threads', sub: 'Threads · Public', state: shareThreads, setter: setShareThreads, avatar: '＠' },
                { label: 'Facebook', sub: 'Facebook · Public', state: shareFacebook, setter: setShareFacebook, avatar: 'f' },
                { label: 'WhatsApp Status', sub: 'WhatsApp Status', state: shareWhatsApp, setter: setShareWhatsApp, avatar: '◉' },
                { label: 'Your story', sub: 'Your story', state: shareStory, setter: setShareStory, avatar: '◎' },
              ].map((item) => (
                <div className="fr-create-cross-row" key={item.label}>
                  <span className="fr-create-cross-avatar">{item.avatar}</span>
                  <span className="fr-create-cross-copy"><b>{item.label}</b><small>{item.sub}</small></span>
                  {renderToggle(item.state, item.setter, 'Share to ' + item.label)}
                </div>
              ))}
              <p className="fr-create-helper">Cross-posting controls are saved in this composer only; connected platform publishing is not enabled yet.</p>
            </section>

            <button type="button" className="fr-create-more-row" onClick={() => { setMoreOrigin('share'); setStage('more'); }}>
              <span><CreatorIcon name="more" size={21} /> More options</span><i>›</i>
            </button>
            {localError && <div className="fr-create-error">{localError}</div>}
            {uploadError && <div className="fr-create-error">{uploadError}</div>}
            <div className="fr-create-storage"><span className={storageReady ? 'is-ready' : ''} />{storageReady === null ? 'Checking video storage…' : storageReady ? 'Video storage connected' : 'Storage connection unavailable'}</div>
          </div>
          <footer className="fr-create-footer fr-create-share-footer">
            <button type="button" className="fr-create-muted-cta" onClick={() => void saveDraft()} disabled={uploading}>Save draft</button>
            <button type="button" className="fr-create-primary-cta" onClick={publish} disabled={!files.length || uploading}>
              {uploading ? 'Uploading ' + uploadProgress + '%' : 'Share Reel'}
            </button>
          </footer>
          {uploading && <div className="fr-create-upload-progress"><span style={{ width: uploadProgress + '%' }} /></div>}
        </div>
      )}

      {stage === 'more' && (
        <div className="fr-create-more-page">
          <div className="fr-create-more-scroll">
            <section className="fr-create-advanced-group">
              <button type="button" className="fr-create-advanced-row"><span><CreatorIcon name="clock" /> <b>Add reminder</b></span><i>›</i></button>
            </section>
            <section className="fr-create-advanced-group">
              <h3>Ads & monetization</h3>
              <button type="button" className="fr-create-advanced-row"><span><CreatorIcon name="shield" /> <b>Partnership label & ads</b></span><i>›</i></button>
              <button type="button" className="fr-create-advanced-row"><span><CreatorIcon name="tag" /> <b>Add product details</b></span><i className="is-new">New</i></button>
            </section>
            <section className="fr-create-advanced-group">
              <h3>Sharing preferences</h3>
              <div className="fr-create-advanced-row"><span><CreatorIcon name="clock" /> <span><b>Schedule this Reel</b><small>Some features may be unavailable with scheduled content.</small></span></span>{renderToggle(allowSchedule, setAllowSchedule, 'Schedule this Reel')}</div>
              <div className="fr-create-advanced-row"><span><CreatorIcon name="video" /> <span><b>Upload at highest quality</b><small>Uploads may take longer. When off, FEED can adapt quality to network conditions.</small></span></span>{renderToggle(highestQuality, setHighestQuality, 'Upload at highest quality')}</div>
            </section>
            <section className="fr-create-advanced-group">
              <h3>What others can remix and reuse</h3>
              <div className="fr-create-advanced-row"><span><CreatorIcon name="layers" /> <span><b>Allow templates</b><small>Let other people use this Reel as a template.</small></span></span>{renderToggle(allowTemplates, setAllowTemplates, 'Allow templates')}</div>
            </section>
            <section className="fr-create-advanced-group">
              <h3>Accessibility & translation</h3>
              <div className="fr-create-advanced-row"><span><CreatorIcon name="captions" /> <span><b>Voice translations</b><small>There is no original audio translation available for this Reel.</small></span></span><small className="fr-create-value">Off</small></div>
            </section>
            <section className="fr-create-advanced-group">
              <h3>How others can interact with your Reel</h3>
              <div className="fr-create-advanced-row"><span><CreatorIcon name="more" /> <b>Show like count</b></span>{renderToggle(showLikes, setShowLikes, 'Show like count')}</div>
              <div className="fr-create-advanced-row"><span><CreatorIcon name="share" /> <b>Show share count</b></span>{renderToggle(showShares, setShowShares, 'Show share count')}</div>
              <p className="fr-create-helper">When hidden, people will not see these counts on your Reel. You can change this later from the ⋮ menu.</p>
              <div className="fr-create-advanced-row"><span><CreatorIcon name="download" /> <span><b>Allow downloads</b><small>Let people download public Reels that use original audio or eligible remixes.</small></span></span>{renderToggle(allowDownloads, setAllowDownloads, 'Allow downloads')}</div>
            </section>
            <p className="fr-create-advanced-note">These advanced preferences are part of the redesigned creator interface. FEED will apply them when the corresponding publishing controls are connected.</p>
          </div>
        </div>
      )}
    </div>
  );
};
