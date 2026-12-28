import React from 'react';
import { FOUNDER_DATA, StandalonePageShell } from './shared';

export const TermsPage: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => (
  <StandalonePageShell title="Terms & Conditions" standalone={standalone}>
    <div className="fp-doc">
      <p className="fp-doc-updated">Last updated: December 2026 · Feed by BMR Inc.</p>
      <section className="fp-doc-section">
        <h2>1. Acceptance of Terms</h2>
        <p>
          By creating an account or using Feed (feedmedia.web.app or the official Feed Android app),
          you agree to these Terms &amp; Conditions and our Privacy Policy.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>2. Accounts &amp; Unique Usernames</h2>
        <p>
          Each member must maintain accurate sign-in credentials and keep their password secure.
          Usernames are strictly unique and may not impersonate other people, creators, or
          organizations.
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
          impersonation, and unlawful content are not allowed and may result in content removal or
          account suspension.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>5. Verification Badges</h2>
        <p>
          Promotional 1-year free blue verification badges are granted for personal identity display
          next to your profile name and may be renewed or revoked if community rules are violated.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>6. Updates &amp; Service Availability</h2>
        <p>
          Feed delivers continuous improvements and security fixes across both web and Android via
          verified over-the-air updates. Features may evolve as the platform grows.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>7. Contact</h2>
        <p>
          Questions regarding these Terms &amp; Conditions can be sent to{' '}
          <a href={`mailto:${FOUNDER_DATA.email}`}>{FOUNDER_DATA.email}</a>.
        </p>
      </section>
    </div>
  </StandalonePageShell>
);
