import React from 'react';
import { useInstagram } from '../context/InstagramContext';

export const RichText: React.FC<{ text: string }> = ({ text }) => {
  const { getUserByUsername, openProfile, openExploreTag } = useInstagram();

  const tokens = text.split(/(\s+)/);
  return (
    <>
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
    </>
  );
};
