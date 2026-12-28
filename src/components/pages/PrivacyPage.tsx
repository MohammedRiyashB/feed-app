import React from 'react';
import { FOUNDER_DATA, StandalonePageShell } from './shared';

export const PrivacyPage: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => (
  <StandalonePageShell title="Privacy Policy" standalone={standalone}>
    <div className="fp-doc">
      <p className="fp-doc-updated">Last updated: December 2026 · Feed by BMR Inc.</p>
      <section className="fp-doc-section">
        <h2>1. Authentication &amp; Account Security</h2>
        <p>
          Accounts are protected using Firebase Authentication (Google Sign-In or email and
          password). Passwords are never stored in plain text or exposed to other users.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>2. Profile, Posts, and Birthdays</h2>
        <p>
          Public profile fields (display name, unique username, avatar, bio, and public posts) are
          visible according to your privacy settings. Your birthday is used strictly to keep
          accounts age-appropriate and is never displayed publicly on your profile.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>3. Direct Messages &amp; Encryption</h2>
        <p>
          1:1 direct messages use ECDH P-256 key agreement with AES-256-GCM encryption whenever keys
          are negotiated. Feed also includes screenshot detection alerts inside supported browsers
          and Android 14+ devices.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>4. Location, Camera &amp; Microphone Permissions</h2>
        <p>
          Location, camera, and microphone permissions are requested only when you actively use
          features such as location tags on posts/notes, camera captures, or Live Spaces audio
          rooms. Your location is never displayed on your public profile header.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>5. Local Storage &amp; Caching</h2>
        <p>
          Feed caches recent feed snapshots, theme preferences, and verification state locally in
          your browser or Android WebView (IndexedDB / localStorage) so pages load instantly.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>6. Data Export &amp; Contact</h2>
        <p>
          Signed-in members can export a JSON copy of their account data anytime from Settings →
          Account Center. For privacy requests, email{' '}
          <a href={`mailto:${FOUNDER_DATA.email}`}>{FOUNDER_DATA.email}</a>.
        </p>
      </section>
    </div>
  </StandalonePageShell>
);
