import React, { useEffect, useRef, useState } from 'react';
import { useInstagram } from '../../context/InstagramContext';
import { useRouter } from '../../context/RouterContext';
import { FeedAnimatedMark } from '../FeedBrandMotion';

export const AuthCallbackPage: React.FC = () => {
  const { completeGoogleHandoff } = useInstagram();
  const { navigate } = useRouter();
  const [error, setError] = useState<string | null>(null);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;
    const rawHash = window.location.hash;
    const rawSearch = window.location.search;
    // Immediately strip tokens from visible URL history
    window.history.replaceState({}, '', '/auth-callback');

    void completeGoogleHandoff(rawHash, rawSearch).then((res) => {
      if (res.ok) {
        navigate('/', { replace: true });
      } else {
        setError(res.error || 'Could not complete Google Sign-In.');
      }
    });
  }, [completeGoogleHandoff, navigate]);

  return (
    <div className="gv-page fp-enter">
      <main className="gv-stage">
        <div className="gv-card">
          <div className="gv-logo-wrap">
            <div className={`gv-aura ${error ? '' : 'is-done'}`} aria-hidden="true" />
            <FeedAnimatedMark size={72} isRefreshing={!error} />
          </div>

          {!error ? (
            <>
              <h1 className="gv-hook" style={{ minHeight: 'auto' }}>
                Completing Google Sign-In…
              </h1>
              <p className="gv-sub">
                Verifying security hashes and loading your Feed account.
              </p>
            </>
          ) : (
            <>
              <h1 className="gv-hook" style={{ minHeight: 'auto' }}>
                Sign-in couldn&apos;t complete
              </h1>
              <p className="gv-sub">{error}</p>
              <button
                type="button"
                className="gv-done-btn"
                onClick={() => navigate('/login', { replace: true })}
              >
                Back to Login
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
