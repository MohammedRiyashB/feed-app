import React, { useMemo, useState } from 'react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../../firebase';
import {
  buildAuthCallbackUrls,
  isValidHexSha256,
} from '../../services/authHandoff';
import { FeedAnimatedMark } from '../FeedBrandMotion';
import { InstagramGlyph, InstagramWordmark } from '../Icons';

const GoogleColorIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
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

export const AuthHandoffPage: React.FC = () => {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const stateHash = (params.get('state_hash') || '').trim().toLowerCase();
  const nonce = (params.get('nonce') || '').trim();
  const validParams = isValidHexSha256(stateHash) && nonce.length >= 12;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    validParams ? null : 'Invalid login handoff link. Please start Google login from the Feed app.'
  );
  const [signedEmail, setSignedEmail] = useState<string | null>(null);
  const [callbackUrls, setCallbackUrls] = useState<{
    deepLinkUrl: string;
    intentUrl: string;
  } | null>(null);

  const handleContinue = async () => {
    if (!validParams) return;
    setError(null);
    setBusy(true);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, googleProvider);
      const oauthCred = GoogleAuthProvider.credentialFromResult(result);
      const idToken = oauthCred?.idToken;
      if (!idToken) {
        throw new Error('Google did not return an ID token. Please try again.');
      }

      const urls = await buildAuthCallbackUrls({ idToken, stateHash, nonce });
      setSignedEmail(result.user.email || result.user.displayName || 'Google account');
      setCallbackUrls({ deepLinkUrl: urls.deepLinkUrl, intentUrl: urls.intentUrl });
      setBusy(false);

      // Automatically redirect straight back into the Feed Android app
      const isAndroid = /Android/i.test(navigator.userAgent);
      window.location.replace(isAndroid ? urls.intentUrl : urls.deepLinkUrl);
      window.setTimeout(() => {
        window.location.href = urls.deepLinkUrl;
      }, 650);
    } catch (err: unknown) {
      setBusy(false);
      const msg =
        err instanceof Error ? err.message : 'Google Sign-In was cancelled. Please try again.';
      setError(msg.replace(/^Firebase:\s*/i, ''));
    }
  };

  return (
    <div className="gv-page fp-enter">
      <main className="gv-stage">
        <div className="gv-card">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
            <InstagramGlyph size={32} />
            <InstagramWordmark height={26} />
          </div>

          {callbackUrls ? (
            <>
              <div className="gv-logo-wrap" style={{ width: 92, height: 92, marginBottom: 12 }}>
                <div className="gv-aura is-done" aria-hidden="true" />
                <FeedAnimatedMark size={64} isRefreshed />
              </div>
              <h1 className="gv-hook" style={{ minHeight: 'auto' }}>
                Opening Feed app…
              </h1>
              <p className="gv-sub">
                Signed in as <strong>{signedEmail}</strong>. Returning you to the Feed app
                securely.
              </p>
              <a
                href={callbackUrls.intentUrl}
                className="gv-done-btn"
                style={{ textDecoration: 'none', display: 'inline-flex', justifyContent: 'center' }}
              >
                Open Feed app
              </a>
              <a
                href={callbackUrls.deepLinkUrl}
                style={{
                  marginTop: 12,
                  color: '#38bdf8',
                  fontSize: 13,
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                Tap here if it doesn&apos;t redirect automatically
              </a>
            </>
          ) : (
            <>
              <h1 className="gv-hook" style={{ minHeight: 'auto' }}>
                Continue to Feed
              </h1>
              <p className="gv-sub">
                Sign in with your Google account in your browser. As soon as you confirm, you will
                be redirected straight back into the Feed app.
              </p>

              {error && (
                <div
                  className="ig-auth-error"
                  role="alert"
                  style={{ width: '100%', marginBottom: 14, textAlign: 'left' }}
                >
                  {error}
                </div>
              )}

              <button
                id="handoff-google-btn"
                type="button"
                className="gv-done-btn"
                disabled={busy || !validParams}
                onClick={() => void handleContinue()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                  background: '#ffffff',
                  color: '#111111',
                  opacity: busy || !validParams ? 0.65 : 1,
                }}
              >
                <GoogleColorIcon />
                <span>{busy ? 'Opening Google…' : 'Continue with Google'}</span>
              </button>

              <p style={{ margin: '14px 0 0', fontSize: 11.5, color: '#8e8e96' }}>
                Protected with SHA-256 state hash &amp; one-time nonce verification
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
