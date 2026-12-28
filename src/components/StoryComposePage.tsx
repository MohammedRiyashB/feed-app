import React, { useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { uploadMediaFile } from '../services/mediaStorage';
import { attachSongToCaption, getCachedSongBySlug, type SongTrack } from '../services/musicService';
import { detectCurrentLocationName } from '../services/locationService';
import {
  CameraIcon,
  CloseIcon,
  GalleryIcon,
  MapPinIcon,
  MusicNoteIcon,
  StarIcon,
} from './Icons';
import { MusicPickerModal } from './MusicPickerModal';
import { SongPill } from './SongPill';

/** Dedicated standalone Story Creator opened exclusively from Profile avatar / Your Story (NOT Plus icon). */
export const StoryComposePage: React.FC<{ initialSongSlug?: string; initialLocation?: string }> = ({
  initialSongSlug,
  initialLocation,
}) => {
  const { currentUser, createStory, showToast } = useInstagram();
  const { navigate, goBack } = useRouter();

  const [photo, setPhoto] = useState<string>('');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState(initialLocation ?? '');
  const [selectedSong, setSelectedSong] = useState<SongTrack | null>(() =>
    initialSongSlug ? getCachedSongBySlug(initialSongSlug) : null
  );
  const [isCloseFriends, setIsCloseFriends] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [locating, setLocating] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  const pickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const up = await uploadMediaFile(file, 'story');
      setPhoto(up.url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load image.');
    } finally {
      setUploading(false);
    }
  };

  const handleDetectLocation = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const geo = await detectCurrentLocationName();
      setLocation(geo.displayName);
      showToast(`Location set: ${geo.displayName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not detect location.');
    } finally {
      setLocating(false);
    }
  };

  const shareStory = async () => {
    if (!photo || posting) return;
    setPosting(true);
    try {
      await createStory({
        mediaSrc: photo,
        caption: attachSongToCaption(caption.trim(), selectedSong, 300),
        stickerText: location.trim() ? `📍 ${location.trim().slice(0, 76)}` : '',
        filter: 'normal',
        isCloseFriends,
      });
      navigate('/');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="nf-page">
      <header className="nf-head">
        <button type="button" className="nf-icon-btn" aria-label="Close" onClick={() => goBack('/')}>
          <CloseIcon size={24} />
        </button>
        <h1 className="nf-title">Your story</h1>
        <button
          type="button"
          className={`nf-post-btn ${photo ? 'is-ready' : ''}`}
          disabled={!photo || posting}
          onClick={() => void shareStory()}
        >
          {posting ? 'Sharing…' : 'Share'}
        </button>
      </header>

      <div className="nf-story-body">
        {photo ? (
          <div className="nf-story-preview">
            <img src={photo} alt="Story preview" draggable={false} />
            <button
              type="button"
              className="nf-story-remove"
              aria-label="Remove story photo"
              onClick={() => setPhoto('')}
            >
              <CloseIcon size={16} />
            </button>
            {selectedSong && (
              <div className="nf-story-song-ov">
                <SongPill song={selectedSong} onRemove={() => setSelectedSong(null)} />
              </div>
            )}
            {location && (
              <span className="nf-story-loc-ov">
                <MapPinIcon size={13} /> {location}
              </span>
            )}
          </div>
        ) : (
          <div className="nf-story-drop">
            <img src={currentUser.avatar} alt="" className="nf-story-drop-av" draggable={false} />
            <p>{uploading ? 'Uploading…' : 'Add a photo for your 24h story'}</p>
            <div className="nf-story-drop-btns">
              <button type="button" onClick={() => fileRef.current?.click()}>
                <GalleryIcon size={18} />
                <span>Gallery</span>
              </button>
              <button type="button" onClick={() => camRef.current?.click()}>
                <CameraIcon size={18} />
                <span>Camera</span>
              </button>
            </div>
          </div>
        )}

        <textarea
          className="nf-textarea"
          style={{ marginTop: 14, width: '100%' }}
          rows={2}
          maxLength={200}
          placeholder="Add a caption…"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />

        <div className="nf-inline-tools" style={{ marginTop: 8 }}>
          <button type="button" onClick={() => setMusicOpen(true)} aria-label="Add music">
            <MusicNoteIcon size={20} />
          </button>
          <button
            type="button"
            disabled={locating}
            onClick={() => void handleDetectLocation()}
            aria-label="Add location"
          >
            <MapPinIcon size={20} />
          </button>
          <button
            type="button"
            className={isCloseFriends ? 'is-active' : ''}
            onClick={() => setIsCloseFriends((v) => !v)}
            aria-label="Close Friends only"
          >
            <StarIcon size={20} filled={isCloseFriends} />
          </button>
        </div>
      </div>

      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => void pickFile(e)} />
      <input
        ref={camRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => void pickFile(e)}
      />

      <MusicPickerModal
        open={musicOpen}
        onClose={() => setMusicOpen(false)}
        onSelect={setSelectedSong}
      />
    </div>
  );
};
