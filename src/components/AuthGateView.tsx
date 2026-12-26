import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { InstagramGlyph, InstagramWordmark, SunMoonIcon, VerifiedBadge } from './Icons';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const CURRENT_YEAR = 2026;
const YEARS = Array.from({ length: 100 }, (_, i) => CURRENT_YEAR - 13 - i);

const FOOTER_LINKS = [
  'About',
  'Blog',
  'Jobs',
  'Help',
  'API',
  'Privacy',
  'Terms',
  'Locations',
  'Feed Lite',
  'Creators',
  'Contact Uploading & Non-Users',
  'Verified',
];

const GoogleColorIcon: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.225 1.18-3.25 0-6.005-2.19-6.99-5.14H1.01v3.14C3.05 21.22 7.21 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.01 14.03A7.21 7.21 0 0 1 4.63 11.7c0-.81.14-1.6.38-2.33V6.23H1.01A11.98 11.98 0 0 0 0 11.7c0 1.93.46 3.76 1.01 5.47l4-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.075 1.19 15.295 0 12 0 7.21 0 3.05 2.78 1.01 6.83l4 3.14c.985-2.95 3.74-5.22 6.99-5.22Z"
    />
  </svg>
);

const EyeIcon: React.FC<{ open: boolean }> = ({ open }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    {open ? (
      <>
        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ) : (
      <>
        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.8 21.8 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A10.87 10.87 0 0 1 12 5c7 0 11 7 11 7a21.74 21.74 0 0 1-3.16 4.19" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </>
    )}
  </svg>
);

export const AuthGateView: React.FC = () => {
  const {
    db,
    authScreenMode,
    setAuthScreenMode,
    enterGuestPreview,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    toggleTheme,
    showToast,
  } = useInstagram();

  // Login state
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Signup state
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [birthMonth, setBirthMonth] = useState('June');
  const [birthDay, setBirthDay] = useState('15');
  const [birthYear, setBirthYear] = useState('2000');
  const [showBirthdayTip, setShowBirthdayTip] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');

  // Forgot password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  // Common feedback state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [language, setLanguage] = useState('English');

  const canSubmitLogin = useMemo(
    () => loginId.trim().length > 0 && loginPassword.length > 0 && !submitting,
    [loginId, loginPassword, submitting]
  );

  const canSubmitSignup = useMemo(
    () =>
      signupEmail.trim().length > 0 &&
      signupPassword.length >= 6 &&
      fullName.trim().length > 0 &&
      !submitting,
    [signupEmail, signupPassword, fullName, submitting]
  );

  const switchMode = (nextMode: 'login' | 'signup' | 'forgot') => {
    setErrorMsg(null);
    setResetSent(false);
    setAuthScreenMode(nextMode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitLogin) return;
    setErrorMsg(null);
    setSubmitting(true);
    const res = await signInWithEmail(loginId, loginPassword);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Unable to sign in. Please try again.');
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupEmail.trim() || !fullName.trim() || signupPassword.length < 6) {
      setErrorMsg('Please complete your email, a password (6+ characters), and full name.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    const res = await signUpWithEmail({
      email: signupEmail,
      password: signupPassword,
      fullName,
      username,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Could not create account.');
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    const res = await sendPasswordReset(resetEmail);
    setSubmitting(false);
    if (res.ok) {
      setResetSent(true);
    } else {
      setErrorMsg(res.error ?? 'Unable to send password reset email.');
    }
  };

  const handleGoogleContinue = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    const user = await signInWithGoogle();
    setSubmitting(false);
    if (!user) {
      setErrorMsg(
        'Google Sign-In could not finish on this host yet, or popup was closed. You can also explore the Feed demo below.'
      );
    }
  };

  const AuthFooter = (
    <footer className="ig-auth-footer">
      <div className="ig-auth-footer__links">
        {FOOTER_LINKS.map((label) => (
          <button
            key={label}
            type="button"
            className="ig-auth-footer__link"
            onClick={() => showToast(`${label} — Feed Social Web`)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="ig-auth-footer__meta">
        <label className="ig-auth-lang-wrap" aria-label="Display language">
          <select
            className="ig-auth-lang-select"
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              showToast(`Display language: ${e.target.value}`);
            }}
          >
            <option value="English">English</option>
            <option value="English (UK)">English (UK)</option>
            <option value="Español">Español</option>
            <option value="Français">Français</option>
            <option value="हिन्दी">हिन्दी</option>
            <option value="日本語">日本語</option>
          </select>
        </label>

        <button
          type="button"
          className="ig-auth-footer__theme"
          onClick={toggleTheme}
          title="Switch light or dark theme"
        >
          <SunMoonIcon isDark={db.theme === 'dark'} size={14} />
          <span>{db.theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>

        <span>© 2026 Feed</span>
      </div>
    </footer>
  );

  if (authScreenMode === 'signup') {
    return (
      <div className="ig-auth-page ig-auth-page--centered">
        <div className="ig-auth-signup-shell">
          <div className="ig-auth-signup-topbar">
            <button
              id="auth-back-to-login"
              type="button"
              className="ig-auth-back-btn"
              onClick={() => switchMode('login')}
              aria-label="Back to Log in"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <div className="ig-auth-signup-brand">
              <InstagramGlyph size={28} />
              <InstagramWordmark height={24} />
            </div>
            <span style={{ width: 36 }} aria-hidden="true" />
          </div>

          <div className="ig-auth-signup-card">
            <h1 className="ig-auth-signup-title">Get started on Feed</h1>
            <p className="ig-auth-signup-subtitle">
              Sign up to see photos, stories, and reels from your friends.
            </p>

            <form className="ig-auth-signup-form" onSubmit={handleSignupSubmit} noValidate>
              <div className="ig-auth-field-group">
                <label htmlFor="signup-email" className="ig-auth-ext-label">
                  Email address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  className="ig-auth-plain-input"
                  placeholder="Email address"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                />
                <p className="ig-auth-helper-copy">
                  You may receive notifications from us for security and login purposes.
                </p>
              </div>

              <div className="ig-auth-field-group">
                <label htmlFor="signup-password" className="ig-auth-ext-label">
                  Password
                </label>
                <div className="ig-auth-input-rel">
                  <input
                    id="signup-password"
                    type={showSignupPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    className="ig-auth-plain-input"
                    placeholder="Password (6+ characters)"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                  />
                  {signupPassword.length > 0 && (
                    <button
                      type="button"
                      className="ig-auth-eye-btn"
                      onClick={() => setShowSignupPw((v) => !v)}
                      aria-label={showSignupPw ? 'Hide password' : 'Show password'}
                    >
                      <EyeIcon open={showSignupPw} />
                    </button>
                  )}
                </div>
              </div>

              <div className="ig-auth-field-group">
                <div className="ig-auth-label-row">
                  <span className="ig-auth-ext-label">Birthday</span>
                  <button
                    type="button"
                    className="ig-auth-info-btn"
                    onClick={() => setShowBirthdayTip((v) => !v)}
                    aria-label="Why do I need to provide my birthday?"
                    title="Why do I need to provide my birthday?"
                  >
                    ?
                  </button>
                </div>
                {showBirthdayTip && (
                  <div className="ig-auth-tip-box">
                    Providing your birthday helps make sure you get the right Feed experience for
                    your age. This won&apos;t be part of your public profile.
                  </div>
                )}
                <div className="ig-auth-birthday-grid">
                  <select
                    aria-label="Month"
                    className="ig-auth-select"
                    value={birthMonth}
                    onChange={(e) => setBirthMonth(e.target.value)}
                  >
                    {MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Day"
                    className="ig-auth-select"
                    value={birthDay}
                    onChange={(e) => setBirthDay(e.target.value)}
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={String(d)}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Year"
                    className="ig-auth-select"
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                  >
                    {YEARS.map((y) => (
                      <option key={y} value={String(y)}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="ig-auth-field-group">
                <label htmlFor="signup-fullname" className="ig-auth-ext-label">
                  Name
                </label>
                <input
                  id="signup-fullname"
                  type="text"
                  autoComplete="name"
                  className="ig-auth-plain-input"
                  placeholder="Full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="ig-auth-field-group">
                <label htmlFor="signup-username" className="ig-auth-ext-label">
                  Username
                </label>
                <input
                  id="signup-username"
                  type="text"
                  autoComplete="username"
                  className="ig-auth-plain-input"
                  placeholder="Username (e.g. alex.mercer)"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>

              <p className="ig-auth-legal-copy">
                People who use our service may have uploaded your contact information to Feed. By
                tapping Submit, you agree to create an account under Feed Terms, Privacy Policy, and
                Cookies Policy.
              </p>

              {errorMsg && (
                <div className="ig-auth-error" role="alert">
                  {errorMsg}
                </div>
              )}

              <button
                id="signup-submit-btn"
                type="submit"
                className={`ig-auth-pill ig-auth-pill--primary ${
                  canSubmitSignup ? '' : 'is-muted'
                }`}
                disabled={submitting}
              >
                {submitting ? 'Creating account...' : 'Submit'}
              </button>

              <button
                type="button"
                className="ig-auth-pill ig-auth-pill--neutral"
                onClick={() => switchMode('login')}
              >
                I already have an account
              </button>

              <button
                type="button"
                className="ig-auth-demo-link"
                onClick={enterGuestPreview}
              >
                Explore Feed demo without signing up
              </button>
            </form>
          </div>
        </div>

        {AuthFooter}
      </div>
    );
  }

  if (authScreenMode === 'forgot') {
    return (
      <div className="ig-auth-page ig-auth-page--centered">
        <div className="ig-auth-signup-shell">
          <div className="ig-auth-signup-topbar">
            <button
              id="auth-back-to-login"
              type="button"
              className="ig-auth-back-btn"
              onClick={() => switchMode('login')}
              aria-label="Back to Log in"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <div className="ig-auth-signup-brand">
              <InstagramWordmark height={26} />
            </div>
            <span style={{ width: 36 }} aria-hidden="true" />
          </div>

          <div className="ig-auth-signup-card" style={{ maxWidth: 440, margin: '0 auto' }}>
            <div className="ig-auth-lock-badge" aria-hidden="true">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                <rect x="4" y="11" width="16" height="10" rx="2.5" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
            </div>
            <h1 className="ig-auth-signup-title" style={{ textAlign: 'center' }}>
              Trouble logging in?
            </h1>
            <p className="ig-auth-signup-subtitle" style={{ textAlign: 'center' }}>
              Enter your email address and we&apos;ll send you a link to get back into your
              account.
            </p>

            <form className="ig-auth-signup-form" onSubmit={handleResetSubmit} noValidate>
              <div className="ig-auth-float-field">
                <input
                  id="reset-email-input"
                  type="email"
                  autoComplete="email"
                  className="ig-auth-float-input"
                  placeholder=" "
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                />
                <label htmlFor="reset-email-input" className="ig-auth-float-label">
                  Email address
                </label>
              </div>

              {errorMsg && (
                <div className="ig-auth-error" role="alert">
                  {errorMsg}
                </div>
              )}

              {resetSent && (
                <div className="ig-auth-success" role="status">
                  Password reset link sent to <strong>{resetEmail}</strong>. Check your inbox.
                </div>
              )}

              <button
                type="submit"
                className={`ig-auth-pill ig-auth-pill--primary ${
                  resetEmail.trim().length > 0 ? '' : 'is-muted'
                }`}
                disabled={submitting}
              >
                {submitting ? 'Sending link...' : 'Send login link'}
              </button>

              <button
                type="button"
                className="ig-auth-pill ig-auth-pill--outline"
                onClick={() => switchMode('signup')}
              >
                Create new account
              </button>

              <button
                type="button"
                className="ig-auth-pill ig-auth-pill--neutral"
                onClick={() => switchMode('login')}
              >
                Back to login
              </button>
            </form>
          </div>
        </div>

        {AuthFooter}
      </div>
    );
  }

  // Default 2026 Split-Screen Instagram Web Login Gate
  return (
    <div className="ig-auth-page">
      {/* Compact Mobile Header (shown cleanly under desktop split breakpoint) */}
      <header className="ig-auth-mobile-banner">
        <div className="ig-auth-mobile-banner__inner">
          <InstagramGlyph size={28} />
          <InstagramWordmark height={24} />
        </div>
      </header>

      <div className="ig-auth-split">
        {/* Left Visual Showcase Column */}
        <section className="ig-auth-hero" aria-label="Feed moments preview">
          <div className="ig-auth-hero__brand">
            <div className="ig-auth-logo-tile" aria-hidden="true">
              <InstagramGlyph size={38} />
            </div>
            <InstagramWordmark height={30} />
          </div>

          <div className="ig-auth-hero__center">
            <h1 className="ig-auth-hero__headline">
              See everyday moments from your{' '}
              <span className="ig-auth-gradient-text">close friends.</span>
            </h1>

            <div className="ig-auth-collage" aria-hidden="true">
              <div className="ig-auth-collage__glow" />

              {/* Left Story Card */}
              <div className="ig-auth-card ig-auth-card--left">
                <img
                  src="/images/post-matcha-latte.jpg"
                  alt=""
                  className="ig-auth-card__img"
                />
                <div className="ig-auth-card__top">
                  <span className="ig-auth-card__ring">
                    <img src="/images/avatar-maya.jpg" alt="" />
                  </span>
                  <span className="ig-auth-card__user">maya.lin</span>
                </div>
                <span className="ig-auth-card__sticker">Bestie ✨</span>
              </div>

              {/* Right Story Card */}
              <div className="ig-auth-card ig-auth-card--right">
                <img
                  src="/images/post-coastal-cliff.jpg"
                  alt=""
                  className="ig-auth-card__img"
                />
                <div className="ig-auth-card__top">
                  <span className="ig-auth-card__ring">
                    <img src="/images/avatar-kai.jpg" alt="" />
                  </span>
                  <span className="ig-auth-card__user">kai.adventures</span>
                </div>
                <span className="ig-auth-card__reaction">🔥 24</span>
              </div>

              {/* Center Hero Card */}
              <div className="ig-auth-card ig-auth-card--center">
                <img
                  src="/images/post-tokyo-alley.jpg"
                  alt=""
                  className="ig-auth-card__img"
                />
                <div className="ig-auth-card__bars">
                  <span className="is-filled" />
                  <span />
                  <span />
                </div>
                <div className="ig-auth-card__top">
                  <span className="ig-auth-card__ring ig-auth-card__ring--cf">
                    <img src="/images/avatar-elena.jpg" alt="" />
                  </span>
                  <div className="ig-auth-card__meta">
                    <span className="ig-auth-card__user">
                      elena.studio <VerifiedBadge size={12} />
                    </span>
                    <span className="ig-auth-card__cf-pill">★ Close Friends</span>
                  </div>
                </div>
                <div className="ig-auth-card__bottom">
                  <span className="ig-auth-card__reply">Reply...</span>
                  <span className="ig-auth-card__heart">♥</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Borderless Sign-In Form Column */}
        <main className="ig-auth-form-col">
          <div className="ig-auth-form-box">
            <h2 className="ig-auth-form-title">Log into Feed</h2>

            <form className="ig-auth-login-form" onSubmit={handleLoginSubmit} noValidate>
              <div className="ig-auth-float-field">
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  className="ig-auth-float-input"
                  placeholder=" "
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                />
                <label htmlFor="login-identifier" className="ig-auth-float-label">
                  Mobile number, username or email
                </label>
              </div>

              <div className="ig-auth-float-field">
                <input
                  id="login-password"
                  type={showLoginPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="ig-auth-float-input ig-auth-float-input--pw"
                  placeholder=" "
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
                <label htmlFor="login-password" className="ig-auth-float-label">
                  Password
                </label>
                {loginPassword.length > 0 && (
                  <button
                    type="button"
                    className="ig-auth-eye-btn"
                    onClick={() => setShowLoginPw((v) => !v)}
                    aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                  >
                    <EyeIcon open={showLoginPw} />
                  </button>
                )}
              </div>

              {errorMsg && (
                <div className="ig-auth-error" role="alert">
                  {errorMsg}
                </div>
              )}

              <button
                id="login-submit-btn"
                type="submit"
                className={`ig-auth-pill ig-auth-pill--primary ${
                  canSubmitLogin ? '' : 'is-muted'
                }`}
                disabled={submitting}
              >
                {submitting ? 'Logging in...' : 'Log in'}
              </button>

              <button
                id="login-forgot-btn"
                type="button"
                className="ig-auth-forgot-link"
                onClick={() => switchMode('forgot')}
              >
                Forgot password?
              </button>
            </form>

            <div className="ig-auth-actions-stack">
              <button
                id="login-google-btn"
                type="button"
                className="ig-auth-pill ig-auth-pill--neutral"
                onClick={handleGoogleContinue}
                disabled={submitting}
              >
                <GoogleColorIcon />
                <span>Continue with Google</span>
              </button>

              <button
                id="login-create-account-btn"
                type="button"
                className="ig-auth-pill ig-auth-pill--outline"
                onClick={() => switchMode('signup')}
              >
                Create new account
              </button>

              <button
                id="explore-demo-btn"
                type="button"
                className="ig-auth-demo-link"
                onClick={enterGuestPreview}
              >
                <span>Explore Feed demo</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </div>

            <div className="ig-auth-bottom-mark">
              <InstagramWordmark height={20} />
            </div>
          </div>
        </main>
      </div>

      {AuthFooter}
    </div>
  );
};
