import React from 'react';
import { useRouter } from '../context/RouterContext';
import { ReelsIcon } from './Icons';
import { PageHeader } from './NavigationShell';

export const ReelsBetaPage: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <div className="rb-page-col" style={{ maxWidth: 760, margin: '0 auto', padding: '0 18px 36px' }}>
      <PageHeader
        title="Reels"
        right={
          <span
            style={{
              padding: '5px 9px',
              borderRadius: 999,
              background: 'rgba(118, 86, 232, .13)',
              color: '#9278f0',
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: '.06em',
            }}
          >
            BETA
          </span>
        }
      />

      <section
        style={{
          marginTop: 24,
          minHeight: 330,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: 14,
          padding: '34px 24px',
          borderRadius: 24,
          border: '1px solid var(--rb-line)',
          background: 'var(--rb-surface)',
          boxShadow: 'var(--rb-shadow-soft)',
        }}
      >
        <div
          style={{
            width: 76,
            height: 76,
            borderRadius: 23,
            display: 'grid',
            placeItems: 'center',
            color: '#9278f0',
            background: 'rgba(118, 86, 232, .13)',
          }}
        >
          <ReelsIcon size={38} />
        </div>
        <div>
          <h2 style={{ margin: 0, fontSize: 23, fontWeight: 800, color: 'var(--rb-ink)' }}>
            Reels Beta
          </h2>
          <p style={{ margin: '10px auto 0', maxWidth: 420, color: 'var(--rb-ink-2)', fontSize: 14, lineHeight: 1.65 }}>
            A dedicated space for short videos is being connected. Reels will use their own video storage and playback pipeline; regular posts, photos, stories and messages stay separate.
          </p>
        </div>
        <button type="button" className="rb-primary-btn" onClick={() => navigate('/')}>
          Back to Feed
        </button>
      </section>
    </div>
  );
};
