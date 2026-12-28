import React from 'react';
import { useInstagram } from '../../context/InstagramContext';
import { useRouter } from '../../context/RouterContext';
import { VerifiedBadge } from '../Icons';
import { FOUNDER_DATA, StandalonePageShell } from './shared';

export const VerifiedInfoPage: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => {
  const { authUser, currentUser, verificationExpiresAtMs } = useInstagram();
  const { navigate } = useRouter();

  const expiryText = verificationExpiresAtMs
    ? new Date(verificationExpiresAtMs).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

  return (
    <StandalonePageShell title="Verified Accounts" standalone={standalone}>
      <section className="fp-hero-card">
        <div className="fp-name-row" style={{ marginBottom: 10 }}>
          <VerifiedBadge size={24} />
          <h2 className="fp-card-heading">Blue Verification Badge</h2>
        </div>
        <p className="fp-lead">
          Verified badges appear directly next to your display name across profiles, posts,
          replies, messages, stories, and Live Spaces so members recognize authentic accounts.
        </p>

        {authUser && !currentUser.verified && (
          <div className="fp-action-row">
            <button
              type="button"
              className="fv-claim-glass fv-claim-glass--lg"
              onClick={() => navigate('/get-verified')}
            >
              <VerifiedBadge size={15} />
              <span>Get verification badge for free 1 year</span>
            </button>
          </div>
        )}

        {authUser && currentUser.verified && (
          <div className="fp-chip-row">
            <span className="fp-chip fp-chip--strong">
              Active on {currentUser.fullName}
              {expiryText ? ` · Valid until ${expiryText}` : ''}
            </span>
          </div>
        )}
      </section>

      <div className="fp-doc">
        <section className="fp-doc-section">
          <h2>Where Your Badge Appears</h2>
          <p>
            Once activated, the blue scalloped checkmark displays next to your full name — never on
            your @username handle — across your profile header, feed posts, comments, direct
            messages, activity, search results, and Live Spaces.
          </p>
        </section>
        <section className="fp-doc-section">
          <h2>1-Year Free Access</h2>
          <p>
            Eligible members can activate the blue badge free for 365 days directly from their
            profile header. Once active, the promotional pill hides automatically.
          </p>
        </section>
        <section className="fp-doc-section">
          <h2>Impersonation Reports</h2>
          <p>
            If you spot an account pretending to be you or another verified creator, email{' '}
            <a href={`mailto:${FOUNDER_DATA.email}`}>{FOUNDER_DATA.email}</a> with the handle and
            details for review.
          </p>
        </section>
      </div>
    </StandalonePageShell>
  );
};
