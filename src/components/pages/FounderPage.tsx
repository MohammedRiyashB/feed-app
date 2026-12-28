import React from 'react';
import { useInstagram } from '../../context/InstagramContext';
import { useRouter } from '../../context/RouterContext';
import { LinkChainIcon, VerifiedBadge } from '../Icons';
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
            <a
              href="https://bmrinc.web.app/founder/"
              target="_blank"
              rel="noopener noreferrer"
              className="fp-btn fp-btn--primary"
            >
              Open bmrinc.web.app/founder
            </a>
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
    </StandalonePageShell>
  );
};
