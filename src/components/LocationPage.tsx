import React, { useEffect, useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  buildExternalMapUrl,
  buildOsmEmbedUrl,
  decodeLocationSlug,
  geocodeLocationName,
  type GeoCoords,
} from '../services/locationService';
import { extractSongFromCaption } from '../services/musicService';
import { ArrowLeftIcon, ShareArrowIcon } from './Icons';

export const LocationPage: React.FC<{ locationSlug: string }> = ({ locationSlug }) => {
  const { db, getUser, showToast } = useInstagram();
  const { navigate, goBack } = useRouter();
  const locationName = decodeLocationSlug(locationSlug);

  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const [loadingMap, setLoadingMap] = useState(true);

  useEffect(() => {
    let active = true;
    void geocodeLocationName(locationName).then((res) => {
      if (!active) return;
      setCoords(res);
      setLoadingMap(false);
    });
    return () => {
      active = false;
    };
  }, [locationName]);

  const matchingPosts = useMemo(() => {
    const low = locationName.toLowerCase();
    return db.posts
      .filter((p) => (p.location ?? '').trim().toLowerCase() === low)
      .sort((a, b) => b.timestampMs - a.timestampMs);
  }, [db.posts, locationName]);

  const shareUrl = `${window.location.origin}/location/${encodeURIComponent(locationName)}`;

  return (
    <div className="rb-page-col tr-media-hub hy-view-enter">
      <header className="tr-hub-head">
        <button type="button" className="rb-icon-btn" aria-label="Back" onClick={() => goBack('/')}>
          <ArrowLeftIcon size={21} />
        </button>
        <h1 className="tr-hub-title">{locationName}</h1>
        <button
          type="button"
          className="rb-icon-btn"
          aria-label="Share location"
          onClick={() => {
            navigator.clipboard?.writeText(shareUrl).catch(() => {});
            showToast('Location link copied');
          }}
        >
          <ShareArrowIcon size={18} />
        </button>
      </header>

      {/* In-App OpenStreetMap View */}
      <div className="tr-map-box">
        {loadingMap ? (
          <div className="tr-map-loading">Loading map…</div>
        ) : coords ? (
          <iframe
            title={`Map of ${locationName}`}
            src={buildOsmEmbedUrl(coords.lat, coords.lon)}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <div className="tr-map-loading">
            <span>Map preview unavailable for &ldquo;{locationName}&rdquo;</span>
          </div>
        )}
      </div>

      <div className="tr-location-info">
        <div>
          <strong>{locationName}</strong>
          <small>
            {matchingPosts.length} {matchingPosts.length === 1 ? 'post' : 'posts'}
            {coords ? ` · ${coords.lat.toFixed(3)}, ${coords.lon.toFixed(3)}` : ''}
          </small>
        </div>
        <div className="tr-location-btns">
          {coords && (
            <a
              href={buildExternalMapUrl(coords.lat, coords.lon, locationName)}
              target="_blank"
              rel="noopener noreferrer"
              className="rb-ghost-btn"
              style={{ height: 34, fontSize: 12.5, textDecoration: 'none' }}
            >
              Open map
            </a>
          )}
          <button
            type="button"
            className="rb-primary-btn"
            style={{ height: 34, fontSize: 12.5 }}
            onClick={() => navigate(`/create?location=${encodeURIComponent(locationName)}`)}
          >
            Tag here
          </button>
        </div>
      </div>

      {matchingPosts.length === 0 ? (
        <div className="hy-empty" style={{ padding: '36px 20px' }}>
          <p className="hy-empty-title">No posts at this location yet</p>
          <p className="hy-empty-sub">Tap &ldquo;Tag here&rdquo; to share a post from {locationName}.</p>
        </div>
      ) : (
        <div className="tr-media-grid3">
          {matchingPosts.map((post) => {
            const author = getUser(post.userId);
            const cover = post.media[0]?.src;
            return (
              <button
                key={post.id}
                type="button"
                className="tr-media-tile"
                onClick={() => navigate(`/post/${post.id}`)}
              >
                {cover ? (
                  <img src={cover} alt={post.caption.slice(0, 40)} loading="lazy" />
                ) : (
                  <div className="tr-media-tile-text">
                    <span>{extractSongFromCaption(post.caption).text.slice(0, 72) || locationName}</span>
                  </div>
                )}
                <span className="tr-media-tile-user">@{author?.username ?? 'user'}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
