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
  bio: 'Mohammed Riyash B is an independent AI developer and the founder of BMR Inc. He builds digital products focused on AI-assisted interaction, real-time communication, and global weather visualization. His current portfolio includes TeslaFieldAI, EarthWeatherChannel, and UmeTVChat. His work brings together hands-on web development, product design, and iterative experimentation.',
  email: 'support.bmrinc@gmail.com',
  focusAreas: [
    'Artificial intelligence',
    'Digital communication',
    'Real-time web applications',
    'Weather data visualization',
    'Software development',
  ],
  projects: [
    {
      name: 'Feed',
      tag: 'Social Platform',
      desc: 'Fast posts and threads, 24-hour stories, friend notes, Live Spaces audio rooms, songs, and encrypted direct messaging.',
      url: 'https://feedmedia.web.app/',
      repo: 'https://github.com/MohammedRiyashB/feed-app',
      isCurrent: true,
    },
    {
      name: 'TeslaFieldAI',
      tag: 'AI Assistant',
      desc: 'AI-assisted interactive web platform exploring modern conversational workflows and smart digital assistance.',
      url: 'https://teslafieldai.web.app/',
      repo: 'https://github.com/MohammedRiyashB/teslafield',
    },
    {
      name: 'EarthWeatherChannel',
      tag: '3D Weather Explorer',
      desc: 'Global real-time weather visualization platform designed for interactive Earth exploration.',
      url: 'https://earthweatherchannel.web.app/',
      repo: 'https://github.com/MohammedRiyashB/earthweatherchannel',
    },
    {
      name: 'UmeTVChat',
      tag: 'Real-Time Chat',
      desc: 'Real-time video and text conversation product focused on low-latency browser communication.',
      url: 'https://umetvchat.web.app/',
      repo: 'https://github.com/MohammedRiyashB/umetvchat',
    },
  ],
  links: [
    { label: 'Official Founder Page', detail: 'bmrinc.web.app/founder', href: 'https://bmrinc.web.app/founder/' },
    { label: 'BMR Inc. Website', detail: 'bmrinc.web.app', href: 'https://bmrinc.web.app/' },
    { label: 'GitHub', detail: 'github.com/MohammedRiyashB', href: 'https://github.com/MohammedRiyashB' },
    {
      label: 'LinkedIn',
      detail: 'Mohammed Riyash B',
      href: 'https://www.linkedin.com/in/mohammed-riyash-b-55b190366/',
    },
    {
      label: 'Instagram',
      detail: '@bmrinternational.inc',
      href: 'https://www.instagram.com/bmrinternational.inc/',
    },
    { label: 'Threads', detail: '@__rexzz_', href: 'https://www.threads.com/@__rexzz_' },
    { label: 'YouTube', detail: '@riyashmusic', href: 'https://youtube.com/@riyashmusic' },
    { label: 'Blog', detail: 'mohammedriyashb.blogspot.com', href: 'https://mohammedriyashb.blogspot.com/?m=1' },
    { label: 'Email Support', detail: 'support.bmrinc@gmail.com', href: 'mailto:support.bmrinc@gmail.com' },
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
