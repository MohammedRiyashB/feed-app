import React from 'react';
import { useInstagram } from '../context/InstagramContext';

export const RichText: React.FC<{ text: string }> = ({ text }) => {
  const { getUserByUsername, openProfile, openExploreTag } = useInstagram();

  const tokens = text.split(/(\s+)/);
  return (
    <>
      {tokens.map((tok, i) => {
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
