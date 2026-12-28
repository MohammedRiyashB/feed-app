import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter, type InfoTopic } from '../context/RouterContext';
import {
  ArrowLeftIcon,
  BellIcon,
  ChevronIcon,
  CopyIcon,
  InfoIcon,
  InstagramGlyph,
  InstagramWordmark,
  LinkChainIcon,
  LockShieldIcon,
  SearchIcon,
  SunMoonIcon,
  TimerIcon,
  VerifiedBadge,
} from './Icons';

export type { InfoTopic };

export const INFO_TOPIC_LABELS: { id: InfoTopic; label: string; path: string }[] = [
  { id: 'about', label: 'About', path: '/about' },
  { id: 'founder', label: 'Founder', path: '/founder' },
  { id: 'help', label: 'Help', path: '/help' },
  { id: 'privacy', label: 'Privacy', path: '/privacy' },
  { id: 'terms', label: 'Terms', path: '/terms' },
  { id: 'storage', label: 'Storage', path: '/storage' },
  { id: 'verified', label: 'Verified', path: '/verified' },
];

export const INFO_TOPIC_TITLES: Record<InfoTopic, string> = {
  about: 'About Feed',
  founder: 'Founder',
  help: 'Help Center',
  privacy: 'Privacy Policy',
  terms: 'Terms of Use',
  storage: 'Media Storage',
  verified: 'Verified Accounts',
};

const FOUNDER_DATA = {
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

const HELP_FAQS = [
  {
    q: 'How do I sign in with Google on Feed Android and Web?',
    a: 'Tap "Log in with Google" on the login screen. Inside the Feed Android app, your device Google account picker opens so you can select your account in one tap before completing Google Sign-In. On the web, select your account in the secure Google popup.',
    keywords: 'google login sign in android popup account picker oauth error',
  },
  {
    q: 'How do unique usernames work?',
    a: 'Every Feed handle is strictly unique (3–30 characters using lowercase letters, numbers, periods, and underscores). Once registered, no other account can claim the same username.',
    keywords: 'username handle duplicate signup create account',
  },
  {
    q: 'I forgot my password. How do I reset it?',
    a: 'On the login screen, tap "Forgot password?", enter the email address connected to your account, and follow the secure reset link sent to your inbox.',
    keywords: 'forgot password reset email recover',
  },
  {
    q: 'How do I add music, locations, GIFs, or multiple photos to a post?',
    a: 'Tap the center + button to open New Feed. Attach up to 7 photos, pick a song, share your location, search GIPHY GIFs, or add up to 3 connected threads in a single post session.',
    keywords: 'music song location gif photos carousel threads post composer',
  },
  {
    q: 'How do Stories, Notes, and Live Spaces work?',
    a: 'Tap your avatar in the Stories tray (or swipe from the left edge on Home) to post a 24-hour Story. Create Notes in Chat for mutual friends with color themes, music, GIFs, or locations. Tap the animated Live Spaces orb beside Your Story to host or join audio Spaces.',
    keywords: 'story stories notes live spaces audio swipe music',
  },
  {
    q: 'How do automatic updates work inside the Feed app?',
    a: 'When new features or fixes are deployed to feedmedia.web.app, the Feed Android app checks ota-manifest.json automatically, downloads only changed files with SHA-256 verification, and refreshes cleanly without needing a manual reinstall.',
    keywords: 'update ota automatic play store version apk refresh',
  },
  {
    q: 'How do I protect my privacy or export my data?',
    a: 'Open Settings → Privacy to toggle a private profile, hide like counts, manage muted/blocked accounts, review reply approvals, and manage Close Friends. Open Settings → Account Center to export your account backup as JSON.',
    keywords: 'privacy private account block mute export backup delete data',
  },
  {
    q: 'What keyboard shortcuts are available on desktop?',
    a: 'Alt+1 Home · Alt+2 Search · Alt+3 Activity · Alt+4 Chat · Alt+5 Profile · Alt+6 Settings · / Focus search.',
    keywords: 'keyboard shortcuts desktop navigation hotkeys',
  },
];

const FounderPortrait: React.FC<{ size?: number; rounded?: number }> = ({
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

interface InfoPageProps {
  topic: InfoTopic;
  standalone?: boolean;
}

export const InfoPage: React.FC<InfoPageProps> = ({ topic, standalone = false }) => {
  const { db, authUser, toggleTheme, showToast } = useInstagram();
  const { navigate, goBack } = useRouter();
  const [helpQuery, setHelpQuery] = useState('');
  const activeTabRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    activeTabRef.current?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'auto' });
  }, [topic]);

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

  const handleBack = () => {
    if (standalone || !authUser) {
      goBack('/login');
    } else {
      goBack('/settings');
    }
  };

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
    <div className={`fp-page ${standalone ? 'fp-page--standalone' : 'rb-page-col'} hy-view-enter`}>
      <header className="fp-header">
        <button
          type="button"
          className="fp-icon-btn"
          aria-label="Back"
          onClick={handleBack}
        >
          <ArrowLeftIcon size={21} />
        </button>

        <h1 className="fp-header-title">{INFO_TOPIC_TITLES[topic]}</h1>

        {standalone ? (
          <button
            type="button"
            className="fp-icon-btn"
            aria-label="Switch theme"
            onClick={toggleTheme}
            title="Switch light or dark mode"
          >
            <SunMoonIcon isDark={db.theme === 'dark'} size={19} />
          </button>
        ) : (
          <span className="fp-header-spacer" aria-hidden="true" />
        )}
      </header>

      <nav className="fp-tab-strip" aria-label="Feed information pages">
        {INFO_TOPIC_LABELS.map((item) => (
          <button
            key={item.id}
            ref={topic === item.id ? activeTabRef : undefined}
            type="button"
            className={`fp-tab-pill ${topic === item.id ? 'is-active' : ''}`}
            aria-current={topic === item.id ? 'page' : undefined}
            onClick={() => navigate(item.path)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="fp-content">
        {/* ======================== ABOUT ======================== */}
        {topic === 'about' && (
          <>
            <section className="fp-hero-card">
              <div className="fp-brand-row">
                <InstagramGlyph size={36} />
                <InstagramWordmark height={28} />
                <span className="fp-badge">v2.0.2</span>
              </div>
              <p className="fp-lead">
                Feed brings fast threads, photo stories, friend notes, Live Spaces audio rooms,
                music sharing, and end-to-end encrypted direct messaging into one focused app.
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
              <button
                type="button"
                className="fp-founder-teaser"
                onClick={() => navigate('/founder')}
              >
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
                  <span className="fp-cta-link">View full founder profile →</span>
                </div>
              </button>
            </section>

            <section className="fp-section">
              <h2 className="fp-section-title">What&apos;s Inside Feed</h2>
              <div className="fp-grid">
                <div className="fp-feature-card">
                  <div className="fp-feature-icon"><InfoIcon size={18} /></div>
                  <strong>Threads &amp; Posts</strong>
                  <p>Share multi-photo carousels (up to 7 photos), polls, GIFs, songs, locations, and 3-part threads.</p>
                </div>
                <div className="fp-feature-card">
                  <div className="fp-feature-icon"><BellIcon size={18} /></div>
                  <strong>Stories &amp; Notes</strong>
                  <p>Post 24-hour Stories and themed mutual-friend Notes with music, GIFs, and live location tags.</p>
                </div>
                <div className="fp-feature-card">
                  <div className="fp-feature-icon"><LockShieldIcon size={18} /></div>
                  <strong>Encrypted Messaging</strong>
                  <p>Real-time DMs with ECDH P-256 + AES-256-GCM encryption, disappearing messages, and screenshot alerts.</p>
                </div>
                <div className="fp-feature-card">
                  <div className="fp-feature-icon"><TimerIcon size={18} /></div>
                  <strong>Live Spaces &amp; Instant Sync</strong>
                  <p>Host live audio Spaces and receive verified website-to-app updates automatically via OTA.</p>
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

            <section className="fp-section">
              <h2 className="fp-section-title">More Information</h2>
              <div className="fp-list-card">
                {INFO_TOPIC_LABELS.filter((t) => t.id !== 'about').map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="fp-list-row"
                    onClick={() => navigate(item.path)}
                  >
                    <div className="fp-list-copy">
                      <strong>{INFO_TOPIC_TITLES[item.id]}</strong>
                      <small>feedmedia.web.app{item.path}</small>
                    </div>
                    <ChevronIcon dir="right" size={16} />
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {/* ======================== FOUNDER ======================== */}
        {topic === 'founder' && (
          <>
            <section className="fp-founder-hero">
              <FounderPortrait size={108} rounded={28} />
              <div className="fp-founder-hero-copy">
                <span className="fp-kicker">{FOUNDER_DATA.org} · {FOUNDER_DATA.tagline}</span>
                <div className="fp-name-row">
                  <h2>{FOUNDER_DATA.name}</h2>
                  <VerifiedBadge size={18} />
                </div>
                <p className="fp-role">{FOUNDER_DATA.role}</p>
                <div className="fp-chip-row">
                  <span className="fp-chip">{FOUNDER_DATA.age}</span>
                  <span className="fp-chip">Born {FOUNDER_DATA.dob}</span>
                  <span className="fp-chip">India</span>
                </div>
              </div>
            </section>

            <section className="fp-section">
              <h2 className="fp-section-title">Biography</h2>
              <div className="fp-card-text">
                <p>{FOUNDER_DATA.bio}</p>
                <div className="fp-action-row">
                  <a
                    href="https://bmrinc.web.app/founder/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fp-btn fp-btn--primary"
                  >
                    Open bmrinc.web.app/founder
                  </a>
                  <a
                    href={`mailto:${FOUNDER_DATA.email}`}
                    className="fp-btn fp-btn--ghost"
                  >
                    Contact via Email
                  </a>
                </div>
              </div>
            </section>

            <section className="fp-section">
              <h2 className="fp-section-title">Focus Areas</h2>
              <div className="fp-chip-row">
                {FOUNDER_DATA.focusAreas.map((area) => (
                  <span key={area} className="fp-chip fp-chip--strong">
                    {area}
                  </span>
                ))}
              </div>
            </section>

            <section className="fp-section">
              <h2 className="fp-section-title">Selected Work &amp; Projects</h2>
              <div className="fp-grid">
                {FOUNDER_DATA.projects.map((proj) => (
                  <div key={proj.name} className="fp-project-card">
                    <div className="fp-name-row">
                      <strong>{proj.name}</strong>
                      <span className="fp-mini-tag">{proj.tag}</span>
                    </div>
                    <p>{proj.desc}</p>
                    <div className="fp-project-links">
                      {proj.isCurrent ? (
                        <button
                          type="button"
                          className="fp-inline-action"
                          onClick={() => navigate(authUser ? '/' : '/login')}
                        >
                          Open Feed →
                        </button>
                      ) : (
                        <a href={proj.url} target="_blank" rel="noopener noreferrer">
                          Live Site ↗
                        </a>
                      )}
                      {proj.repo && (
                        <a href={proj.repo} target="_blank" rel="noopener noreferrer">
                          GitHub ↗
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="fp-section">
              <h2 className="fp-section-title">Official Links &amp; Profiles</h2>
              <div className="fp-list-card">
                {FOUNDER_DATA.links.map((lnk) => (
                  <a
                    key={lnk.label}
                    href={lnk.href}
                    target={lnk.href.startsWith('mailto:') ? undefined : '_blank'}
                    rel={lnk.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                    className="fp-list-row"
                  >
                    <div className="fp-list-copy">
                      <strong>{lnk.label}</strong>
                      <small>{lnk.detail}</small>
                    </div>
                    <LinkChainIcon size={16} />
                  </a>
                ))}
              </div>
            </section>
          </>
        )}

        {/* ======================== HELP ======================== */}
        {topic === 'help' && (
          <>
            <section className="fp-hero-card">
              <h2 className="fp-card-heading">How can we help?</h2>
              <p className="fp-lead">
                Search common answers about sign-in, usernames, posts, Stories, Live Spaces,
                privacy, and automatic Android updates.
              </p>
              <div className="fp-search-box">
                <SearchIcon size={16} />
                <input
                  type="search"
                  placeholder="Search help topics (e.g. Google login, OTA, password)…"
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
                    <small>Version, platform, theme, connection state, and current route.</small>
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
          </>
        )}

        {/* ======================== PRIVACY ======================== */}
        {topic === 'privacy' && (
          <div className="fp-doc">
            <p className="fp-doc-updated">Last updated: December 2026 · Feed by BMR Inc.</p>
            <section className="fp-doc-section">
              <h2>1. Authentication &amp; Account Security</h2>
              <p>
                Accounts are protected using Firebase Authentication (Google Sign-In or email and
                password). Passwords are never stored in plain text or exposed to other users.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>2. Profile, Posts, and Birthdays</h2>
              <p>
                Public profile fields (name, unique username, avatar, bio, and public posts) are
                visible to Feed members according to your privacy settings. Your birthday is used
                strictly to keep accounts age-appropriate and is never displayed publicly on your
                profile.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>3. Direct Messages &amp; Encryption</h2>
              <p>
                1:1 direct messages use ECDH P-256 key agreement with AES-256-GCM encryption
                whenever keys are negotiated. Feed also includes screenshot detection alerts inside
                supported browsers and Android 14+ devices.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>4. Location, Camera &amp; Microphone Permissions</h2>
              <p>
                Location, camera, and microphone permissions are requested only when you actively
                use features such as location tags on posts/notes, camera captures, or Live Spaces
                audio rooms. Your location is never shown on your public profile header.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>5. Local Storage &amp; Caching</h2>
              <p>
                Feed caches recent feed snapshots and theme preferences locally in your browser or
                Android WebView (IndexedDB / localStorage) so pages load instantaneously. Signing out
                clears your active session.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>6. Data Export &amp; Contact</h2>
              <p>
                Signed-in members can export a JSON copy of their account data anytime from
                Settings → Account Center. For privacy questions, email{' '}
                <a href={`mailto:${FOUNDER_DATA.email}`}>{FOUNDER_DATA.email}</a>.
              </p>
            </section>
          </div>
        )}

        {/* ======================== TERMS ======================== */}
        {topic === 'terms' && (
          <div className="fp-doc">
            <p className="fp-doc-updated">Last updated: December 2026 · Feed by BMR Inc.</p>
            <section className="fp-doc-section">
              <h2>1. Acceptance of Terms</h2>
              <p>
                By creating an account or using Feed (feedmedia.web.app or the official Feed Android
                app), you agree to these Terms of Use and our Privacy Policy.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>2. Accounts &amp; Unique Usernames</h2>
              <p>
                Each member must maintain accurate sign-in credentials and keep their password
                secure. Usernames are strictly unique and may not impersonate other people,
                creators, or organizations.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>3. Content Ownership &amp; Permissions</h2>
              <p>
                You retain rights to the posts, photos, stories, notes, and messages you share. Only
                upload media you own or have permission to publish on Feed.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>4. Community Standards &amp; Safety</h2>
              <p>
                Treat fellow members with respect. Harassment, spam, automated abuse, deceptive
                impersonation, and unlawful content are not allowed and may result in content removal
                or account suspension.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>5. Updates &amp; Service Availability</h2>
              <p>
                Feed delivers continuous improvements and security fixes across both web and the
                Android app via verified over-the-air updates. Features may evolve as the platform
                grows.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>6. Contact</h2>
              <p>
                Questions about these terms can be directed to{' '}
                <a href={`mailto:${FOUNDER_DATA.email}`}>{FOUNDER_DATA.email}</a>.
              </p>
            </section>
          </div>
        )}

        {/* ======================== STORAGE ======================== */}
        {topic === 'storage' && (
          <div className="fp-doc">
            <p className="fp-doc-updated">Feed Media &amp; Offline Architecture</p>
            <section className="fp-doc-section">
              <h2>Smart Image Optimization</h2>
              <p>
                Avatars, post photos, and stories are automatically resized and compressed before
                uploading so your feed posts save rapidly and load smoothly on mobile connections.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>Instant Local Caching</h2>
              <p>
                Feed uses Firestore persistent local caching combined with an IndexedDB snapshot
                cache and idle route prefetching so previously viewed posts, messages, and media
                appear immediately when you reopen the app.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>Android App Asset Bundling &amp; OTA</h2>
              <p>
                The Feed Android APK bundles the complete frontend inside the app so it launches
                with zero blank loading screens. Whenever a newer website bundle is published,
                only changed files are downloaded, SHA-256 verified, and swapped atomically with
                rollback safety.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>Media Privacy &amp; Protection</h2>
              <p>
                Right-click and long-press drag-saving on feed media are guarded inside the app
                interface to help discourage casual downloads.
              </p>
            </section>
          </div>
        )}

        {/* ======================== VERIFIED ======================== */}
        {topic === 'verified' && (
          <div className="fp-doc">
            <p className="fp-doc-updated">Authenticity &amp; Trust on Feed</p>
            <section className="fp-hero-card" style={{ marginBottom: 16 }}>
              <div className="fp-name-row">
                <VerifiedBadge size={22} />
                <h2 className="fp-card-heading" style={{ margin: 0 }}>Verified Badges</h2>
              </div>
              <p className="fp-lead" style={{ marginTop: 8 }}>
                Verified badges help members recognize authentic creators, official brand accounts,
                and community leaders across Feed.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>What Verification Covers</h2>
              <p>
                Badges confirm that an account belongs to the real person, project, or team it
                represents, including official BMR Inc. products and founder accounts.
              </p>
            </section>
            <section className="fp-doc-section">
              <h2>Impersonation Reports</h2>
              <p>
                If you spot an account pretending to be you or another verified creator, email{' '}
                <a href={`mailto:${FOUNDER_DATA.email}`}>{FOUNDER_DATA.email}</a> with the handle
                and details so the team can review it quickly.
              </p>
            </section>
          </div>
        )}

        <footer className="fp-footer">
          <div className="fp-footer-links">
            {INFO_TOPIC_LABELS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="fp-footer-link"
                onClick={() => navigate(item.path)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="fp-footer-copy">
            © 2026 Feed · Built by{' '}
            <button type="button" className="fp-footer-inline" onClick={() => navigate('/founder')}>
              Mohammed Riyash B
            </button>{' '}
            at BMR Inc.
          </p>
        </footer>
      </div>
    </div>
  );
};
