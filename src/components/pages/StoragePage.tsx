import React from 'react';
import { StandalonePageShell } from './shared';

export const StoragePage: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => (
  <StandalonePageShell title="Media Storage" standalone={standalone}>
    <div className="fp-doc">
      <p className="fp-doc-updated">Feed Media &amp; Offline Architecture</p>
      <section className="fp-doc-section">
        <h2>Smart Image Optimization</h2>
        <p>
          Avatars, post photos, and stories are automatically resized and compressed before
          uploading so your feed posts save rapidly and load smoothly on mobile connections.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>Instant Local Caching</h2>
        <p>
          Feed uses Firestore persistent local caching combined with an IndexedDB snapshot cache and
          idle route prefetching so previously viewed posts, messages, and media appear immediately
          when you reopen the app.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>Android App Asset Bundling &amp; OTA</h2>
        <p>
          The Feed Android APK bundles the complete frontend inside the app so it launches with zero
          blank loading screens. Whenever a newer website bundle is published, only changed files
          are downloaded, SHA-256 verified, and swapped atomically with rollback safety.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>FEED Reels Distributed Storage — Beta</h2>
        <p>
          Reels use a separate distributed-storage network contract. The Reels uploader publishes only
          after independent nodes confirm at least two durable verified copies. Until a coordinator and
          storage nodes are connected, video publishing remains disabled; FEED does not use Firestore or
          IndexedDB as permanent public video storage.
        </p>
      </section>
      <section className="fp-doc-section">
        <h2>Media Privacy &amp; Protection</h2>
        <p>
          Right-click and long-press drag-saving on feed media are guarded inside the app interface
          to help discourage casual downloads.
        </p>
      </section>
    </div>
  </StandalonePageShell>
);
