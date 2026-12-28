import React, { useState } from 'react';
import { useInstagram } from '../../context/InstagramContext';
import { useRouter } from '../../context/RouterContext';
import { ArrowLeftIcon, SunMoonIcon } from '../Icons';

export const FOUNDER_DATA = {
  name: 'Mohammed Riyash B',
  role: 'Founder & AI Developer — BMR Inc.',
  photo: '/images/founder.webp',
  remotePhoto: 'https://bmrinc.web.app/images/founder.webp',
  age: '19 years',
  dob: '10 May 2007',
  org: 'BMR Inc.',
  tagline: 'Technology • AI • Digital Innovation',
  bio: 'Mohammed Riyash B is an independent AI developer and the founder of BMR Inc., focused on building fast, thoughtful digital products centered on AI-assisted interaction, real-time communication, and clean human-first design.',
  email: 'support.bmrinc@gmail.com',
  focusAreas: [
    'Artificial intelligence',
    'Digital communication',
    'Real-time web applications',
    'Product design',
    'Software development',
  ],
};

export const FounderPortrait: React.FC<{ size?: number; rounded?: number }> = ({
  size = 84,
  rounded = 24,
}) => {
  const [src, setSrc] = useState(FOUNDER_DATA.photo);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className="fp-avatar-fallback"
        style={{ width: size, height: size, borderRadius: rounded }}
        aria-label={FOUNDER_DATA.name}
      >
        MR
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${FOUNDER_DATA.name} — Founder and AI Developer at BMR Inc.`}
      width={size}
      height={size}
      draggable={false}
      className="fp-avatar-img"
      style={{ width: size, height: size, borderRadius: rounded }}
      onError={() => {
        if (src !== FOUNDER_DATA.remotePhoto) {
          setSrc(FOUNDER_DATA.remotePhoto);
        } else {
          setFailed(true);
        }
      }}
    />
  );
};

export const StandalonePageShell: React.FC<{
  title: string;
  standalone?: boolean;
  backFallback?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ title, standalone = false, backFallback, className = '', children }) => {
  const { db, authUser, toggleTheme } = useInstagram();
  const { goBack } = useRouter();

  const handleBack = () => {
    const fallback = backFallback ?? (standalone || !authUser ? '/login' : '/settings');
    goBack(fallback);
  };

  return (
    <div className={`fp-page ${standalone ? 'fp-page--standalone' : 'rb-page-col'} fp-enter ${className}`}>
      <header className="fp-header">
        <button type="button" className="fp-icon-btn" aria-label="Back" onClick={handleBack}>
          <ArrowLeftIcon size={21} />
        </button>
        <h1 className="fp-header-title">{title}</h1>
        {standalone ? (
          <button
            type="button"
            className="fp-icon-btn"
            aria-label="Switch theme"
            title="Switch light or dark mode"
            onClick={toggleTheme}
          >
            <SunMoonIcon isDark={db.theme === 'dark'} size={19} />
          </button>
        ) : (
          <span className="fp-header-spacer" aria-hidden="true" />
        )}
      </header>

      <div className="fp-content fp-content--solo">
        {children}
        <p className="fp-solo-copy">© 2026 Feed · BMR Inc.</p>
      </div>
    </div>
  );
};
