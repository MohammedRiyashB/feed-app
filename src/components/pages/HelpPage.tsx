import React, { useMemo, useState } from 'react';
import { useInstagram } from '../../context/InstagramContext';
import { ChevronIcon, CopyIcon, SearchIcon } from '../Icons';
import { FOUNDER_DATA, StandalonePageShell } from './shared';

const HELP_FAQS = [
  {
    q: 'How do I get the free 1-year blue verification badge?',
    a: 'Open your Profile page and tap the "Get verification badge for free 1 year" glass button right next to your display name. Feed completes a quick setup and activates your blue badge beside your name for 365 days.',
    keywords: 'verify verification badge blue free 1 year claim',
  },
  {
    q: 'How do I sign in with Google on Feed Android and Web?',
    a: 'Tap "Log in with Google" on the login screen. Inside the Feed Android app, your device Google account picker opens so you can select your account in one tap before completing sign-in.',
    keywords: 'google login sign in android popup account picker oauth',
  },
  {
    q: 'How do unique usernames work?',
    a: 'Every Feed handle is strictly unique (3–30 characters using lowercase letters, numbers, periods, and underscores). Once claimed, no other account can register the same handle.',
    keywords: 'username handle duplicate signup create account',
  },
  {
    q: 'I forgot my password. How do I reset it?',
    a: 'On the login screen, tap "Forgot password?", enter the email address connected to your account, and follow the reset link sent to your inbox.',
    keywords: 'forgot password reset email recover',
  },
  {
    q: 'How do I add music, locations, GIFs, or multiple photos to a post?',
    a: 'Tap the center + button to open New Feed. Attach up to 7 photos, pick a song, share your location, search GIFs, or add up to 3 connected threads in one post session.',
    keywords: 'music song location gif photos carousel threads post composer',
  },
  {
    q: 'How do automatic OTA updates work inside the Feed app?',
    a: 'Whenever updates ship to feedmedia.web.app, the Feed Android app checks ota-manifest.json automatically, downloads only changed files with SHA-256 verification, and refreshes cleanly without reinstalling.',
    keywords: 'update ota automatic version apk refresh',
  },
  {
    q: 'How do I protect my privacy or export my data?',
    a: 'Open Settings → Privacy to toggle a private profile, hide like counts, manage muted/blocked accounts, and manage Close Friends. Open Settings → Account Center to export your backup as JSON.',
    keywords: 'privacy private account block mute export backup delete data',
  },
  {
    q: 'What keyboard shortcuts work on desktop?',
    a: 'Alt+1 Home · Alt+2 Search · Alt+3 Activity · Alt+4 Chat · Alt+5 Profile · Alt+6 Settings · / Focus search.',
    keywords: 'keyboard shortcuts desktop navigation hotkeys',
  },
];

export const HelpPage: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => {
  const { db, showToast } = useInstagram();
  const [helpQuery, setHelpQuery] = useState('');

  const filteredFaqs = useMemo(() => {
    const q = helpQuery.trim().toLowerCase();
    if (!q) return HELP_FAQS;
    return HELP_FAQS.filter(
      (item) =>
        item.q.toLowerCase().includes(q) ||
        item.a.toLowerCase().includes(q) ||
        item.keywords.includes(q)
    );
  }, [helpQuery]);

  const copyDiagnostics = () => {
    const payload = JSON.stringify(
      {
        app: 'Feed v2.0.2',
        platform: (window as Window & { FeedAndroid?: unknown }).FeedAndroid ? 'android-app' : 'web',
        theme: db.theme,
        online: navigator.onLine,
        route: window.location.pathname,
        time: new Date().toISOString(),
      },
      null,
      2
    );
    navigator.clipboard?.writeText(payload).catch(() => {});
    showToast('Diagnostics copied');
  };

  return (
    <StandalonePageShell title="Help Center" standalone={standalone}>
      <section className="fp-hero-card">
        <h2 className="fp-card-heading">How can we help?</h2>
        <p className="fp-lead">
          Search answers about your account, verification badge, Google Sign-In, posting, Stories,
          Live Spaces, privacy, and automatic OTA updates.
        </p>
        <div className="fp-search-box">
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder="Search help topics…"
            value={helpQuery}
            onChange={(e) => setHelpQuery(e.target.value)}
          />
        </div>
      </section>

      <section className="fp-section">
        <h2 className="fp-section-title">Frequently Asked Questions</h2>
        <div className="fp-list-card">
          {filteredFaqs.length === 0 ? (
            <div className="fp-empty">No help topics matched &ldquo;{helpQuery}&rdquo;.</div>
          ) : (
            filteredFaqs.map((item) => (
              <div key={item.q} className="fp-faq-item">
                <strong>{item.q}</strong>
                <p>{item.a}</p>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="fp-section">
        <h2 className="fp-section-title">Support &amp; Diagnostics</h2>
        <div className="fp-list-card">
          <div className="fp-list-row fp-list-row--static">
            <div className="fp-list-copy">
              <strong>Copy diagnostic snapshot</strong>
              <small>App version, platform, theme, connection state, and current route.</small>
            </div>
            <button type="button" className="fp-btn fp-btn--ghost" onClick={copyDiagnostics}>
              <CopyIcon size={14} /> Copy
            </button>
          </div>
          <a href={`mailto:${FOUNDER_DATA.email}`} className="fp-list-row">
            <div className="fp-list-copy">
              <strong>Email BMR Inc. Support</strong>
              <small>{FOUNDER_DATA.email}</small>
            </div>
            <ChevronIcon dir="right" size={16} />
          </a>
        </div>
      </section>
    </StandalonePageShell>
  );
};
