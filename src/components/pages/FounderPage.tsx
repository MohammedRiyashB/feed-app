import React from 'react';
import { useInstagram } from '../../context/InstagramContext';
import { useRouter } from '../../context/RouterContext';
import { VerifiedBadge } from '../Icons';
import { FOUNDER_DATA, FounderPortrait, StandalonePageShell } from './shared';

export const FounderPage: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => {
  const { authUser } = useInstagram();
  const { navigate } = useRouter();

  return (
    <StandalonePageShell title="Founder" standalone={standalone}>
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
            <button
              type="button"
              className="fp-btn fp-btn--primary"
              onClick={() => navigate(authUser ? '/' : '/login')}
            >
              Open Feed
            </button>
            <a href={`mailto:${FOUNDER_DATA.email}`} className="fp-btn fp-btn--ghost">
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
    </StandalonePageShell>
  );
};
