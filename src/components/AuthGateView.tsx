import React, { useEffect, useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  InstagramGlyph,
  InstagramWordmark,
  SunMoonIcon,
} from './Icons';
import { CustomBirthdayPicker } from './CustomBirthdayPicker';
import { consumeSwitchEmail } from '../services/accountRegistry';
import { clearPendingAuthHandoff, createAuthHandoffRequest } from '../services/authHandoff';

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

function getPasswordStrength(pw: string): { level: 0 | 1 | 2 | 3; label: string } {
  if (!pw) return { level: 0, label: '' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 9) score += 1;
  if (/[A-Z]/.test(pw) || /\d/.test(pw) || /[^a-zA-Z0-9]/.test(pw)) score += 1;
  const lvl = Math.min(3, Math.max(1, score)) as 1 | 2 | 3;
  return { level: lvl, label: lvl === 1 ? 'Weak' : lvl === 2 ? 'Good' : 'Strong' };
}

function buildHandleSuggestions(base: string): string[] {
  const clean = base.replace(/[^a-z0-9_]/g, '').slice(0, 18) || 'user';
  const suffix = Math.floor(10 + (clean.length * 7) % 89);
  return [`${clean}_${suffix}`, `${clean}.feed`, `${clean}07`].map((s) => s.slice(0, 30));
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
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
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

type UsernameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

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
    checkUsernameAvailability,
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
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>('idle');
  const [usernameFeedback, setUsernameFeedback] = useState('');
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
      if (e.key === 'Escape') setShowBirthdayDialog(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showBirthdayDialog]);

  // Live debounced database username uniqueness check on /signup
  useEffect(() => {
    if (authScreenMode !== 'signup') return;
    const raw = username.trim().toLowerCase().replace(/^@/, '');
    if (!raw) {
      return;
    }
    if (/[^a-z0-9._]/.test(raw) || raw.length < 3 || raw.length > 30 || raw.startsWith('.') || raw.endsWith('.') || raw.includes('..')) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setUsernameStatus('checking');
      setUsernameFeedback('');
      void checkUsernameAvailability(raw).then((res) => {
        if (cancelled) return;
        if (res.available) {
          setUsernameStatus('available');
          setUsernameFeedback(`@${res.normalized} is available`);
          setFieldErrors((prev) => ({ ...prev, username: undefined }));
        } else {
          setUsernameStatus(res.error?.includes('already taken') ? 'taken' : 'invalid');
          setUsernameFeedback(res.error || 'Username unavailable.');
          setFieldErrors((prev) => ({
            ...prev,
            username: res.error || 'Please choose a different username.',
          }));
        }
      });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, authScreenMode, checkUsernameAvailability]);

  const canSubmitLogin = useMemo(
    () => loginId.trim().length > 0 && loginPassword.length > 0 && !submitting,
    [loginId, loginPassword, submitting]
  );

  const pwStrength = useMemo(() => getPasswordStrength(signupPassword), [signupPassword]);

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

  const handleUsernameInput = (rawVal: string) => {
    const clean = rawVal.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 30);
    setUsername(clean);
    setFieldErrors((prev) => ({ ...prev, username: undefined }));
    if (!clean) {
      setUsernameStatus('idle');
      setUsernameFeedback('');
    } else if (clean.length < 3 || clean.startsWith('.') || clean.endsWith('.') || clean.includes('..')) {
      setUsernameStatus('invalid');
      setUsernameFeedback(
        clean.length < 3 ? 'Use at least 3 characters.' : "Can't start/end with '.' or use '..'."
      );
    } else {
      setUsernameStatus('checking');
      setUsernameFeedback('Checking availability…');
    }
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
      errs.password = 'Password must be at least 6 characters.';
    }
    if (!birthMonth || !birthDay || !birthYear) {
      errs.birthday = 'Please select your month, day, and year.';
    }
    const cleanUser = username.trim().toLowerCase().replace(/^@/, '');
    if (!cleanUser) {
      errs.username = 'Please choose a username.';
    } else if (/[^a-z0-9._]/.test(cleanUser)) {
      errs.username = 'Use only letters, numbers, periods, and underscores.';
    } else if (cleanUser.length < 3 || cleanUser.length > 30) {
      errs.username = 'Username must be 3–30 characters.';
    } else if (cleanUser.startsWith('.') || cleanUser.endsWith('.') || cleanUser.includes('..')) {
      errs.username = "Can't start/end with '.' or use consecutive dots.";
    } else if (usernameStatus === 'taken') {
      errs.username = `Username "@${cleanUser}" is already taken.`;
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
      if (res.field === 'username') {
        setUsernameStatus('taken');
        setUsernameFeedback(res.error ?? 'Username already taken.');
      }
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
      setResetFieldError('Enter your email address to continue.');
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

  const renderFooterStrip = () => (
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
  );

  if (authScreenMode === 'signup') {
    const suggestions = usernameStatus === 'taken' ? buildHandleSuggestions(username) : [];
    return (
      <div className="tr-auth-page--form fp-enter">
        <header className="tr-auth-topbar">
          <button
            id="auth-back-to-login"
            type="button"
            className="fp-icon-btn"
            onClick={() => switchMode('login')}
            aria-label="Back to Log in"
          >
            <ArrowLeftIcon size={21} />
          </button>
          <div className="tr-auth-brand-mini" aria-label="Feed">
            <InstagramGlyph size={22} />
            <InstagramWordmark height={19} />
          </div>
          <button
            type="button"
            className="fp-icon-btn"
            onClick={toggleTheme}
            aria-label="Switch theme"
          >
            <SunMoonIcon isDark={db.theme === 'dark'} size={18} />
          </button>
        </header>

        <main className="tr-auth-form-wrap">
          <div className="tr-signup-card">
            <div className="tr-signup-head">
              <h1>Create account</h1>
              <p>Join Feed in seconds with a unique username.</p>
            </div>

            <form className="tr-signup-form" onSubmit={handleSignupSubmit} noValidate>
              <div className={`tr-sf-group ${fieldErrors.email ? 'is-invalid' : ''}`}>
                <label htmlFor="signup-email" className="tr-sf-label">Email</label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(fieldErrors.email)}
                  className="tr-sf-input"
                  placeholder="you@example.com"
                  value={signupEmail}
                  onChange={(e) => {
                    setSignupEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                />
                {fieldErrors.email && (
                  <p className="tr-sf-err" role="alert">
                    <AlertCircleIcon size={13} />
                    <span>{fieldErrors.email}</span>
                  </p>
                )}
              </div>

              <div className={`tr-sf-group ${fieldErrors.password ? 'is-invalid' : ''}`}>
                <label htmlFor="signup-password" className="tr-sf-label">Password</label>
                <div className="tr-sf-input-wrap">
                  <input
                    id="signup-password"
                    type={showSignupPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    className="tr-sf-input tr-sf-input--pw"
                    placeholder="At least 6 characters"
                    value={signupPassword}
                    onChange={(e) => {
                      setSignupPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                    }}
                  />
                  {signupPassword.length > 0 && (
                    <button
                      type="button"
                      className="tr-sf-eye"
                      onClick={() => setShowSignupPw((v) => !v)}
                      aria-label={showSignupPw ? 'Hide password' : 'Show password'}
                    >
                      <EyeIcon open={showSignupPw} />
                    </button>
                  )}
                </div>
                {signupPassword.length > 0 && (
                  <div className="tr-pw-meter" aria-label={`Password strength: ${pwStrength.label}`}>
                    <span className={`tr-pw-seg ${pwStrength.level >= 1 ? `lvl-${pwStrength.level}` : ''}`} />
                    <span className={`tr-pw-seg ${pwStrength.level >= 2 ? `lvl-${pwStrength.level}` : ''}`} />
                    <span className={`tr-pw-seg ${pwStrength.level >= 3 ? `lvl-${pwStrength.level}` : ''}`} />
                    <span className="tr-pw-label">{pwStrength.label}</span>
                  </div>
                )}
                {fieldErrors.password && (
                  <p className="tr-sf-err" role="alert">
                    <AlertCircleIcon size={13} />
                    <span>{fieldErrors.password}</span>
                  </p>
                )}
              </div>

              <div className={`tr-sf-group ${fieldErrors.birthday ? 'is-invalid' : ''}`}>
                <div className="tr-sf-label-row">
                  <span className="tr-sf-label">Birthday</span>
                  <button
                    type="button"
                    className="tr-sf-info-btn"
                    onClick={() => setShowBirthdayDialog(true)}
                    aria-label="Why do I need to provide my birthday?"
                  >
                    ?
                  </button>
                </div>
                <CustomBirthdayPicker
                  month={birthMonth}
                  day={birthDay}
                  year={birthYear}
                  invalid={Boolean(fieldErrors.birthday)}
                  onChange={({ month, day, year }) => {
                    setBirthMonth(month);
                    setBirthDay(day);
                    setBirthYear(year);
                    if (fieldErrors.birthday) setFieldErrors((p) => ({ ...p, birthday: undefined }));
                  }}
                />
                {fieldErrors.birthday && (
                  <p className="tr-sf-err" role="alert">
                    <AlertCircleIcon size={13} />
                    <span>{fieldErrors.birthday}</span>
                  </p>
                )}
              </div>

              <div className="tr-sf-group">
                <label htmlFor="signup-fullname" className="tr-sf-label">
                  Display name <span className="tr-sf-opt">(optional)</span>
                </label>
                <input
                  id="signup-fullname"
                  type="text"
                  autoComplete="name"
                  className="tr-sf-input"
                  placeholder="Your name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div
                className={`tr-sf-group ${
                  fieldErrors.username || usernameStatus === 'taken' || usernameStatus === 'invalid'
                    ? 'is-invalid'
                    : usernameStatus === 'available'
                    ? 'is-valid'
                    : ''
                }`}
              >
                <label htmlFor="signup-username" className="tr-sf-label">Username</label>
                <div className="tr-sf-input-wrap">
                  <span className="tr-sf-prefix" aria-hidden="true">@</span>
                  <input
                    id="signup-username"
                    type="text"
                    maxLength={30}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-invalid={Boolean(fieldErrors.username)}
                    className="tr-sf-input tr-sf-input--prefixed"
                    placeholder="unique_handle"
                    value={username}
                    onChange={(e) => handleUsernameInput(e.target.value)}
                  />
                  {usernameStatus === 'checking' && (
                    <span className="tr-un-status" aria-hidden="true">
                      <span className="tr-un-spinner" />
                    </span>
                  )}
                  {usernameStatus === 'available' && (
                    <span className="tr-un-status is-ok" aria-hidden="true">✓</span>
                  )}
                  {(usernameStatus === 'taken' || usernameStatus === 'invalid') && (
                    <span className="tr-un-status is-bad" aria-hidden="true">×</span>
                  )}
                </div>

                {fieldErrors.username ? (
                  <p className="tr-sf-err" role="alert">
                    <AlertCircleIcon size={13} />
                    <span>{fieldErrors.username}</span>
                  </p>
                ) : usernameStatus === 'available' ? (
                  <p className="tr-sf-hint is-ok">{usernameFeedback}</p>
                ) : (
                  <p className="tr-sf-hint">
                    {usernameFeedback || '3–30 chars · letters, numbers, . and _ (strictly unique)'}
                  </p>
                )}

                {suggestions.length > 0 && (
                  <div className="tr-un-suggestions" aria-label="Suggested usernames">
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="tr-un-chip"
                        onClick={() => handleUsernameInput(s)}
                      >
                        @{s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <p className="tr-sf-legal">
                By continuing, you agree to Feed&apos;s{' '}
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
                <div className="ig-auth-error tr-auth-error" role="alert">
                  {errorMsg}
                </div>
              )}

              <button
                id="signup-submit-btn"
                type="submit"
                className="tr-signup-submit"
                disabled={submitting || usernameStatus === 'taken' || usernameStatus === 'checking'}
              >
                {submitting ? 'Creating account…' : 'Create account'}
              </button>

              <button
                type="button"
                className="tr-signup-switch"
                onClick={() => switchMode('login')}
              >
                Already have an account? Log in
              </button>
            </form>
          </div>

          {renderFooterStrip()}
        </main>

        {showBirthdayDialog && (
          <div
            className="tr-dp-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="birthday-info-title"
            onClick={() => setShowBirthdayDialog(false)}
          >
            <div className="tr-dp-sheet" style={{ padding: '18px 20px calc(var(--safe-bottom, 0px) + 18px)' }} onClick={(e) => e.stopPropagation()}>
              <div className="tr-dp-grabber" aria-hidden="true" />
              <h2 id="birthday-info-title" style={{ margin: '8px 0 8px', fontSize: 17, fontWeight: 700 }}>
                Why we ask for your birthday
              </h2>
              <p style={{ margin: '0 0 18px', fontSize: 14, lineHeight: 1.5, color: 'var(--rb-ink-2, #a1a1aa)' }}>
                Providing your birthday helps keep Feed age-appropriate. It is never displayed
                publicly on your profile.
              </p>
              <button
                type="button"
                className="tr-dp-done"
                onClick={() => setShowBirthdayDialog(false)}
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (authScreenMode === 'forgot') {
    return (
      <div className="tr-auth-page--form fp-enter">
        <header className="tr-auth-topbar">
          <button
            id="auth-back-to-login"
            type="button"
            className="fp-icon-btn"
            onClick={() => switchMode('login')}
            aria-label="Back to Log in"
          >
            <ArrowLeftIcon size={21} />
          </button>
          <div className="tr-auth-brand-mini" aria-label="Feed">
            <InstagramGlyph size={22} />
            <InstagramWordmark height={19} />
          </div>
          <button
            type="button"
            className="fp-icon-btn"
            onClick={toggleTheme}
            aria-label="Switch theme"
          >
            <SunMoonIcon isDark={db.theme === 'dark'} size={18} />
          </button>
        </header>

        <main className="tr-auth-form-wrap" style={{ justifyContent: 'center' }}>
          <div className="tr-signup-card">
            <div className="tr-signup-head">
              <h1>Reset password</h1>
              <p>Enter your account email and we&apos;ll send a reset link.</p>
            </div>

            <form className="tr-signup-form" onSubmit={handleResetSubmit} noValidate>
              <div className={`tr-sf-group ${resetFieldError ? 'is-invalid' : ''}`}>
                <label htmlFor="reset-email-input" className="tr-sf-label">Email</label>
                <input
                  id="reset-email-input"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(resetFieldError)}
                  className="tr-sf-input"
                  placeholder="you@example.com"
                  value={resetEmail}
                  onChange={(e) => {
                    setResetEmail(e.target.value);
                    if (resetFieldError) setResetFieldError(null);
                  }}
                />
                {resetFieldError && (
                  <p className="tr-sf-err" role="alert">
                    <AlertCircleIcon size={13} />
                    <span>{resetFieldError}</span>
                  </p>
                )}
              </div>

              {errorMsg && (
                <div className="ig-auth-error tr-auth-error" role="alert">
                  {errorMsg}
                </div>
              )}

              {resetSent && (
                <div className="ig-auth-success" role="status">
                  Password reset link sent to <strong>{resetEmail}</strong>. Check your inbox.
                </div>
              )}

              <button type="submit" className="tr-signup-submit" disabled={submitting}>
                {submitting ? 'Sending link…' : 'Send reset link'}
              </button>

              <button
                type="button"
                className="tr-signup-switch"
                onClick={() => switchMode('login')}
              >
                Back to login
              </button>
            </form>
          </div>

          {renderFooterStrip()}
        </main>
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

      <main className="tr-auth-center fp-enter">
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

        {renderFooterStrip()}
      </main>
    </div>
  );
};
