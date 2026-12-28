import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  formatGhostRemaining,
  isGhostExpired,
  isGhostPost,
  isInSleepHours,
  useSettings,
  type AccentTheme,
  type FeedDensity,
  type MediaUploadQuality,
  type MentionsPolicy,
  type ReplyApprovalMode,
  type SensitiveContentLevel,
  type SettingsSectionId,
  type ShareLinkStyle,
  type TextScale,
} from '../context/SettingsContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  ArrowLeftIcon,
  BellIcon,
  BookmarkIcon,
  ChartIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  DraftsIcon,
  EyeOffIcon,
  FilterSlidersIcon,
  GhostIcon,
  HeartIcon,
  InfoIcon,
  LinkChainIcon,
  LockShieldIcon,
  PlusIcon,
  QrCodeIcon,
  SearchIcon,
  SettingsGearIcon,
  ShareArrowIcon,
  StarIcon,
  SunMoonIcon,
  TagPersonIcon,
  TimerIcon,
  TrashIcon,
  UserPlusIcon,
  UsersGroupIcon,
  VerifiedBadge,
} from './Icons';
import { AccountSwitcherSheet } from './AccountSwitcherSheet';

const ACCENTS: { id: AccentTheme; label: string; color: string }[] = [
  { id: 'mono', label: 'Mono', color: '#181818' },
  { id: 'blue', label: 'Blue', color: '#0095f6' },
  { id: 'emerald', label: 'Emerald', color: '#10b981' },
  { id: 'violet', label: 'Violet', color: '#7c3aed' },
  { id: 'rose', label: 'Rose', color: '#f43f5e' },
];

const HOURS = Array.from({ length: 24 }, (_, i) => i);

function formatHour(h: number): string {
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${ampm}`;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

const SwitchRow: React.FC<{
  title: string;
  desc?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ title, desc, checked, onChange }) => (
  <div className="tr-setting-row">
    <div className="tr-setting-copy">
      <strong>{title}</strong>
      {desc && <small>{desc}</small>}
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

interface MenuEntry {
  key: string;
  label: string;
  subtitle?: string;
  keywords: string;
  icon: React.ReactNode;
  badge?: number | string;
  onClick: () => void;
}

export const SettingsView: React.FC = () => {
  const {
    authUser,
    db,
    currentUser,
    getUser,
    isFollowing,
    toggleFollow,
    toggleTheme,
    signOutAccount,
    sendPasswordReset,
    showToast,
  } = useInstagram();
  const { parsed, navigate, goBack } = useRouter();
  const {
    settings,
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

  const [settingsQuery, setSettingsQuery] = useState('');
  const [wordDraft, setWordDraft] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [archiveTab, setArchiveTab] = useState<'ghost' | 'drafts' | 'hidden'>('ghost');
  const [sendingReset, setSendingReset] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const activeSection: SettingsSectionId | null =
    parsed.page === 'settings' && parsed.section ? parsed.section : null;

  const pendingReplies = useMemo(() => {
    const items: {
      postId: string;
      postCaption: string;
      replyId: string;
      authorName: string;
      authorUsername: string;
      text: string;
    }[] = [];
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

  const expiredGhostPosts = useMemo(
    () => db.posts.filter((p) => p.userId === currentUser.id && isGhostExpired(p)),
    [db.posts, currentUser.id]
  );

  const suggestedUsers = useMemo(
    () =>
      db.users
        .filter((u) => u.id !== currentUser.id && !settings.blockedUserIds.includes(u.id))
        .sort((a, b) => Number(isFollowing(a.id)) - Number(isFollowing(b.id)))
        .slice(0, 12),
    [db.users, currentUser.id, settings.blockedUserIds, isFollowing]
  );

  const openSection = (id: SettingsSectionId) => {
    setSettingsSection(id);
    navigate(`/settings/${id}`);
  };

  const normalizedSection: SettingsSectionId | null =
    activeSection === 'data'
      ? 'account'
      : activeSection === 'appearance'
      ? 'more'
      : activeSection === 'drafts'
      ? 'archive'
      : activeSection;

  const menuEntries: MenuEntry[] = [
    {
      key: 'time',
      label: 'Supervision & Time',
      subtitle: settings.sleepModeEnabled
        ? `Sleep ${formatHour(settings.sleepStartHour)} – ${formatHour(settings.sleepEndHour)}`
        : undefined,
      keywords: 'supervision time tools wellbeing daily goal break reminder sleep quiet hours',
      icon: <UsersGroupIcon size={21} />,
      onClick: () => openSection('time'),
    },
    {
      key: 'invite',
      label: 'Follow and invite friends',
      keywords: 'follow invite friends share qr link contacts discover',
      icon: <UserPlusIcon size={21} />,
      onClick: () => openSection('invite'),
    },
    {
      key: 'notifications',
      label: 'Notifications',
      subtitle: settings.notificationPrefs.pauseAll ? 'Paused' : undefined,
      keywords: 'notifications alerts pause likes replies reposts follows mentions messages quiet',
      icon: <BellIcon size={21} />,
      onClick: () => openSection('notifications'),
    },
    {
      key: 'saved',
      label: 'Saved',
      keywords: 'saved bookmarks collections',
      icon: <BookmarkIcon size={21} />,
      onClick: () => navigate('/saved'),
    },
    {
      key: 'liked',
      label: 'Liked',
      keywords: 'liked likes hearts',
      icon: <HeartIcon size={21} color="currentColor" />,
      onClick: () => navigate('/likes'),
    },
    {
      key: 'archive',
      label: 'Archive',
      keywords: 'archive ghost expired drafts hidden posts',
      icon: <DraftsIcon size={21} />,
      badge:
        expiredGhostPosts.length + settings.drafts.length + settings.hiddenPostIds.length ||
        undefined,
      onClick: () => openSection('archive'),
    },
    {
      key: 'privacy',
      label: 'Privacy',
      subtitle: settings.privateProfile ? 'Private' : 'Public',
      keywords:
        'privacy private profile activity status online read receipts likes hide counts reply approvals mentions hidden words muted blocked close friends',
      icon: <LockShieldIcon size={21} />,
      badge: pendingReplies.length || undefined,
      onClick: () => openSection('privacy'),
    },
    {
      key: 'feeds',
      label: 'Content preferences',
      keywords:
        'content preferences feeds for you following sort custom ghost spoilers sensitive stories',
      icon: <FilterSlidersIcon size={21} />,
      badge: settings.customFeeds.length || undefined,
      onClick: () => openSection('feeds'),
    },
    {
      key: 'status',
      label: 'Account status',
      keywords: 'account status restrictions standing security verified username health',
      icon: <TagPersonIcon size={21} />,
      onClick: () => openSection('status'),
    },
    {
      key: 'sharing',
      label: 'Sharing across profiles',
      keywords: 'sharing cross post fediverse reposts quote link style songs',
      icon: <ShareArrowIcon size={20} />,
      onClick: () => openSection('sharing'),
    },
    {
      key: 'more',
      label: 'More settings',
      keywords:
        'more appearance dark light mode theme accent density text size reduce motion data saver upload quality links',
      icon: <SettingsGearIcon size={21} />,
      onClick: () => openSection('more'),
    },
    {
      key: 'help',
      label: 'Help',
      keywords: 'help faq shortcuts diagnostics support report',
      icon: <InfoIcon size={21} />,
      onClick: () => navigate('/help'),
    },
    {
      key: 'switch-accounts',
      label: 'Switch accounts',
      subtitle: `@${currentUser.username}`,
      keywords: 'switch account accounts multi add login logout',
      icon: <UsersGroupIcon size={21} />,
      onClick: () => setSwitcherOpen(true),
    },
    {
      key: 'about',
      label: 'About Feed',
      subtitle: 'v2.0.2',
      keywords: 'about version e2ee encryption assistant guide privacy terms storage verified',
      icon: <VerifiedBadge size={20} />,
      onClick: () => navigate('/about'),
    },
    {
      key: 'founder',
      label: 'Founder',
      subtitle: 'Mohammed Riyash B',
      keywords: 'founder creator mohammed riyash b bmr inc teslafieldai earthweatherchannel umetvchat',
      icon: <TagPersonIcon size={21} />,
      onClick: () => navigate('/founder'),
    },
  ];

  const sectionTitles: Record<SettingsSectionId, string> = {
    account: 'Account Center',
    time: 'Supervision & Time',
    invite: 'Follow and invite friends',
    notifications: 'Notifications',
    archive: 'Archive',
    privacy: 'Privacy',
    feeds: 'Content preferences',
    status: 'Account status',
    sharing: 'Sharing across profiles',
    more: 'More settings',
    links: 'Profile links',
    help: 'Help',
    about: 'About Feed',
    appearance: 'More settings',
    drafts: 'Archive',
    data: 'Account Center',
  };

  const q = settingsQuery.trim().toLowerCase();
  const filteredMenu = q
    ? menuEntries.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle ?? '').toLowerCase().includes(q) ||
          item.keywords.includes(q)
      )
    : menuEntries;

  const goalSec = settings.dailyGoalMin > 0 ? settings.dailyGoalMin * 60 : 0;
  const pct = goalSec > 0 ? Math.min(100, Math.round((todaySeconds / goalSec) * 100)) : 0;
  const inSleep = isInSleepHours(settings);
  const myPostsCount = db.posts.filter((p) => p.userId === currentUser.id).length;
  const profileComplete = Boolean(currentUser.bio.trim() && !currentUser.avatar.startsWith('data:image/svg+xml'));
  const inviteUrl = `${window.location.origin}/@${currentUser.username}`;

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast(label);
  };

  return (
    <div className="tr-settings-simple hy-view-enter">
      <header className="tr-settings-head">
        <button
          type="button"
          className="rb-icon-btn"
          aria-label="Back"
          onClick={() => {
            if (normalizedSection) navigate('/settings');
            else goBack(`/@${currentUser.username}`);
          }}
        >
          <ArrowLeftIcon size={21} />
        </button>
        <h1>{normalizedSection ? sectionTitles[normalizedSection] : 'Settings'}</h1>
        <span style={{ width: 36 }} />
      </header>

      {!normalizedSection ? (
        <div className="tr-settings-list-wrap">
          {/* Top Account Center Card matching Threads reference */}
          <button
            type="button"
            className="tr-acct-center-row"
            onClick={() => openSection('account')}
          >
            <div className="tr-acct-center-top">
              <TagPersonIcon size={22} />
              <div className="tr-acct-center-copy">
                <strong>Account Center</strong>
                <small>
                  Password, security, personal details, data export &amp; insights
                </small>
              </div>
              <span className="tr-acct-brand">Feed</span>
            </div>
          </button>

          <div className="tr-settings-search-row">
            <SearchIcon size={15} />
            <input
              type="search"
              placeholder="Search settings…"
              value={settingsQuery}
              onChange={(e) => setSettingsQuery(e.target.value)}
            />
            {settingsQuery && (
              <button
                type="button"
                className="tr-settings-clear"
                aria-label="Clear search"
                onClick={() => setSettingsQuery('')}
              >
                <CloseIcon size={13} />
              </button>
            )}
          </div>

          <div className="tr-settings-rows">
            {filteredMenu.length === 0 ? (
              <p className="tr-settings-empty">No settings match &ldquo;{settingsQuery}&rdquo;.</p>
            ) : (
              filteredMenu.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="tr-srow"
                  onClick={item.onClick}
                >
                  <span className="tr-srow-icon">{item.icon}</span>
                  <span className="tr-srow-label">{item.label}</span>
                  {item.badge ? <span className="tr-srow-badge">{item.badge}</span> : null}
                  {item.subtitle && <span className="tr-srow-sub">{item.subtitle}</span>}
                </button>
              ))
            )}
          </div>

          <div className="tr-settings-footer-actions">
            <button
              type="button"
              className="tr-sfoot-switch"
              onClick={() => void signOutAccount()}
            >
              Switch accounts
            </button>
            <button
              type="button"
              className="tr-sfoot-logout"
              onClick={() => void signOutAccount()}
            >
              Log out
            </button>
          </div>

          <div className="tr-settings-legal-strip" aria-label="Feed information links">
            <button type="button" onClick={() => navigate('/about')}>About</button>
            <button type="button" onClick={() => navigate('/founder')}>Founder</button>
            <button type="button" onClick={() => navigate('/help')}>Help</button>
            <button type="button" onClick={() => navigate('/privacy')}>Privacy</button>
            <button type="button" onClick={() => navigate('/terms')}>Terms</button>
            <button type="button" onClick={() => navigate('/storage')}>Storage</button>
            <button type="button" onClick={() => navigate('/verified')}>Verified</button>
          </div>
        </div>
      ) : (
        <div className="tr-settings-detail">
          {/* ==================== ACCOUNT CENTER ==================== */}
          {normalizedSection === 'account' && (
            <>
              <button
                type="button"
                className="tr-list-card"
                style={{ width: '100%', cursor: 'pointer', textAlign: 'left' }}
                onClick={() => navigate(`/@${currentUser.username}/edit`)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.username}
                    style={{ width: 46, height: 46, borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div className="tr-list-card-meta">
                    <strong>{currentUser.fullName}</strong>
                    <small>
                      @{currentUser.username}
                      {authUser?.email ? ` · ${authUser.email}` : ''}
                    </small>
                  </div>
                </div>
                <ChevronIcon dir="right" size={16} />
              </button>

              <div className="tr-setting-group">
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Password &amp; security</strong>
                    <small>Send a password reset link to your account email.</small>
                  </div>
                  <button
                    type="button"
                    className="tr-seg-btn"
                    disabled={sendingReset || !authUser?.email}
                    onClick={async () => {
                      if (!authUser?.email) return;
                      setSendingReset(true);
                      const res = await sendPasswordReset(authUser.email);
                      setSendingReset(false);
                      showToast(
                        res.ok
                          ? `Reset link sent to ${authUser.email}`
                          : res.error || 'Could not send reset email.'
                      );
                    }}
                  >
                    {sendingReset ? 'Sending…' : 'Reset'}
                  </button>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Profile links ({settings.profileLinks.length}/4)</strong>
                    <small>Add and reorder clickable links on your profile.</small>
                  </div>
                  <button type="button" className="tr-seg-btn" onClick={() => openSection('links')}>
                    Manage
                  </button>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Account Insights</strong>
                    <small>{myPostsCount} posts · {formatCompactNumber(currentUser.followersCount)} followers</small>
                  </div>
                  <button type="button" className="tr-seg-btn" onClick={() => navigate('/insights')}>
                    <ChartIcon size={14} /> Open
                  </button>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Download your data (JSON)</strong>
                    <small>Export profile, posts, drafts, feeds, and preferences.</small>
                  </div>
                  <button type="button" className="hy-pill-solid" onClick={exportUserDataJson}>
                    <DownloadIcon size={14} /> Export
                  </button>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Reset local preferences</strong>
                    <small>Restore display, filters, and notification toggles to defaults.</small>
                  </div>
                  <button type="button" className="tr-seg-btn" onClick={resetLocalSettings}>
                    Reset
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ==================== SUPERVISION & TIME ==================== */}
          {normalizedSection === 'time' && (
            <>
              <div className="tr-time-hero">
                <small style={{ color: 'var(--rb-ink-2)', fontWeight: 600 }}>Active today on Feed</small>
                <strong>{formatDuration(todaySeconds)}</strong>
                {goalSec > 0 && (
                  <>
                    <div className="tr-progress-track">
                      <div className="tr-progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <small style={{ color: 'var(--rb-ink-2)' }}>
                      {pct}% of your {settings.dailyGoalMin}m daily goal
                    </small>
                  </>
                )}
              </div>

              <div className="tr-setting-group">
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Daily time limit</strong>
                    <small>Tracks visible time on this device.</small>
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
                <SwitchRow
                  title="Sleep mode"
                  desc={
                    settings.sleepModeEnabled
                      ? inSleep
                        ? 'Active right now — notifications quieted.'
                        : `Scheduled ${formatHour(settings.sleepStartHour)} – ${formatHour(settings.sleepEndHour)}.`
                      : 'Mute non-urgent activity alerts during sleeping hours.'
                  }
                  checked={settings.sleepModeEnabled}
                  onChange={(v) => updateSettings({ sleepModeEnabled: v })}
                />
                {settings.sleepModeEnabled && (
                  <>
                    <div className="tr-setting-row">
                      <div className="tr-setting-copy"><strong>Start time</strong></div>
                      <select
                        className="tr-select"
                        value={settings.sleepStartHour}
                        onChange={(e) => updateSettings({ sleepStartHour: Number(e.target.value) })}
                      >
                        {HOURS.map((h) => (
                          <option key={h} value={h}>{formatHour(h)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="tr-setting-row">
                      <div className="tr-setting-copy"><strong>End time</strong></div>
                      <select
                        className="tr-select"
                        value={settings.sleepEndHour}
                        onChange={(e) => updateSettings({ sleepEndHour: Number(e.target.value) })}
                      >
                        {HOURS.map((h) => (
                          <option key={h} value={h}>{formatHour(h)}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {/* ==================== FOLLOW & INVITE FRIENDS ==================== */}
          {normalizedSection === 'invite' && (
            <>
              <div className="tr-setting-group">
                <button
                  type="button"
                  className="tr-srow"
                  onClick={() => copyText(inviteUrl, 'Invite link copied')}
                >
                  <span className="tr-srow-icon"><CopyIcon size={18} /></span>
                  <span className="tr-srow-label">Copy profile invite link</span>
                </button>
                <button
                  type="button"
                  className="tr-srow"
                  onClick={() => navigate(`/@${currentUser.username}/qr`)}
                >
                  <span className="tr-srow-icon"><QrCodeIcon size={18} /></span>
                  <span className="tr-srow-label">Share my QR code</span>
                </button>
                <button
                  type="button"
                  className="tr-srow"
                  onClick={() => {
                    if (navigator.share) {
                      void navigator.share({
                        title: `Follow @${currentUser.username} on Feed`,
                        url: inviteUrl,
                      }).catch(() => {});
                    } else {
                      copyText(inviteUrl, 'Profile link copied');
                    }
                  }}
                >
                  <span className="tr-srow-icon"><ShareArrowIcon size={18} /></span>
                  <span className="tr-srow-label">Invite via system share</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 13.5, color: 'var(--rb-ink-2)', paddingLeft: 4 }}>
                  Suggested accounts
                </strong>
                {suggestedUsers.map((u) => {
                  const following = isFollowing(u.id);
                  return (
                    <div key={u.id} className="tr-list-card">
                      <div
                        style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, cursor: 'pointer' }}
                        onClick={() => navigate(`/@${u.username}`)}
                      >
                        <img
                          src={u.avatar}
                          alt={u.username}
                          style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover' }}
                        />
                        <div className="tr-list-card-meta">
                          <strong>{u.fullName}</strong>
                          <small>@{u.username}</small>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={following ? 'tr-seg-btn' : 'hy-pill-solid'}
                        onClick={() => toggleFollow(u.id)}
                      >
                        {following ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== NOTIFICATIONS ==================== */}
          {normalizedSection === 'notifications' && (
            <div className="tr-setting-group">
              <SwitchRow
                title="Pause all"
                desc="Temporarily silence incoming activity updates."
                checked={settings.notificationPrefs.pauseAll}
                onChange={(v) => updateNotificationPrefs({ pauseAll: v })}
              />
              <SwitchRow
                title="Likes"
                checked={settings.notificationPrefs.likes}
                onChange={(v) => updateNotificationPrefs({ likes: v })}
              />
              <SwitchRow
                title="Replies & comments"
                checked={settings.notificationPrefs.replies}
                onChange={(v) => updateNotificationPrefs({ replies: v })}
              />
              <SwitchRow
                title="Reposts & quotes"
                checked={settings.notificationPrefs.reposts}
                onChange={(v) => updateNotificationPrefs({ reposts: v })}
              />
              <SwitchRow
                title="Follows"
                checked={settings.notificationPrefs.follows}
                onChange={(v) => updateNotificationPrefs({ follows: v })}
              />
              <SwitchRow
                title="Mentions"
                checked={settings.notificationPrefs.mentions}
                onChange={(v) => updateNotificationPrefs({ mentions: v })}
              />
              <SwitchRow
                title="Direct messages"
                desc="Show alerts for incoming chats and requests."
                checked={settings.notificationPrefs.messages}
                onChange={(v) => updateNotificationPrefs({ messages: v })}
              />
              <SwitchRow
                title="Quiet during Sleep mode"
                desc="Hide unread notification badges during scheduled sleep hours."
                checked={settings.notificationPrefs.quietInSleepMode}
                onChange={(v) => updateNotificationPrefs({ quietInSleepMode: v })}
              />
            </div>
          )}

          {/* ==================== ARCHIVE (GHOST / DRAFTS / HIDDEN) ==================== */}
          {normalizedSection === 'archive' && (
            <>
              <div className="tr-seg-row" style={{ width: '100%' }}>
                <button
                  type="button"
                  className={`tr-seg-btn ${archiveTab === 'ghost' ? 'is-active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setArchiveTab('ghost')}
                >
                  Ghost ({expiredGhostPosts.length})
                </button>
                <button
                  type="button"
                  className={`tr-seg-btn ${archiveTab === 'drafts' ? 'is-active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setArchiveTab('drafts')}
                >
                  Drafts ({settings.drafts.length})
                </button>
                <button
                  type="button"
                  className={`tr-seg-btn ${archiveTab === 'hidden' ? 'is-active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setArchiveTab('hidden')}
                >
                  Hidden ({settings.hiddenPostIds.length})
                </button>
              </div>

              {archiveTab === 'ghost' && (
                expiredGhostPosts.length === 0 ? (
                  <p className="tr-settings-empty">No expired 24h Ghost posts yet.</p>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {expiredGhostPosts.map((p) => (
                      <div key={p.id} className="tr-list-card">
                        <div className="tr-list-card-meta">
                          <strong><GhostIcon size={12} /> {p.caption || 'Ghost media post'}</strong>
                          <small>{p.createdAt} · {p.likedByIds.length} likes · {p.comments.length} replies</small>
                        </div>
                        <button type="button" className="tr-seg-btn" onClick={() => navigate(`/post/${p.id}`)}>
                          View
                        </button>
                      </div>
                    ))}
                  </div>
                )
              )}

              {archiveTab === 'drafts' && (
                settings.drafts.length === 0 ? (
                  <p className="tr-settings-empty">No drafts saved yet. Tap &ldquo;Save draft&rdquo; while creating a post.</p>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {settings.drafts.map((d) => (
                      <div key={d.id} className="tr-list-card">
                        <div className="tr-list-card-meta">
                          <strong>
                            {d.isGhost && <GhostIcon size={12} />} {d.caption || '(Poll / empty draft)'}
                          </strong>
                          <small>Updated {new Date(d.updatedAtMs).toLocaleString()}</small>
                        </div>
                        <div className="tr-list-actions">
                          <button type="button" className="hy-pill-solid" onClick={() => requestLoadDraft(d)}>
                            Resume
                          </button>
                          <button type="button" className="tr-icon-btn" aria-label="Delete draft" onClick={() => deleteDraft(d.id)}>
                            <TrashIcon size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}

              {archiveTab === 'hidden' && (
                settings.hiddenPostIds.length === 0 ? (
                  <p className="tr-settings-empty">No hidden posts.</p>
                ) : (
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
                )
              )}
            </>
          )}

          {/* ==================== PRIVACY ==================== */}
          {normalizedSection === 'privacy' && (
            <>
              <div className="tr-setting-group">
                <SwitchRow
                  title="Private profile"
                  desc="Only approved followers can see your threads and posts."
                  checked={settings.privateProfile}
                  onChange={(v) => updateSettings({ privateProfile: v })}
                />
                <SwitchRow
                  title="Activity status"
                  desc="Show green dot when you are online in Messages."
                  checked={settings.showActivityStatus}
                  onChange={(v) => updateSettings({ showActivityStatus: v })}
                />
                <SwitchRow
                  title="Read receipts"
                  desc="Let people know when you've seen their messages."
                  checked={settings.readReceipts}
                  onChange={(v) => updateSettings({ readReceipts: v })}
                />
                <SwitchRow
                  title="Private likes"
                  desc="Keep your Liked list visible only to you."
                  checked={settings.privateLikes}
                  onChange={(v) => updateSettings({ privateLikes: v })}
                />
                <SwitchRow
                  title="Hide like & share counts"
                  desc="Browse posts without numeric counters."
                  checked={settings.hideLikeCounts}
                  onChange={(v) => updateSettings({ hideLikeCounts: v })}
                />
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Mentions</strong>
                    <small>Choose who can @mention you.</small>
                  </div>
                  <select
                    className="tr-select"
                    value={settings.mentionsPolicy}
                    onChange={(e) => updateSettings({ mentionsPolicy: e.target.value as MentionsPolicy })}
                  >
                    <option value="everyone">Everyone</option>
                    <option value="following">Following</option>
                    <option value="none">No one</option>
                  </select>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Reply approvals</strong>
                    <small>Review replies before highlighting them on your posts.</small>
                  </div>
                  <select
                    className="tr-select"
                    value={settings.replyApprovalMode}
                    onChange={(e) => updateSettings({ replyApprovalMode: e.target.value as ReplyApprovalMode })}
                  >
                    <option value="off">Off</option>
                    <option value="non_followers">Not following</option>
                    <option value="everyone">Everyone</option>
                  </select>
                </div>
                <button
                  type="button"
                  className="tr-srow"
                  style={{ borderTop: '1px solid var(--rb-line)' }}
                  onClick={() => navigate('/close-friends')}
                >
                  <span className="tr-srow-icon"><StarIcon size={18} /></span>
                  <span className="tr-srow-label">Close Friends</span>
                  <ChevronIcon dir="right" size={16} />
                </button>
              </div>

              {pendingReplies.length > 0 && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>Pending replies ({pendingReplies.length})</strong>
                  {pendingReplies.map((item) => (
                    <div key={item.replyId} className="tr-list-card">
                      <div className="tr-list-card-meta">
                        <strong>@{item.authorUsername}: {item.text}</strong>
                        <small>On &ldquo;{item.postCaption || 'your post'}&rdquo;</small>
                      </div>
                      <div className="tr-list-actions">
                        <button type="button" className="hy-pill-solid" onClick={() => approveReply(item.replyId)}>
                          Approve
                        </button>
                        <button type="button" className="tr-seg-btn" onClick={() => ignoreReply(item.replyId)}>
                          Hide
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="tr-setting-group" style={{ padding: 14 }}>
                <strong style={{ fontSize: 14, display: 'block', marginBottom: 4 }}>Hidden words</strong>
                <small style={{ color: 'var(--rb-ink-2)', display: 'block', marginBottom: 10 }}>
                  Hide posts and replies containing these words or phrases.
                </small>
                <form
                  className="tr-inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!wordDraft.trim()) return;
                    addHiddenWord(wordDraft);
                    setWordDraft('');
                  }}
                >
                  <input
                    type="text"
                    placeholder="Add word or phrase…"
                    value={wordDraft}
                    onChange={(e) => setWordDraft(e.target.value)}
                    maxLength={40}
                  />
                  <button type="submit" className="hy-pill-solid">Add</button>
                </form>
                {settings.hiddenWords.length > 0 && (
                  <div className="tr-chip-row" style={{ marginTop: 10 }}>
                    {settings.hiddenWords.map((w) => (
                      <span key={w} className="tr-chip">
                        {w}
                        <button type="button" aria-label={`Remove ${w}`} onClick={() => removeHiddenWord(w)}>
                          <CloseIcon size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {(settings.mutedUserIds.length > 0 || settings.blockedUserIds.length > 0) && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>Muted &amp; blocked</strong>
                  {settings.mutedUserIds.map((uid) => {
                    const u = getUser(uid);
                    return (
                      <div key={`m-${uid}`} className="tr-list-card">
                        <div className="tr-list-card-meta">
                          <strong>@{u?.username ?? uid.slice(0, 8)}</strong>
                          <small>Muted</small>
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
                          <small>Blocked</small>
                        </div>
                        <button type="button" className="tr-seg-btn" onClick={() => toggleBlockUser(uid)}>
                          Unblock
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ==================== CONTENT PREFERENCES ==================== */}
          {normalizedSection === 'feeds' && (
            <>
              <div className="tr-setting-group">
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Default Home feed</strong>
                    <small>Choose which feed opens on Home.</small>
                  </div>
                  <select
                    className="tr-select"
                    value={settings.defaultFeed}
                    onChange={(e) => updateSettings({ defaultFeed: e.target.value })}
                  >
                    <option value="for_you">For you</option>
                    <option value="following">Following</option>
                    <option value="ghost">Ghost 24h</option>
                    {settings.customFeeds.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Following sort order</strong>
                    <small>Chronological recent or top engagement.</small>
                  </div>
                  <select
                    className="tr-select"
                    value={settings.followingSort}
                    onChange={(e) => updateSettings({ followingSort: e.target.value as 'recent' | 'top' })}
                  >
                    <option value="recent">Recent</option>
                    <option value="top">Top</option>
                  </select>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Sensitive content</strong>
                    <small>Adjust filtering threshold for sensitive topics.</small>
                  </div>
                  <select
                    className="tr-select"
                    value={settings.sensitiveContent}
                    onChange={(e) => updateSettings({ sensitiveContent: e.target.value as SensitiveContentLevel })}
                  >
                    <option value="less">Less</option>
                    <option value="standard">Standard</option>
                    <option value="more">More</option>
                  </select>
                </div>
                <SwitchRow
                  title="Show stories on Home"
                  checked={settings.showStoriesOnHome}
                  onChange={(v) => updateSettings({ showStoriesOnHome: v })}
                />
                <SwitchRow
                  title="Auto-blur ||spoilers||"
                  desc="Hide spoiler text until tapped."
                  checked={settings.autoBlurSpoilers}
                  onChange={(v) => updateSettings({ autoBlurSpoilers: v })}
                />
                <SwitchRow
                  title="Show Ghost 24h countdown"
                  checked={settings.showGhostCountdown}
                  onChange={(v) => updateSettings({ showGhostCountdown: v })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13.5 }}>Custom feeds ({settings.customFeeds.length})</strong>
                <button
                  type="button"
                  className="hy-pill-solid"
                  onClick={() => setThreadsModal({ type: 'customFeed' })}
                >
                  <PlusIcon size={14} /> New feed
                </button>
              </div>
              {settings.customFeeds.length > 0 && (
                <div style={{ display: 'grid', gap: 8 }}>
                  {settings.customFeeds.map((f) => (
                    <div key={f.id} className="tr-list-card">
                      <div className="tr-list-card-meta">
                        <strong>{f.name}</strong>
                        <small>{[...f.keywords, ...f.usernames.map((u) => `@${u}`)].join(', ') || 'No filters'}</small>
                      </div>
                      <div className="tr-list-actions">
                        <button type="button" className="tr-seg-btn" onClick={() => togglePinCustomFeed(f.id)}>
                          {f.pinned ? 'Pinned' : 'Pin'}
                        </button>
                        <button type="button" className="tr-seg-btn" onClick={() => navigate(`/feed/${f.id}`)}>
                          Open
                        </button>
                        <button type="button" className="tr-icon-btn" aria-label={`Delete ${f.name}`} onClick={() => deleteCustomFeed(f.id)}>
                          <TrashIcon size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ==================== ACCOUNT STATUS ==================== */}
          {normalizedSection === 'status' && (
            <>
              <div className="tr-status-hero">
                <div className="tr-status-ring">
                  <CheckIcon size={24} />
                </div>
                <strong>No restrictions</strong>
                <small>Your account is in good standing and eligible for recommendations.</small>
              </div>
              <div className="tr-setting-group">
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Unique username</strong>
                    <small>@{currentUser.username} is reserved to your profile.</small>
                  </div>
                  <CheckIcon size={17} />
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Profile completeness</strong>
                    <small>{profileComplete ? 'Photo and bio added.' : 'Add a photo and bio to stand out.'}</small>
                  </div>
                  {profileComplete ? (
                    <CheckIcon size={17} />
                  ) : (
                    <button type="button" className="tr-seg-btn" onClick={() => navigate(`/@${currentUser.username}/edit`)}>
                      Complete
                    </button>
                  )}
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>End-to-end encryption</strong>
                    <small>ECDH P-256 + AES-256-GCM active for calls and 1:1 chats.</small>
                  </div>
                  <CheckIcon size={17} />
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Visibility</strong>
                    <small>{settings.privateProfile ? 'Private account' : 'Public account'}</small>
                  </div>
                  <button type="button" className="tr-seg-btn" onClick={() => openSection('privacy')}>
                    Change
                  </button>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Safety filters</strong>
                    <small>
                      {settings.mutedUserIds.length} muted · {settings.blockedUserIds.length} blocked · {settings.hiddenWords.length} hidden words
                    </small>
                  </div>
                  <EyeOffIcon size={17} />
                </div>
              </div>
            </>
          )}

          {/* ==================== SHARING ACROSS PROFILES ==================== */}
          {normalizedSection === 'sharing' && (
            <div className="tr-setting-group">
              <div className="tr-setting-row">
                <div className="tr-setting-copy">
                  <strong>Copied link format</strong>
                  <small>Choose how links are copied when sharing posts.</small>
                </div>
                <select
                  className="tr-select"
                  value={settings.shareLinkStyle}
                  onChange={(e) => updateSettings({ shareLinkStyle: e.target.value as ShareLinkStyle })}
                >
                  <option value="short">Clean path</option>
                  <option value="full">Full URL</option>
                </select>
              </div>
              <SwitchRow
                title="Allow reposts & quotes"
                desc="Let others share your threads with commentary."
                checked={settings.allowRepostsQuotes}
                onChange={(v) => updateSettings({ allowRepostsQuotes: v })}
              />
              <SwitchRow
                title="Include song credit on share"
                desc="Keep attached music tag when sharing posts."
                checked={settings.includeSongCreditsOnShare}
                onChange={(v) => updateSettings({ includeSongCreditsOnShare: v })}
              />
              <SwitchRow
                title="Cross-posting readiness (Fediverse preview)"
                desc="Local preference flag for future ActivityPub federation support."
                checked={settings.fediverseEnabled}
                onChange={(v) => updateSettings({ fediverseEnabled: v })}
              />
            </div>
          )}

          {/* ==================== MORE SETTINGS (DISPLAY / DATA / ACCESSIBILITY) ==================== */}
          {normalizedSection === 'more' && (
            <div className="tr-setting-group">
              <SwitchRow
                title="Dark mode"
                checked={db.theme === 'dark'}
                onChange={() => toggleTheme()}
              />
              <div className="tr-setting-row">
                <div className="tr-setting-copy">
                  <strong>Feed density</strong>
                </div>
                <div className="tr-seg-row">
                  {(['comfortable', 'compact'] as FeedDensity[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`tr-seg-btn ${settings.density === d ? 'is-active' : ''}`}
                      onClick={() => updateSettings({ density: d })}
                    >
                      {d === 'comfortable' ? 'Default' : 'Compact'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="tr-setting-row">
                <div className="tr-setting-copy">
                  <strong>Text size</strong>
                </div>
                <div className="tr-seg-row">
                  {([['sm', 'S'], ['md', 'M'], ['lg', 'L']] as [TextScale, string][]).map(([id, label]) => (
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
                </div>
                <div className="tr-accent-row">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className={`tr-accent-dot ${settings.accent === a.id ? 'is-active' : ''}`}
                      style={{ background: a.color }}
                      aria-label={a.label}
                      title={a.label}
                      onClick={() => updateSettings({ accent: a.id })}
                    />
                  ))}
                </div>
              </div>
              <SwitchRow
                title="Reduce motion"
                desc="Minimize transitions and scroll animations."
                checked={settings.reduceMotion}
                onChange={(v) => updateSettings({ reduceMotion: v })}
              />
              <SwitchRow
                title="Data saver"
                desc="Lower background prefetch on mobile networks."
                checked={settings.dataSaver}
                onChange={(v) => updateSettings({ dataSaver: v })}
              />
              <div className="tr-setting-row">
                <div className="tr-setting-copy">
                  <strong>Media upload quality</strong>
                </div>
                <select
                  className="tr-select"
                  value={settings.mediaUploadQuality}
                  onChange={(e) => updateSettings({ mediaUploadQuality: e.target.value as MediaUploadQuality })}
                >
                  <option value="high">High (HD)</option>
                  <option value="standard">Standard</option>
                </select>
              </div>
              <button
                type="button"
                className="tr-srow"
                style={{ borderTop: '1px solid var(--rb-line)' }}
                onClick={() => openSection('links')}
              >
                <span className="tr-srow-icon"><LinkChainIcon size={18} /></span>
                <span className="tr-srow-label">Profile bio links ({settings.profileLinks.length}/4)</span>
                <ChevronIcon dir="right" size={16} />
              </button>
            </div>
          )}

          {/* ==================== PROFILE LINKS ==================== */}
          {normalizedSection === 'links' && (
            <>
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
                  placeholder="Title (e.g. Portfolio)"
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
                  Add
                </button>
              </form>
              {settings.profileLinks.length === 0 ? (
                <p className="tr-settings-empty">No profile links added yet (up to 4).</p>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {settings.profileLinks.map((lnk, idx) => (
                    <div key={lnk.id} className="tr-list-card">
                      <div className="tr-list-card-meta">
                        <strong>{lnk.title}</strong>
                        <small>{lnk.url}</small>
                      </div>
                      <div className="tr-list-actions">
                        <button type="button" className="tr-seg-btn" disabled={idx === 0} onClick={() => moveProfileLink(lnk.id, 'up')}>↑</button>
                        <button type="button" className="tr-seg-btn" disabled={idx === settings.profileLinks.length - 1} onClick={() => moveProfileLink(lnk.id, 'down')}>↓</button>
                        <button type="button" className="tr-icon-btn" aria-label={`Remove ${lnk.title}`} onClick={() => removeProfileLink(lnk.id)}>
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ==================== HELP ==================== */}
          {normalizedSection === 'help' && (
            <>
              <div className="tr-setting-group">
                <button type="button" className="tr-srow" onClick={() => navigate('/help')}>
                  <span className="tr-srow-icon"><InfoIcon size={20} /></span>
                  <span className="tr-srow-label">Open full Help Center</span>
                  <ChevronIcon dir="right" size={16} />
                </button>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>How do I add music to a post?</strong>
                    <small>Tap &ldquo;What&apos;s new?&rdquo; or +, then tap the Music note icon.</small>
                  </div>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Keyboard shortcuts</strong>
                    <small>Alt+1 Home · Alt+2 Search · Alt+3 Activity · Alt+4 Chat · Alt+5 Profile · Alt+6 Settings · / Search</small>
                  </div>
                </div>
                <div className="tr-setting-row">
                  <div className="tr-setting-copy">
                    <strong>Diagnostic snapshot</strong>
                    <small>Copy app version, theme, and connection status for troubleshooting.</small>
                  </div>
                  <button
                    type="button"
                    className="tr-seg-btn"
                    onClick={() =>
                      copyText(
                        JSON.stringify({
                          app: 'Feed v2.0.2',
                          theme: db.theme,
                          online: navigator.onLine,
                          route: window.location.pathname,
                        }),
                        'Diagnostics copied'
                      )
                    }
                  >
                    Copy
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ==================== ABOUT & SUPPORT GUIDE ==================== */}
          {normalizedSection === 'about' && (
            <div className="tr-setting-group">
              <div className="tr-setting-row">
                <div className="tr-setting-copy">
                  <strong>Feed</strong>
                  <small>Version 2.0.2 · Built by Mohammed Riyash B at BMR Inc.</small>
                </div>
                <SunMoonIcon isDark={db.theme === 'dark'} size={18} />
              </div>
              <button type="button" className="tr-srow" onClick={() => navigate('/about')}>
                <span className="tr-srow-icon"><VerifiedBadge size={19} /></span>
                <span className="tr-srow-label">About Feed</span>
                <ChevronIcon dir="right" size={16} />
              </button>
              <button type="button" className="tr-srow" onClick={() => navigate('/founder')}>
                <span className="tr-srow-icon"><TagPersonIcon size={19} /></span>
                <span className="tr-srow-label">Founder — Mohammed Riyash B</span>
                <ChevronIcon dir="right" size={16} />
              </button>
              <button type="button" className="tr-srow" onClick={() => navigate('/privacy')}>
                <span className="tr-srow-icon"><LockShieldIcon size={19} /></span>
                <span className="tr-srow-label">Privacy Policy</span>
                <ChevronIcon dir="right" size={16} />
              </button>
              <button type="button" className="tr-srow" onClick={() => navigate('/terms')}>
                <span className="tr-srow-icon"><InfoIcon size={19} /></span>
                <span className="tr-srow-label">Terms &amp; Conditions</span>
                <ChevronIcon dir="right" size={16} />
              </button>
              <button type="button" className="tr-srow" onClick={() => navigate('/storage')}>
                <span className="tr-srow-icon"><TimerIcon size={19} /></span>
                <span className="tr-srow-label">Media Storage</span>
                <ChevronIcon dir="right" size={16} />
              </button>
            </div>
          )}
        </div>
      )}
      <AccountSwitcherSheet open={switcherOpen} onClose={() => setSwitcherOpen(false)} />
    </div>
  );
};

export const SettingsCloseButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button type="button" className="tr-icon-btn" aria-label="Close" onClick={onClick}>
    <CloseIcon size={18} />
  </button>
);
