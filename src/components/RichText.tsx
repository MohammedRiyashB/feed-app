import React, { useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useSettings } from '../context/SettingsContext';

const SpoilerChip: React.FC<{ text: string; defaultBlurred: boolean }> = ({
  text,
  defaultBlurred,
}) => {
  const [revealed, setRevealed] = useState(!defaultBlurred);

  if (revealed) {
    return (
      <button
        type="button"
        className="tr-spoiler is-revealed"
        onClick={(e) => {
          e.stopPropagation();
          if (defaultBlurred) setRevealed(false);
        }}
        title={defaultBlurred ? 'Click to hide spoiler' : undefined}
      >
        {text}
      </button>
    );
  }

  return (
    <button
      type="button"
      className="tr-spoiler is-hidden"
      onClick={(e) => {
        e.stopPropagation();
        setRevealed(true);
      }}
      aria-label="Reveal spoiler text"
      title="Tap to reveal spoiler"
    >
      <span className="tr-spoiler-blur" aria-hidden="true">
        {text}
      </span>
      <span className="tr-spoiler-label">Spoiler</span>
    </button>
  );
};

export const RichText: React.FC<{ text: string }> = ({ text }) => {
  const { getUserByUsername, openProfile, openExploreTag } = useInstagram();
  const { settings } = useSettings();

  // Split first by Threads-style spoiler markup ||hidden text||
  const segments = text.split(/(\|\|[^|\n]{1,280}\|\|)/g);

  return (
    <>
      {segments.map((seg, segIdx) => {
        if (seg.startsWith('||') && seg.endsWith('||') && seg.length > 4) {
          return (
            <SpoilerChip
              key={`sp-${segIdx}`}
              text={seg.slice(2, -2)}
              defaultBlurred={settings.autoBlurSpoilers}
            />
          );
        }

        const tokens = seg.split(/(\s+)/);
        return (
          <React.Fragment key={`sg-${segIdx}`}>
            {tokens.map((tok, i) => {
              if (/^https?:\/\/\S+$/i.test(tok)) {
                const clean = tok.replace(/[.,!?)]+$/, '');
                const trail = tok.slice(clean.length);
                const display = clean.replace(/^https?:\/\/(www\.)?/i, '').slice(0, 42);
                return (
                  <React.Fragment key={i}>
                    <a
                      href={clean}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ig-rich-link"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {display}
                      {clean.replace(/^https?:\/\/(www\.)?/i, '').length > 42 ? '…' : ''}
                    </a>
                    {trail}
                  </React.Fragment>
                );
              }
              if (tok.startsWith('#') && tok.length > 1) {
                const clean = tok.replace(/[.,!?]+$/, '');
                const trail = tok.slice(clean.length);
                return (
                  <React.Fragment key={i}>
                    <button
                      type="button"
                      className="ig-rich-link"
                      onClick={(e) => {
                        e.stopPropagation();
                        openExploreTag(clean);
                      }}
                    >
                      {clean}
                    </button>
                    {trail}
                  </React.Fragment>
                );
              }
              if (tok.startsWith('@') && tok.length > 1) {
                const clean = tok.replace(/[.,!?]+$/, '');
                const trail = tok.slice(clean.length);
                const targetUser = getUserByUsername(clean);
                if (targetUser) {
                  return (
                    <React.Fragment key={i}>
                      <button
                        type="button"
                        className="ig-rich-link"
                        onClick={(e) => {
                          e.stopPropagation();
                          openProfile(targetUser.id);
                        }}
                      >
                        {clean}
                      </button>
                      {trail}
                    </React.Fragment>
                  );
                }
              }
              return <React.Fragment key={i}>{tok}</React.Fragment>;
            })}
          </React.Fragment>
        );
      })}
    </>
  );
};
