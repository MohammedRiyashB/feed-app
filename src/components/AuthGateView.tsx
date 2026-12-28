import React, { useEffect, useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  AlertCircleIcon,
  InstagramGlyph,
  InstagramWordmark,
  SunMoonIcon,
} from './Icons';
import { consumeSwitchEmail } from '../services/accountRegistry';
import { clearPendingAuthHandoff, createAuthHandoffRequest } from '../services/authHandoff';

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

const COMPACT_FOOTER_LINKS: { label: string; path: string }[] = [
  { label: 'About', path: '/about' },
  { label: 'Founder', path: '/founder' },
  { label: 'Help', path: '/help' },
  { label: 'Privacy', path: '/privacy' },
  { label: 'Terms', path: '/terms' },
  { label: 'Storage', path: '/storage' },
];

type NativePickResult = { email?: string; cancelled?: boolean; fallback?: boolean };

function pickNativeGoogleAccount(): Promise<NativePickResult> {
  const bridge = (
    window as Window & { FeedAndroid?: { pickGoogleAccount?: () => void } }
  ).FeedAndroid;
  if (!bridge?.pickGoogleAccount) {
    return Promise.resolve({ fallback: true });
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: NativePickResult) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('feed:google-account', onPick);
      window.clearTimeout(timer);
      resolve(res);
    };
    const onPick = (ev: Event) => {
      const detail = (ev as CustomEvent<NativePickResult>).detail;
      finish(detail || { fallback: true });
    };
    const timer = window.setTimeout(() => finish({ fallback: true }), 45_000);
    window.addEventListener('feed:google-account', onPick);
    try {
      bridge.pickGoogleAccount?.();
    } catch {
      finish({ fallback: true });
    }
  });
}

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
  const { navigate } = useRouter();
  const {
    db,
    authScreenMode,
    setAuthScreenMode,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    toggleTheme,
  } = useInstagram();

  const [loginId, setLoginId] = useState(() => consumeSwitchEmail());
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [birthMonth, setBirthMonth] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [showBirthdayDialog, setShowBirthdayDialog] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
    birthday?: string;
    username?: string;
  }>({});

  const [resetEmail, setResetEmail] = useState('');
  const [resetFieldError, setResetFieldError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!showBirthdayDialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowBirthdayDialog(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showBirthdayDialog]);

  const canSubmitLogin = useMemo(
    () => loginId.trim().length > 0 && loginPassword.length > 0 && !submitting,
    [loginId, loginPassword, submitting]
  );

  const switchMode = (nextMode: 'login' | 'signup' | 'forgot') => {
    setErrorMsg(null);
    setFieldErrors({});
    setResetFieldError(null);
    setResetSent(false);
    setShowBirthdayDialog(false);
    setAuthScreenMode(nextMode);
    navigate(
      nextMode === 'signup' ? '/signup' : nextMode === 'forgot' ? '/forgot-password' : '/login'
    );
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
    const errs: typeof fieldErrors = {};
    const trimmedEmail = signupEmail.trim();
    if (!trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      errs.email = 'Please enter a valid email address.';
    }
    if (signupPassword.length < 6) {
      errs.password =
        'Enter a combination of at least six numbers, letters and punctuation marks (like ! and &).';
    }
    if (!birthMonth || !birthDay || !birthYear) {
      errs.birthday = 'Select your birthday. You can change who can see this later.';
    }
    const cleanUser = username.trim().toLowerCase().replace(/^@/, '');
    if (!cleanUser) {
      errs.username = 'Please select a username for your account.';
    } else if (/[^a-z0-9._]/.test(cleanUser)) {
      errs.username = 'Usernames can only use letters, numbers, periods, and underscores.';
    } else if (cleanUser.length < 3 || cleanUser.length > 30) {
      errs.username = 'Username must be between 3 and 30 characters.';
    } else if (cleanUser.startsWith('.') || cleanUser.endsWith('.') || cleanUser.includes('..')) {
      errs.username = "Usernames can't start/end with a period or contain consecutive periods.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrorMsg(null);
      return;
    }

    setFieldErrors({});
    setErrorMsg(null);
    setSubmitting(true);
    const res = await signUpWithEmail({
      email: trimmedEmail,
      password: signupPassword,
      fullName: fullName.trim() || cleanUser,
      username: cleanUser,
    });
    setSubmitting(false);
    if (!res.ok) {
      if (res.field) {
        setFieldErrors({ [res.field]: res.error ?? 'Invalid value.' });
      } else {
        setErrorMsg(res.error ?? 'Could not create account.');
      }
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = resetEmail.trim();
    if (!trimmed) {
      setResetFieldError('You’ll need to enter your email address to continue.');
      setErrorMsg(null);
      return;
    }
    if (!trimmed.includes('@') || !trimmed.includes('.')) {
      setResetFieldError('Please enter a valid email address.');
      setErrorMsg(null);
      return;
    }
    setResetFieldError(null);
    setErrorMsg(null);
    setSubmitting(true);
    const res = await sendPasswordReset(trimmed);
    setSubmitting(false);
    if (res.ok) {
      setResetSent(true);
    } else {
      setErrorMsg(res.error ?? 'Unable to send password reset email.');
    }
  };

  const handleGoogleContinue = async () => {
    setErrorMsg(null);
    const bridge = (
      window as Window & {
        FeedAndroid?: { openExternalBrowser?: (url: string) => boolean; pickGoogleAccount?: () => void };
      }
    ).FeedAndroid;

    // Feed Android v2.0.3+: launch default system browser (Chrome) with SHA-256 state hash + nonce
    if (bridge?.openExternalBrowser) {
      setSubmitting(true);
      try {
        const { handoffUrl } = await createAuthHandoffRequest();
        const launched = bridge.openExternalBrowser(handoffUrl);
        if (launched) {
          setErrorMsg(null);
          // Reset button cleanly if user returns without completing sign-in
          const onVis = () => {
            if (!document.hidden) {
              document.removeEventListener('visibilitychange', onVis);
              window.setTimeout(() => setSubmitting(false), 1200);
            }
          };
          document.addEventListener('visibilitychange', onVis);
          window.setTimeout(() => setSubmitting(false), 6000);
          return;
        }
        clearPendingAuthHandoff();
      } catch {
        clearPendingAuthHandoff();
      }
    }

    setSubmitting(true);
    try {
      const pick = await pickNativeGoogleAccount();
      if (pick.cancelled) {
        setSubmitting(false);
        return;
      }
      const user = await signInWithGoogle(pick.email || undefined);
      setSubmitting(false);
      if (!user) {
        setErrorMsg('Google Sign-In could not complete. Please try again.');
      }
    } catch {
      setSubmitting(false);
      setErrorMsg('Google Sign-In could not complete. Please try again.');
    }
  };

  const renderFooter = (links: { label: string; path: string }[]) => (
    <footer className="ig-auth-footer">
      <div className="ig-auth-footer__links">
        {links.map((item) => (
          <button
            key={item.path}
            type="button"
            className="ig-auth-footer__link"
            onClick={() => navigate(item.path)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="ig-auth-footer__meta">
        <span>English</span>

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
      <div className="ig-auth-page ig-auth-page--centered ig-auth-pastel">
        <div className="ig-auth-signup-shell ig-anim-rise">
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
              <InstagramGlyph size={24} />
              <InstagramWordmark height={22} />
            </div>
            <span style={{ width: 40 }} aria-hidden="true" />
          </div>

          <div className="ig-auth-signup-card">
            <h1 className="ig-auth-signup-title">Get started on Feed</h1>
            <p className="ig-auth-signup-subtitle">
              Create your account to share posts, threads, photos, and stories in real time.
            </p>

            <form className="ig-auth-signup-form" onSubmit={handleSignupSubmit} noValidate>
              <div className={`ig-auth-field-group ${fieldErrors.email ? 'is-invalid' : ''}`}>
                <label htmlFor="signup-email" className="ig-auth-ext-label">
                  Email address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(fieldErrors.email)}
                  className="ig-auth-plain-input"
                  placeholder="Email address"
                  value={signupEmail}
                  onChange={(e) => {
                    setSignupEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                />
                {fieldErrors.email && (
                  <p className="ig-auth-inline-error" role="alert">
                    <AlertCircleIcon size={14} />
                    <span>{fieldErrors.email}</span>
                  </p>
                )}
              </div>

              <div className={`ig-auth-field-group ${fieldErrors.password ? 'is-invalid' : ''}`}>
                <label htmlFor="signup-password" className="ig-auth-ext-label">
                  Password
                </label>
                <div className="ig-auth-input-rel">
                  <input
                    id="signup-password"
                    type={showSignupPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    className="ig-auth-plain-input ig-auth-float-input--pw"
                    placeholder="Password (6+ characters)"
                    value={signupPassword}
                    onChange={(e) => {
                      setSignupPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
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
                {fieldErrors.password && (
                  <p className="ig-auth-inline-error" role="alert">
                    <AlertCircleIcon size={14} />
                    <span>{fieldErrors.password}</span>
                  </p>
                )}
              </div>

              <div className={`ig-auth-field-group ${fieldErrors.birthday ? 'is-invalid' : ''}`}>
                <div className="ig-auth-label-row">
                  <span className="ig-auth-ext-label">Birthday</span>
                  <button
                    type="button"
                    className="ig-auth-info-btn"
                    onClick={() => setShowBirthdayDialog(true)}
                    aria-label="Why do I need to provide my birthday?"
                  >
                    ?
                  </button>
                </div>
                <div className="ig-auth-birthday-grid">
                  <select
                    aria-label="Month"
                    aria-invalid={Boolean(fieldErrors.birthday)}
                    className="ig-auth-select"
                    value={birthMonth}
                    onChange={(e) => {
                      setBirthMonth(e.target.value);
                      if (fieldErrors.birthday) {
                        setFieldErrors((prev) => ({ ...prev, birthday: undefined }));
                      }
                    }}
                  >
                    <option value="">Month</option>
                    {MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Day"
                    aria-invalid={Boolean(fieldErrors.birthday)}
                    className="ig-auth-select"
                    value={birthDay}
                    onChange={(e) => {
                      setBirthDay(e.target.value);
                      if (fieldErrors.birthday) {
                        setFieldErrors((prev) => ({ ...prev, birthday: undefined }));
                      }
                    }}
                  >
                    <option value="">Day</option>
                    {DAYS.map((d) => (
                      <option key={d} value={String(d)}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Year"
                    aria-invalid={Boolean(fieldErrors.birthday)}
                    className="ig-auth-select"
                    value={birthYear}
                    onChange={(e) => {
                      setBirthYear(e.target.value);
                      if (fieldErrors.birthday) {
                        setFieldErrors((prev) => ({ ...prev, birthday: undefined }));
                      }
                    }}
                  >
                    <option value="">Year</option>
                    {YEARS.map((y) => (
                      <option key={y} value={String(y)}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                {fieldErrors.birthday && (
                  <p className="ig-auth-inline-error ig-auth-inline-error--plain" role="alert">
                    {fieldErrors.birthday}
                  </p>
                )}
              </div>

              <div className="ig-auth-field-group">
                <label htmlFor="signup-fullname" className="ig-auth-ext-label">
                  Name <span className="ig-auth-opt-tag">(optional)</span>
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

              <div className={`ig-auth-field-group ${fieldErrors.username ? 'is-invalid' : ''}`}>
                <label htmlFor="signup-username" className="ig-auth-ext-label">
                  Username
                </label>
                <input
                  id="signup-username"
                  type="text"
                  maxLength={30}
                  autoComplete="username"
                  aria-invalid={Boolean(fieldErrors.username)}
                  className="ig-auth-plain-input"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => {
                    setUsername(
                      e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 30)
                    );
                    if (fieldErrors.username) {
                      setFieldErrors((prev) => ({ ...prev, username: undefined }));
                    }
                  }}
                />
                {!fieldErrors.username && (
                  <p style={{ fontSize: 11.5, color: 'var(--ig-text-secondary)', margin: '4px 2px 0' }}>
                    Unique handle · 3–30 chars (letters, numbers, . and _)
                  </p>
                )}
                {fieldErrors.username && (
                  <p className="ig-auth-inline-error" role="alert">
                    <AlertCircleIcon size={14} />
                    <span>{fieldErrors.username}</span>
                  </p>
                )}
              </div>

              <p className="ig-auth-legal-copy">
                By tapping Submit, you agree to create an account under Feed&apos;s{' '}
                <button
                  type="button"
                  className="tr-auth-inline-link"
                  onClick={() => navigate('/terms')}
                >
                  Terms
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  className="tr-auth-inline-link"
                  onClick={() => navigate('/privacy')}
                >
                  Privacy Policy
                </button>
                .
              </p>

              {errorMsg && (
                <div className="ig-auth-error" role="alert">
                  {errorMsg}
                </div>
              )}

              <button
                id="signup-submit-btn"
                type="submit"
                className="ig-auth-pill ig-auth-pill--primary"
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
            </form>
          </div>
        </div>

        {showBirthdayDialog && (
          <div
            className="ig-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="birthday-info-title"
            onClick={() => setShowBirthdayDialog(false)}
          >
            <div className="ig-modal-card ig-auth-info-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="ig-modal-header">
                <span />
                <h2 id="birthday-info-title" style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
                  Birthdays
                </h2>
                <button
                  type="button"
                  onClick={() => setShowBirthdayDialog(false)}
                  aria-label="Close"
                  style={{ fontSize: 20, color: 'var(--ig-text-secondary)' }}
                >
                  ×
                </button>
              </div>
              <div style={{ padding: '18px 20px', fontSize: 14, lineHeight: 1.5, color: 'var(--ig-text-secondary)' }}>
                Providing your birthday helps keep the Feed community age-appropriate. It is not
                shown on your public profile.
              </div>
              <div style={{ padding: '0 20px 18px' }}>
                <button
                  type="button"
                  className="ig-auth-pill ig-auth-pill--primary"
                  onClick={() => setShowBirthdayDialog(false)}
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        )}

        {renderFooter(COMPACT_FOOTER_LINKS)}
      </div>
    );
  }

  if (authScreenMode === 'forgot') {
    return (
      <div className="ig-auth-page ig-auth-page--centered ig-auth-pastel">
        <div className="ig-auth-signup-shell ig-anim-rise">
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
              <InstagramGlyph size={24} />
              <InstagramWordmark height={22} />
            </div>
            <span style={{ width: 40 }} aria-hidden="true" />
          </div>

          <div className="ig-auth-signup-card" style={{ maxWidth: 600, margin: '8px auto 0' }}>
            <h1 className="ig-auth-signup-title">Find your account</h1>
            <p className="ig-auth-signup-subtitle">
              Enter your email address to receive a password reset link.
            </p>

            <form className="ig-auth-signup-form" onSubmit={handleResetSubmit} noValidate>
              <div className={`ig-auth-field-group ${resetFieldError ? 'is-invalid' : ''}`}>
                <input
                  id="reset-email-input"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(resetFieldError)}
                  className="ig-auth-plain-input"
                  placeholder="Email address"
                  value={resetEmail}
                  onChange={(e) => {
                    setResetEmail(e.target.value);
                    if (resetFieldError) setResetFieldError(null);
                  }}
                />
                {resetFieldError && (
                  <p className="ig-auth-inline-error" role="alert">
                    <AlertCircleIcon size={14} />
                    <span>{resetFieldError}</span>
                  </p>
                )}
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
                className="ig-auth-pill ig-auth-pill--primary"
                disabled={submitting}
              >
                {submitting ? 'Sending link...' : 'Continue'}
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

        {renderFooter(COMPACT_FOOTER_LINKS)}
      </div>
    );
  }

  return (
    <div className="tr-auth-screen">
      <button
        type="button"
        className="tr-auth-theme-toggle"
        onClick={toggleTheme}
        aria-label="Toggle light or dark mode"
        title="Switch theme"
      >
        <SunMoonIcon isDark={db.theme === 'dark'} size={18} />
      </button>

      <main className="tr-auth-center ig-anim-rise">
        {/* Official Feed Mark + Wordmark (matching clean centered Threads reference) */}
        <div className="tr-auth-brand" aria-label="Feed">
          <InstagramGlyph size={44} />
          <InstagramWordmark height={36} />
        </div>

        <p className="tr-auth-terms">
          By continuing, you agree to our{' '}
          <button type="button" className="tr-auth-inline-link" onClick={() => navigate('/terms')}>
            terms
          </button>{' '}
          and{' '}
          <button type="button" className="tr-auth-inline-link" onClick={() => navigate('/privacy')}>
            policies
          </button>
          .
        </p>

        {/* Primary Email + Password Cell */}
        <form className="tr-auth-cell" onSubmit={handleLoginSubmit} noValidate>
          <input
            id="login-identifier"
            type="email"
            autoComplete="email"
            className="tr-auth-input"
            placeholder="Email address"
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
          />

          <div className="tr-auth-pw-wrap">
            <input
              id="login-password"
              type={showLoginPw ? 'text' : 'password'}
              autoComplete="current-password"
              className="tr-auth-input tr-auth-input--pw"
              placeholder="Password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
            />
            {loginPassword.length > 0 && (
              <button
                type="button"
                className="tr-auth-eye"
                onClick={() => setShowLoginPw((v) => !v)}
                aria-label={showLoginPw ? 'Hide password' : 'Show password'}
              >
                <EyeIcon open={showLoginPw} />
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="ig-auth-error tr-auth-error" role="alert">
              {errorMsg}
            </div>
          )}

          <button
            id="login-submit-btn"
            type="submit"
            className={`tr-auth-submit ${canSubmitLogin ? '' : 'is-muted'}`}
            disabled={!canSubmitLogin}
          >
            {submitting ? 'Logging in…' : 'Log in'}
          </button>

          <div className="tr-auth-cell-links">
            <button
              id="login-forgot-btn"
              type="button"
              className="tr-auth-text-link"
              onClick={() => switchMode('forgot')}
            >
              Forgot password?
            </button>
            <button
              id="login-create-account-btn"
              type="button"
              className="tr-auth-text-link tr-auth-text-link--strong"
              onClick={() => switchMode('signup')}
            >
              Create account
            </button>
          </div>
        </form>

        <div className="tr-auth-or" aria-hidden="true">
          <span>or</span>
        </div>

        {/* Threads-style Rounded Row Card: Log in with Google */}
        <button
          id="login-google-btn"
          type="button"
          className="tr-auth-provider-cell"
          onClick={handleGoogleContinue}
          disabled={submitting}
        >
          <span className="tr-auth-provider-badge">
            <GoogleColorIcon />
          </span>
          <span className="tr-auth-provider-copy">
            <strong>Log in with Google</strong>
            <small>Continue with your Google account</small>
          </span>
          <svg className="tr-auth-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>

        <nav className="tr-auth-footer" aria-label="Feed information links">
          {COMPACT_FOOTER_LINKS.map((item) => (
            <button
              key={item.path}
              type="button"
              className="tr-auth-footer-link"
              onClick={() => navigate(item.path)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </main>
    </div>
  );
};
