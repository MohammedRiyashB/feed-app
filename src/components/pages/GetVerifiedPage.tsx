import React, { useEffect, useRef, useState } from 'react';
import { useInstagram } from '../../context/InstagramContext';
import { useRouter } from '../../context/RouterContext';
import { FeedAnimatedMark } from '../FeedBrandMotion';
import { ArrowLeftIcon, VerifiedBadge } from '../Icons';

const DURATION_MS = 30_000;

const HOOK_MESSAGES = [
  'Getting your verification badge…',
  'Checking your Feed profile authenticity…',
  'Reserving your free 1-year blue seal…',
  'Matching badge to your display name…',
  'Preparing verified status for threads & replies…',
  'Syncing blue checkmark across Stories & Spaces…',
  'Applying 365 days of verified access…',
  'Polishing your verification badge details…',
  'Almost ready — locking in your blue badge…',
];

export const GetVerifiedPage: React.FC = () => {
  const { currentUser, claimFreeVerification, verificationExpiresAtMs } = useInstagram();
  const { navigate, goBack } = useRouter();

  const alreadyVerified = currentUser.verified;
  const [progress, setProgress] = useState(alreadyVerified ? 1 : 0);
  const [done, setDone] = useState(alreadyVerified);
  const [msgIndex, setMsgIndex] = useState(0);
  const [expiresAt, setExpiresAt] = useState<number | null>(verificationExpiresAtMs);
  const claimedRef = useRef(alreadyVerified);

  useEffect(() => {
    if (claimedRef.current) return;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const linear = Math.min(1, elapsed / DURATION_MS);
      // Slight gentle easing so progress feels natural across the full 30 seconds
      const visual = Math.min(1, 0.88 * linear + 0.12 * (1 - Math.pow(1 - linear, 2)));
      setProgress(visual);

      const nextMsg = Math.min(
        HOOK_MESSAGES.length - 1,
        Math.floor(linear * HOOK_MESSAGES.length)
      );
      setMsgIndex(nextMsg);

      if (elapsed < DURATION_MS) {
        rafId = requestAnimationFrame(tick);
      } else {
        claimedRef.current = true;
        setProgress(1);
        void claimFreeVerification()
          .then((exp) => {
            setExpiresAt(exp);
            setDone(true);
          })
          .catch(() => {
            claimedRef.current = false;
            setProgress(0.98);
            setDone(false);
          });
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [claimFreeVerification]);

  const pct = Math.round(progress * 100);
  const secsLeft = Math.max(0, Math.ceil((1 - progress) * (DURATION_MS / 1000)));
  const expiryLabel = expiresAt
    ? new Date(expiresAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

  return (
    <div className="gv-page fp-enter">
      <header className="gv-topbar">
        <button
          type="button"
          className="fp-icon-btn"
          aria-label="Back"
          onClick={() => goBack(`/@${currentUser.username}`)}
        >
          <ArrowLeftIcon size={21} />
        </button>
        <span className="gv-topbar-title">Verification</span>
        <span className="fp-header-spacer" aria-hidden="true" />
      </header>

      <main className="gv-stage">
        <div className="gv-card">
          <div className="gv-logo-wrap">
            <div className={`gv-aura ${done ? 'is-done' : ''}`} aria-hidden="true" />
            <FeedAnimatedMark size={80} isRefreshing={!done} isRefreshed={done} />
          </div>

          {!done ? (
            <>
              <h1 key={msgIndex} className="gv-hook gv-hook-fade">
                {HOOK_MESSAGES[msgIndex]}
              </h1>
              <p className="gv-sub">
                Activating free 1-year blue verification for{' '}
                <strong>{currentUser.fullName}</strong>
              </p>

              <div
                className="gv-bar-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                aria-label="Verification badge activation progress"
              >
                <div
                  className="gv-bar-fill"
                  style={{ transform: `scaleX(${Math.max(0.015, progress)})` }}
                />
              </div>

              <div className="gv-meta-row">
                <span className="gv-pct">{pct}%</span>
                <span className="gv-eta">{secsLeft > 0 ? `~${secsLeft}s remaining` : 'Finishing…'}</span>
              </div>

              <div className="gv-preview-chip">
                <span className="gv-preview-name">{currentUser.fullName}</span>
                <span className="gv-preview-badge-ghost">
                  <VerifiedBadge size={15} />
                </span>
              </div>
            </>
          ) : (
            <div className="gv-done-block">
              <div className="gv-done-seal">
                <VerifiedBadge size={54} />
              </div>
              <h1 className="gv-done-title">You&apos;re Verified!</h1>
              <div className="gv-done-identity">
                <span className="gv-done-name">
                  <strong>{currentUser.fullName}</strong>
                  <VerifiedBadge size={19} />
                </span>
                <small>@{currentUser.username}</small>
              </div>
              <p className="gv-sub">
                Your blue verification badge is active free for 1 year
                {expiryLabel ? ` (until ${expiryLabel})` : ''}.
              </p>
              <button
                id="gv-back-profile-btn"
                type="button"
                className="gv-done-btn"
                onClick={() => navigate(`/@${currentUser.username}`, { replace: true })}
              >
                Back to Profile
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
