import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  formatGhostRemaining,
  isGhostPost,
  useSettings,
  type AccentTheme,
  type FeedDensity,
  type ReplyApprovalMode,
  type SettingsSectionId,
  type TextScale,
} from '../context/SettingsContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  ArrowLeftIcon,
  BellIcon,
  ChartIcon,
  CloseIcon,
  DownloadIcon,
  DraftsIcon,
  FilterSlidersIcon,
  GhostIcon,
  LinkChainIcon,
  LockShieldIcon,
  LogOutIcon,
  PlusIcon,
  SearchIcon,
  SunMoonIcon,
  TimerIcon,
  TrashIcon,
} from './Icons';

const ACCENTS: { id: AccentTheme; label: string; color: string }[] = [
  { id: 'mono', label: 'Mono', color: '#181818' },
  { id: 'blue', label: 'Blue', color: '#0095f6' },
  { id: 'emerald', label: 'Emerald', color: '#10b981' },
  { id: 'violet', label: 'Violet', color: '#7c3aed' },
  { id: 'rose', label: 'Rose', color: '#f43f5e' },
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

const SwitchRow: React.FC<{
  title: string;
  desc: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ title, desc, checked, onChange }) => (
  <div className="tr-setting-row">
    <div className="tr-setting-copy">
      <strong>{title}</strong>
      <small>{desc}</small>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title}
      className="tr-switch"
      onClick={() => onChange(!checked)}
    />
  </div>
);

export const SettingsView: React.FC = () => {
  const { db, currentUser, getUser, toggleTheme, signOutAccount, setModal } = useInstagram();
  const { parsed, navigate, goBack } = useRouter();
  const {
    settings,
    settingsSection,
    setSettingsSection,
    updateSettings,
    updateNotificationPrefs,
    addHiddenWord,
    removeHiddenWord,
    toggleMuteUser,
    toggleBlockUser,
    unhidePost,
    approveReply,
    ignoreReply,
    addProfileLink,
    removeProfileLink,
    moveProfileLink,
    deleteCustomFeed,
    togglePinCustomFeed,
    deleteDraft,
    requestLoadDraft,
    setThreadsModal,
    resetLocalSettings,
    exportUserDataJson,
    isReplyPendingApproval,
    todaySeconds,
  } = useSettings();

  const [wordDraft, setWordDraft] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [settingsQuery, setSettingsQuery] = useState('');

  const pendingReplies = useMemo(() => {
    const items: { postId: string; postCaption: string; replyId: string; authorName: string; authorUsername: string; text: string }[] = [];
    for (const p of db.posts) {
      if (p.userId !== currentUser.id) continue;
      for (const c of p.comments) {
        if (isReplyPendingApproval(c.id, c.userId, p.userId)) {
          const author = getUser(c.userId);
          items.push({
            postId: p.id,
            postCaption: p.caption.slice(0, 60),
            replyId: c.id,
            authorName: author?.fullName ?? 'Member',
            authorUsername: author?.username ?? 'member',
            text: c.text,
          });
        }
      }
    }
    return items;
  }, [db.posts, currentUser.id, getUser, isReplyPendingApproval]);

  const sections: { id: SettingsSectionId; label: string; keywords: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'appearance', label: 'Appearance', keywords: 'theme dark light mode density font size accent motion stories ghost', icon: <SunMoonIcon isDark={db.theme === 'dark'} size={17} /> },
    { id: 'feeds', label: 'Feeds & Filters', keywords: 'default feed following sort custom topic hidden words', icon: <FilterSlidersIcon size={17} />, badge: settings.customFeeds.length || undefined },
    { id: 'privacy', label: 'Privacy & Safety', keywords: 'private likes hide count spoiler reply approvals mute block hidden posts', icon: <LockShieldIcon size={17} />, badge: pendingReplies.length || undefined },
    { id: 'links', label: 'Profile Links', keywords: 'bio website url reorder links', icon: <LinkChainIcon size={16} />, badge: settings.profileLinks.length || undefined },
    { id: 'notifications', label: 'Notifications', keywords: 'pause alerts likes replies reposts follows mentions', icon: <BellIcon size={17} /> },
    { id: 'time', label: 'Time Tools', keywords: 'wellbeing screen time goal break reminder', icon: <TimerIcon size={17} /> },
    { id: 'drafts', label: 'Drafts', keywords: 'saved unpublished posts', icon: <DraftsIcon size={17} />, badge: settings.drafts.length || undefined },
    { id: 'data', label: 'Account & Data', keywords: 'export backup json insights reset logout sign out', icon: <DownloadIcon size={17} /> },
  ];

  const q = settingsQuery.trim().toLowerCase();
  const visibleSections = q
    ? sections.filter((s) => s.label.toLowerCase().includes(q) || s.keywords.includes(q))
    : sections;

  const isMobileDetail = parsed.page === 'settings' && Boolean(parsed.section);
  const openSection = (id: SettingsSectionId) => {
    setSettingsSection(id);
    navigate(`/settings/${id}`);
  };

  const goalSec = settings.dailyGoalMin > 0 ? settings.dailyGoalMin * 60 : 0;
  const pct = goalSec > 0 ? Math.min(100, Math.round((todaySeconds / goalSec) * 100)) : 0;

  return (
    <div className="tr-settings-page hy-view-enter">
      <header className="rb-page-head" style={{ marginBottom: 16 }}>
        <button
          type="button"
          className="rb-icon-btn"
          aria-label="Back"
          onClick={() => {
            if (isMobileDetail) navigate('/settings');
            else goBack(`/@${currentUser.username}`);
          }}
        >
          <ArrowLeftIcon size={20} />
        </button>
        <h1 className="rb-page-title">
          {isMobileDetail ? sections.find((s) => s.id === settingsSection)?.label ?? 'Settings' : 'Settings'}
        </h1>
        <span style={{ minWidth: 36 }} />
      </header>

      <div className="rb-settings-search" style={{ margin: '0 14px 14px' }}>
        <SearchIcon size={16} />
        <input
          type="search"
          placeholder="Search settings (e.g. privacy, dark mode, links)…"
          value={settingsQuery}
          onChange={(e) => setSettingsQuery(e.target.value)}
        />
      </div>

      <div className="tr-settings-grid">
        <nav className="tr-settings-nav" aria-label="Settings sections">
          {visibleSections.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`tr-settings-nav-btn ${settingsSection === s.id ? 'is-active' : ''}`}
              onClick={() => openSection(s.id)}
            >
              {s.icon}
              <span>{s.label}</span>
              {s.badge ? <span className="tr-settings-nav-badge">{s.badge}</span> : null}
            </button>
          ))}
        </nav>

        <section className="tr-settings-panel">
          {settingsSection === 'appearance' && (
            <>
              <div className="tr-settings-panel-head">
                <h2>Appearance & Display</h2>
                <p>Tune how Feed looks, feels, and spaces posts across desktop and mobile.</p>
              </div>

              <div className="tr-setting-group">
                <SwitchRow
                  title="Dark mode"
                  desc="Switch between crisp paper light and elevated dark polarity."
                  checked={db.theme === 'dark'}
                  onChange={() => toggleTheme()}
                />
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Feed density</strong>
                    <small>Control spacing between posts in your timeline.</small>
                  </div>
                  <div className="tr-seg-row">
                    {(['comfortable', 'compact'] as FeedDensity[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`tr-seg-btn ${settings.density === d ? 'is-active' : ''}`}
                        onClick={() => updateSettings({ density: d })}
                      >
                        {d === 'comfortable' ? 'Comfortable' : 'Compact'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Post text size</strong>
                    <small>Adjust caption readability without zooming your browser.</small>
                  </div>
                  <div className="tr-seg-row">
                    {([['sm', 'Small'], ['md', 'Default'], ['lg', 'Large']] as [TextScale, string][]).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={`tr-seg-btn ${settings.textScale === id ? 'is-active' : ''}`}
                        onClick={() => updateSettings({ textScale: id })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Accent color</strong>
                    <small>Keep monochrome purity or pick a subtle tint for primary buttons and links.</small>
                  </div>
                  <div className="tr-seg-row">
                    {ACCENTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        title={a.label}
                        aria-label={`${a.label} accent`}
                        className={`tr-swatch ${settings.accent === a.id ? 'is-active' : ''}`}
                        style={{ background: a.color }}
                        onClick={() => updateSettings({ accent: a.id })}
                      />
                    ))}
                  </div>
                </div>
                <SwitchRow
                  title="Reduce motion"
                  desc="Minimize slide, bounce, and spring animations across menus and feeds."
                  checked={settings.reduceMotion}
                  onChange={(v) => updateSettings({ reduceMotion: v })}
                />
                <SwitchRow
                  title="Show Stories on Home"
                  desc="Display the active 24h stories strip above the Home composer."
                  checked={settings.showStoriesOnHome}
                  onChange={(v) => updateSettings({ showStoriesOnHome: v })}
                />
                <SwitchRow
                  title="Show Ghost countdowns"
                  desc="Show remaining time pills on 24h disappearing Ghost posts."
                  checked={settings.showGhostCountdown}
                  onChange={(v) => updateSettings({ showGhostCountdown: v })}
                />
              </div>
            </>
          )}

          {settingsSection === 'feeds' && (
            <>
              <div className="tr-settings-panel-head">
                <h2>Feeds & Content Filters</h2>
                <p>Control your default tab, custom topic feeds, and hidden words.</p>
              </div>

              <div className="tr-setting-group">
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Default Home feed</strong>
                    <small>Choose which tab opens first when you visit Home.</small>
                  </div>
                  <select
                    className="tr-select"
                    value={settings.defaultFeed}
                    onChange={(e) => updateSettings({ defaultFeed: e.target.value })}
                  >
                    <option value="for_you">For you</option>
                    <option value="following">Following</option>
                    <option value="ghost">Ghost (24h)</option>
                    {settings.customFeeds.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Following tab order</strong>
                    <small>Sort followed accounts chronologically or by engagement.</small>
                  </div>
                  <div className="tr-seg-row">
                    <button
                      type="button"
                      className={`tr-seg-btn ${settings.followingSort === 'recent' ? 'is-active' : ''}`}
                      onClick={() => updateSettings({ followingSort: 'recent' })}
                    >
                      Recent
                    </button>
                    <button
                      type="button"
                      className={`tr-seg-btn ${settings.followingSort === 'top' ? 'is-active' : ''}`}
                      onClick={() => updateSettings({ followingSort: 'top' })}
                    >
                      Top
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 14 }}>Custom Feeds ({settings.customFeeds.length}/10)</strong>
                <button
                  type="button"
                  className="hy-pill-solid"
                  onClick={() => setThreadsModal({ type: 'customFeed' })}
                >
                  <PlusIcon size={13} /> New feed
                </button>
              </div>
              {settings.customFeeds.length === 0 ? (
                <small style={{ color: 'var(--ig-text-secondary)' }}>
                  Create topic feeds from keywords, #hashtags, or specific @accounts to pin as Home tabs.
                </small>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {settings.customFeeds.map((f) => (
                    <div key={f.id} className="tr-list-card">
                      <div className="tr-list-card-meta">
                        <strong>{f.name}</strong>
                        <small>
                          {[...f.keywords.map((k) => `#${k}`), ...f.usernames.map((u) => `@${u}`)].join(' · ') || 'No rules yet'}
                        </small>
                      </div>
                      <div className="tr-list-actions">
                        <button
                          type="button"
                          className={`tr-seg-btn ${f.pinned ? 'is-active' : ''}`}
                          onClick={() => togglePinCustomFeed(f.id)}
                        >
                          {f.pinned ? 'Pinned' : 'Pin'}
                        </button>
                        <button
                          type="button"
                          className="tr-seg-btn"
                          onClick={() => setThreadsModal({ type: 'customFeed', feedId: f.id })}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="tr-icon-btn"
                          aria-label={`Delete ${f.name}`}
                          onClick={() => deleteCustomFeed(f.id)}
                        >
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <strong style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>Hidden words & phrases</strong>
                <form
                  className="tr-inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    addHiddenWord(wordDraft);
                    setWordDraft('');
                  }}
                >
                  <input
                    type="text"
                    placeholder="Add word or phrase to filter…"
                    value={wordDraft}
                    onChange={(e) => setWordDraft(e.target.value)}
                    maxLength={40}
                  />
                  <button type="submit" className="hy-pill-solid">Add</button>
                </form>
                {settings.hiddenWords.length > 0 && (
                  <div className="tr-chip-wrap" style={{ marginTop: 10 }}>
                    {settings.hiddenWords.map((w) => (
                      <span key={w} className="tr-chip">
                        {w}
                        <button type="button" aria-label={`Remove ${w}`} onClick={() => removeHiddenWord(w)}>
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {settingsSection === 'privacy' && (
            <>
              <div className="tr-settings-panel-head">
                <h2>Privacy & Safety</h2>
                <p>Manage reply approvals, spoilers, like visibility, and muted or blocked accounts.</p>
              </div>

              <div className="tr-setting-group">
                <SwitchRow
                  title="Private likes"
                  desc="Keep a subtle privacy lock on your Likes tab inside your profile."
                  checked={settings.privateLikes}
                  onChange={(v) => updateSettings({ privateLikes: v })}
                />
                <SwitchRow
                  title="Hide like counts"
                  desc="Hide numeric like counters on posts across your feed for calmer browsing."
                  checked={settings.hideLikeCounts}
                  onChange={(v) => updateSettings({ hideLikeCounts: v })}
                />
                <SwitchRow
                  title="Auto-blur spoilers"
                  desc="Hide text wrapped in ||spoiler|| until you click or tap to reveal."
                  checked={settings.autoBlurSpoilers}
                  onChange={(v) => updateSettings({ autoBlurSpoilers: v })}
                />
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Reply approvals</strong>
                    <small>Hold incoming replies on your posts for review before showing them.</small>
                  </div>
                  <select
                    className="tr-select"
                    value={settings.replyApprovalMode}
                    onChange={(e) => updateSettings({ replyApprovalMode: e.target.value as ReplyApprovalMode })}
                  >
                    <option value="off">Off</option>
                    <option value="non_followers">Non-followers</option>
                    <option value="everyone">Everyone</option>
                  </select>
                </div>
              </div>

              <div>
                <strong style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>
                  Pending reply approvals ({pendingReplies.length})
                </strong>
                {pendingReplies.length === 0 ? (
                  <small style={{ color: 'var(--ig-text-secondary)' }}>No replies waiting for approval.</small>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {pendingReplies.map((r) => (
                      <div key={r.replyId} className="tr-list-card">
                        <div className="tr-list-card-meta">
                          <strong>@{r.authorUsername}: {r.text}</strong>
                          <small>On: {r.postCaption || 'your post'}</small>
                        </div>
                        <div className="tr-list-actions">
                          <button type="button" className="hy-pill-solid" onClick={() => approveReply(r.replyId)}>
                            Approve
                          </button>
                          <button type="button" className="tr-seg-btn" onClick={() => ignoreReply(r.replyId)}>
                            Hide
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <strong style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>
                  Muted ({settings.mutedUserIds.length}) & Blocked ({settings.blockedUserIds.length})
                </strong>
                {settings.mutedUserIds.length === 0 && settings.blockedUserIds.length === 0 ? (
                  <small style={{ color: 'var(--ig-text-secondary)' }}>
                    You can mute or block any account from a post’s ⋯ menu.
                  </small>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {settings.mutedUserIds.map((uid) => {
                      const u = getUser(uid);
                      return (
                        <div key={`m-${uid}`} className="tr-list-card">
                          <div className="tr-list-card-meta">
                            <strong>@{u?.username ?? uid.slice(0, 8)}</strong>
                            <small>Muted account</small>
                          </div>
                          <button type="button" className="tr-seg-btn" onClick={() => toggleMuteUser(uid)}>
                            Unmute
                          </button>
                        </div>
                      );
                    })}
                    {settings.blockedUserIds.map((uid) => {
                      const u = getUser(uid);
                      return (
                        <div key={`b-${uid}`} className="tr-list-card">
                          <div className="tr-list-card-meta">
                            <strong>@{u?.username ?? uid.slice(0, 8)}</strong>
                            <small>Blocked locally</small>
                          </div>
                          <button type="button" className="tr-seg-btn" onClick={() => toggleBlockUser(uid)}>
                            Unblock
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {settings.hiddenPostIds.length > 0 && (
                <div>
                  <strong style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>
                    Hidden posts ({settings.hiddenPostIds.length})
                  </strong>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {settings.hiddenPostIds.map((pid) => {
                      const p = db.posts.find((item) => item.id === pid);
                      return (
                        <div key={pid} className="tr-list-card">
                          <div className="tr-list-card-meta">
                            <strong>{p?.caption.slice(0, 56) || `Post ${pid.slice(0, 8)}`}</strong>
                            <small>{p ? (isGhostPost(p) ? `Ghost · ${formatGhostRemaining(p.timestampMs)}` : p.createdAt) : 'Removed'}</small>
                          </div>
                          <button type="button" className="tr-seg-btn" onClick={() => unhidePost(pid)}>
                            Restore
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {settingsSection === 'links' && (
            <>
              <div className="tr-settings-panel-head">
                <h2>Profile Bio Links</h2>
                <p>Add up to 4 clickable links and reorder how they appear on your profile.</p>
              </div>

              <form
                className="tr-inline-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!linkUrl.trim()) return;
                  addProfileLink(linkTitle, linkUrl);
                  setLinkTitle('');
                  setLinkUrl('');
                }}
              >
                <input
                  type="text"
                  placeholder="Label (e.g. Portfolio)"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  maxLength={40}
                />
                <input
                  type="text"
                  placeholder="https://example.com"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  maxLength={160}
                />
                <button type="submit" className="hy-pill-solid" disabled={settings.profileLinks.length >= 4}>
                  Add link
                </button>
              </form>

              {settings.profileLinks.length === 0 ? (
                <small style={{ color: 'var(--ig-text-secondary)' }}>No extra bio links added yet.</small>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {settings.profileLinks.map((lnk, idx) => (
                    <div key={lnk.id} className="tr-list-card">
                      <div className="tr-list-card-meta">
                        <strong>{lnk.title}</strong>
                        <small>{lnk.url}</small>
                      </div>
                      <div className="tr-list-actions">
                        <button
                          type="button"
                          className="tr-seg-btn"
                          disabled={idx === 0}
                          onClick={() => moveProfileLink(lnk.id, 'up')}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="tr-seg-btn"
                          disabled={idx === settings.profileLinks.length - 1}
                          onClick={() => moveProfileLink(lnk.id, 'down')}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className="tr-icon-btn"
                          aria-label={`Remove ${lnk.title}`}
                          onClick={() => removeProfileLink(lnk.id)}
                        >
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {settingsSection === 'notifications' && (
            <>
              <div className="tr-settings-panel-head">
                <h2>Notifications & Activity</h2>
                <p>Filter which activity items appear in your Activity tab.</p>
              </div>
              <div className="tr-setting-group">
                <SwitchRow
                  title="Pause all activity"
                  desc="Temporarily hide incoming updates in the Activity view."
                  checked={settings.notificationPrefs.pauseAll}
                  onChange={(v) => updateNotificationPrefs({ pauseAll: v })}
                />
                <SwitchRow
                  title="Likes"
                  desc="Show when people like your posts or stories."
                  checked={settings.notificationPrefs.likes}
                  onChange={(v) => updateNotificationPrefs({ likes: v })}
                />
                <SwitchRow
                  title="Replies & comments"
                  desc="Show when someone replies to your posts."
                  checked={settings.notificationPrefs.replies}
                  onChange={(v) => updateNotificationPrefs({ replies: v })}
                />
                <SwitchRow
                  title="Reposts"
                  desc="Show when someone reposts your posts."
                  checked={settings.notificationPrefs.reposts}
                  onChange={(v) => updateNotificationPrefs({ reposts: v })}
                />
                <SwitchRow
                  title="Follows"
                  desc="Show new follower notifications."
                  checked={settings.notificationPrefs.follows}
                  onChange={(v) => updateNotificationPrefs({ follows: v })}
                />
                <SwitchRow
                  title="Mentions"
                  desc="Show when someone tags @you in a post or reply."
                  checked={settings.notificationPrefs.mentions}
                  onChange={(v) => updateNotificationPrefs({ mentions: v })}
                />
              </div>
            </>
          )}

          {settingsSection === 'time' && (
            <>
              <div className="tr-settings-panel-head">
                <h2>Time Tools & Wellbeing</h2>
                <p>Track active time today and set gentle reminders to step away.</p>
              </div>

              <div className="tr-time-hero">
                <small style={{ color: 'var(--ig-text-secondary)', fontWeight: 600 }}>Active today on Feed</small>
                <strong>{formatDuration(todaySeconds)}</strong>
                {goalSec > 0 && (
                  <>
                    <div className="tr-progress-track">
                      <div className="tr-progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <small style={{ color: 'var(--ig-text-secondary)' }}>
                      {pct}% of your {settings.dailyGoalMin}m daily goal
                    </small>
                  </>
                )}
              </div>

              <div className="tr-setting-group">
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Daily goal</strong>
                    <small>Shows progress above based on visible tab time.</small>
                  </div>
                  <select
                    className="tr-select"
                    value={settings.dailyGoalMin}
                    onChange={(e) => updateSettings({ dailyGoalMin: Number(e.target.value) })}
                  >
                    <option value={0}>Off</option>
                    <option value={15}>15 min</option>
                    <option value={30}>30 min</option>
                    <option value={60}>60 min</option>
                    <option value={120}>2 hours</option>
                  </select>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Take a break reminder</strong>
                    <small>Shows a calm dismissible reminder after continuous browsing.</small>
                  </div>
                  <select
                    className="tr-select"
                    value={settings.breakReminderMin}
                    onChange={(e) => updateSettings({ breakReminderMin: Number(e.target.value) })}
                  >
                    <option value={0}>Off</option>
                    <option value={15}>Every 15 min</option>
                    <option value={30}>Every 30 min</option>
                    <option value={45}>Every 45 min</option>
                    <option value={60}>Every 60 min</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {settingsSection === 'drafts' && (
            <>
              <div className="tr-settings-panel-head">
                <h2>Saved Drafts ({settings.drafts.length})</h2>
                <p>Pick up any unfinished post or Ghost post right where you left off.</p>
              </div>
              {settings.drafts.length === 0 ? (
                <small style={{ color: 'var(--ig-text-secondary)' }}>
                  No drafts saved yet. Tap “Save draft” in the Home composer anytime.
                </small>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {settings.drafts.map((d) => (
                    <div key={d.id} className="tr-list-card">
                      <div className="tr-list-card-meta">
                        <strong>
                          {d.isGhost && <GhostIcon size={13} />} {d.caption || '(Poll / empty draft)'}
                        </strong>
                        <small>
                          {d.topic ? `Topic: ${d.topic} · ` : ''}
                          Updated {new Date(d.updatedAtMs).toLocaleString()}
                        </small>
                      </div>
                      <div className="tr-list-actions">
                        <button type="button" className="hy-pill-solid" onClick={() => requestLoadDraft(d)}>
                          Load
                        </button>
                        <button
                          type="button"
                          className="tr-icon-btn"
                          aria-label="Delete draft"
                          onClick={() => deleteDraft(d.id)}
                        >
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {settingsSection === 'data' && (
            <>
              <div className="tr-settings-panel-head">
                <h2>Account & Data</h2>
                <p>Review your stats, download a portable JSON backup, or manage your session.</p>
              </div>

              <div className="tr-list-card">
                <div className="tr-list-card-meta">
                  <strong>{currentUser.fullName} (@{currentUser.username})</strong>
                  <small>
                    {formatCompactNumber(currentUser.followersCount)} followers · {formatCompactNumber(currentUser.followingIds.length)} following
                  </small>
                </div>
                <button
                  type="button"
                  className="hy-pill-solid"
                  onClick={() => setModal({ type: 'editProfile' })}
                >
                  Edit profile
                </button>
              </div>

              <div className="tr-setting-group">
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Account Insights</strong>
                    <small>View engagement totals, top posts, and 7-day activity.</small>
                  </div>
                  <button
                    type="button"
                    className="tr-seg-btn"
                    onClick={() => setThreadsModal({ type: 'insights' })}
                  >
                    <ChartIcon size={14} /> Open
                  </button>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Export my data (JSON)</strong>
                    <small>Download your profile, posts, drafts, custom feeds, and settings.</small>
                  </div>
                  <button type="button" className="hy-pill-solid" onClick={exportUserDataJson}>
                    Download
                  </button>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Reset local preferences</strong>
                    <small>Restore appearance, filters, and feed preferences to defaults.</small>
                  </div>
                  <button type="button" className="tr-seg-btn" onClick={resetLocalSettings}>
                    Reset
                  </button>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Sign out</strong>
                    <small>Sign out of @{currentUser.username} on this device.</small>
                  </div>
                  <button type="button" className="tr-danger-btn" onClick={() => void signOutAccount()}>
                    <LogOutIcon size={14} /> Log out
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export const SettingsCloseButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button type="button" className="tr-icon-btn" aria-label="Close" onClick={onClick}>
    <CloseIcon size={18} />
  </button>
);
