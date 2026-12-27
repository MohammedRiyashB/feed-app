import React, { useEffect, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  fetchAdminIpfsStats,
  fetchIpfsHealth,
  formatBytes,
  triggerAdminPinMonitor,
  updateAdminIpfsConfig,
} from '../services/ipfsClient';
import type { AdminIpfsStats, IpfsHealthStatus } from '../types/reel';
import { ArrowLeftIcon, ShieldAlertIcon } from './Icons';

export const MediaAdminPage: React.FC = () => {
  const { showToast } = useInstagram();
  const { goBack } = useRouter();
  const [health, setHealth] = useState<IpfsHealthStatus | null>(null);
  const [stats, setStats] = useState<AdminIpfsStats | null>(null);
  const [error, setError] = useState('');
  const [monitoring, setMonitoring] = useState(false);

  const [gatewayUrl, setGatewayUrl] = useState('');
  const [maxVideoMb, setMaxVideoMb] = useState(50);
  const [maxDurationSec, setMaxDurationSec] = useState(90);
  const [rateLimitPerHour, setRateLimitPerHour] = useState(12);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetchIpfsHealth().then((h) => {
      setHealth(h);
      if (h.gatewayUrl) setGatewayUrl(h.gatewayUrl);
      setMaxVideoMb(Math.round(h.limits.maxVideoBytes / (1024 * 1024)));
      setMaxDurationSec(h.limits.maxDurationSec);
      setRateLimitPerHour(h.limits.rateLimitPerHour);
    });
    void fetchAdminIpfsStats()
      .then((s) => {
        setStats(s);
        if (s.runtimeConfig?.gatewayUrl) setGatewayUrl(s.runtimeConfig.gatewayUrl);
        if (s.runtimeConfig?.maxVideoBytes) {
          setMaxVideoMb(Math.round(s.runtimeConfig.maxVideoBytes / (1024 * 1024)));
        }
        if (s.runtimeConfig?.maxDurationSec) setMaxDurationSec(s.runtimeConfig.maxDurationSec);
        if (s.runtimeConfig?.rateLimitPerHour) setRateLimitPerHour(s.runtimeConfig.rateLimitPerHour);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Admin stats unavailable.');
      });
  }, []);

  const runMonitor = async () => {
    setMonitoring(true);
    try {
      const r = await triggerAdminPinMonitor();
      showToast(`Checked ${r.checked} active Reel pins`);
      const next = await fetchAdminIpfsStats();
      setStats(next);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Monitor failed.');
    } finally {
      setMonitoring(false);
    }
  };

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateAdminIpfsConfig({
        gatewayUrl,
        maxVideoBytes: maxVideoMb * 1024 * 1024,
        maxDurationSec,
        rateLimitPerHour,
      });
      showToast('IPFS runtime limits saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save config.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rb-page-col tr-media-hub hy-view-enter">
      <header className="tr-hub-head">
        <button type="button" className="rb-icon-btn" aria-label="Back" onClick={() => goBack('/settings')}>
          <ArrowLeftIcon size={21} />
        </button>
        <h1 className="tr-hub-title">Media &amp; IPFS Admin</h1>
        <span style={{ width: 36 }} />
      </header>

      <div className="tr-admin-wrap">
        <div className="tr-admin-status-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <strong>Provider: {stats?.provider || health?.provider || 'Not configured'}</strong>
            <span className={`tr-admin-pill ${health?.configured ? 'is-ok' : 'is-warn'}`}>
              {health?.configured ? 'Connected' : 'Setup required'}
            </span>
          </div>
          <small style={{ color: 'var(--rb-ink-2)', lineHeight: 1.4 }}>
            {health?.quotaNote || health?.reason || 'No provider secret keys are ever sent to or stored in this dashboard.'}
          </small>
        </div>

        {error && (
          <div className="tr-ru-setup-banner">
            <ShieldAlertIcon size={18} />
            <div>
              <strong>Admin Dashboard Notice</strong>
              <p>{error}</p>
            </div>
          </div>
        )}

        <div className="tr-admin-kpi-grid">
          <div className="tr-admin-kpi"><strong>{stats?.totalReels ?? '—'}</strong><span>Total Reels</span></div>
          <div className="tr-admin-kpi"><strong>{stats ? formatBytes(stats.totalMediaBytes) : '—'}</strong><span>Media Size</span></div>
          <div className="tr-admin-kpi"><strong>{stats?.pinnedCount ?? '—'}</strong><span>Pinned</span></div>
          <div className="tr-admin-kpi"><strong>{stats?.failedPins ?? '—'}</strong><span>Failed / Alert</span></div>
          <div className="tr-admin-kpi"><strong>{stats?.pendingUploads ?? '—'}</strong><span>Pending</span></div>
          <div className="tr-admin-kpi"><strong>{stats?.failedDeletions ?? '—'}</strong><span>Failed Unpins</span></div>
        </div>

        <button
          type="button"
          className="rb-primary-btn"
          style={{ width: '100%' }}
          disabled={monitoring || !stats}
          onClick={() => void runMonitor()}
        >
          {monitoring ? 'Checking pins…' : 'Run pin status monitor'}
        </button>

        <form className="tr-admin-form" onSubmit={(e) => void saveConfig(e)}>
          <h2>Runtime Limits (Non-Secret)</h2>
          <label>
            <span>Preferred IPFS Gateway URL</span>
            <input type="url" value={gatewayUrl} onChange={(e) => setGatewayUrl(e.target.value)} placeholder="https://ipfs.filebase.io/ipfs" />
          </label>
          <label>
            <span>Max Video Size (MB)</span>
            <input type="number" min={5} max={250} value={maxVideoMb} onChange={(e) => setMaxVideoMb(Number(e.target.value))} />
          </label>
          <label>
            <span>Max Duration (seconds)</span>
            <input type="number" min={10} max={300} value={maxDurationSec} onChange={(e) => setMaxDurationSec(Number(e.target.value))} />
          </label>
          <label>
            <span>Uploads per User / Hour</span>
            <input type="number" min={1} max={100} value={rateLimitPerHour} onChange={(e) => setRateLimitPerHour(Number(e.target.value))} />
          </label>
          <button type="submit" className="rb-ghost-btn" disabled={saving || !stats}>
            {saving ? 'Saving…' : 'Save limits'}
          </button>
        </form>
      </div>
    </div>
  );
};
