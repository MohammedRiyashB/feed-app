import React from 'react';
import { useRouter } from '../../context/RouterContext';
import {
  BellIcon,
  ChevronIcon,
  InfoIcon,
  InstagramGlyph,
  InstagramWordmark,
  LockShieldIcon,
  TimerIcon,
  VerifiedBadge,
} from '../Icons';
import { FOUNDER_DATA, FounderPortrait, StandalonePageShell } from './shared';

export const AboutPage: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => {
  const { navigate } = useRouter();

  return (
    <StandalonePageShell title="About Feed" standalone={standalone}>
      <section className="fp-hero-card">
        <div className="fp-brand-row">
          <InstagramGlyph size={36} />
          <InstagramWordmark height={28} />
          <span className="fp-badge">v2.0.2</span>
        </div>
        <p className="fp-lead">
          Feed brings fast threads, photo stories, friend notes, Live Spaces audio rooms, music
          sharing, and end-to-end encrypted direct messaging into one focused app.
        </p>
        <div className="fp-chip-row">
          <span className="fp-chip">Instant Caching</span>
          <span className="fp-chip">Dark &amp; Light Mode</span>
          <span className="fp-chip">OTA Sync</span>
          <span className="fp-chip">Web &amp; Android</span>
        </div>
      </section>

      <section className="fp-section">
        <h2 className="fp-section-title">Founder &amp; Creator</h2>
        <button type="button" className="fp-founder-teaser" onClick={() => navigate('/founder')}>
          <FounderPortrait size={72} rounded={20} />
          <div className="fp-founder-teaser-copy">
            <div className="fp-name-row">
              <strong>{FOUNDER_DATA.name}</strong>
              <VerifiedBadge size={16} />
            </div>
            <span className="fp-role">{FOUNDER_DATA.role}</span>
            <p className="fp-teaser-bio">
              Independent AI developer building Feed, TeslaFieldAI, EarthWeatherChannel, and
              UmeTVChat under BMR Inc.
            </p>
            <span className="fp-cta-link">Open Founder page →</span>
          </div>
        </button>
      </section>

      <section className="fp-section">
        <h2 className="fp-section-title">What&apos;s Inside Feed</h2>
        <div className="fp-grid">
          <div className="fp-feature-card">
            <div className="fp-feature-icon"><InfoIcon size={18} /></div>
            <strong>Threads &amp; Posts</strong>
            <p>Share up to 7 photos, polls, GIFs, songs, locations, and 3-part threads.</p>
          </div>
          <div className="fp-feature-card">
            <div className="fp-feature-icon"><BellIcon size={18} /></div>
            <strong>Stories &amp; Notes</strong>
            <p>Post 24-hour Stories and themed mutual-friend Notes with music, GIFs, and locations.</p>
          </div>
          <div className="fp-feature-card">
            <div className="fp-feature-icon"><LockShieldIcon size={18} /></div>
            <strong>Encrypted Messaging</strong>
            <p>Real-time DMs with ECDH P-256 + AES-256-GCM encryption and screenshot alerts.</p>
          </div>
          <div className="fp-feature-card">
            <div className="fp-feature-icon"><TimerIcon size={18} /></div>
            <strong>Live Spaces &amp; OTA</strong>
            <p>Host live audio Spaces and receive verified website-to-app updates automatically.</p>
          </div>
        </div>
      </section>

      <section className="fp-section">
        <h2 className="fp-section-title">BMR Inc. Products</h2>
        <div className="fp-list-card">
          {FOUNDER_DATA.projects.map((proj) => (
            <a
              key={proj.name}
              href={proj.url}
              target="_blank"
              rel="noopener noreferrer"
              className="fp-list-row"
            >
              <div className="fp-list-copy">
                <div className="fp-name-row">
                  <strong>{proj.name}</strong>
                  <span className="fp-mini-tag">{proj.tag}</span>
                </div>
                <small>{proj.desc}</small>
              </div>
              <ChevronIcon dir="right" size={16} />
            </a>
          ))}
        </div>
      </section>
    </StandalonePageShell>
  );
};
