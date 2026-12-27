import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { matchesCustomFeed, useSettings } from '../context/SettingsContext';
import { formatCompactNumber } from '../services/instagramApi';
import { CloseIcon, GhostIcon, TimerIcon, TrashIcon } from './Icons';

export const ThreadsModalsRoot: React.FC = () => {
  const { db, currentUser, getUser, setRoute } = useInstagram();
  const {
    settings,
    threadsModal,
    setThreadsModal,
    saveCustomFeed,
    deleteCustomFeed,
    deleteDraft,
    requestLoadDraft,
    setSettingsSection,
    breakDue,
    snoozeBreak,
    todaySeconds,
  } = useSettings();

  const close = () => setThreadsModal({ type: 'none' });

  const myPosts = useMemo(
    () => db.posts.filter((p) => p.userId === currentUser.id),
    [db.posts, currentUser.id]
  );

  const insightsData = useMemo(() => {
    const focusPost =
      threadsModal.type === 'insights' && threadsModal.postId
        ? db.posts.find((p) => p.id === threadsModal.postId)
        : undefined;
    const scope = focusPost ? [focusPost] : myPosts;
    const likes = scope.reduce((s, p) => s + p.likedByIds.length, 0);
    const replies = scope.reduce((s, p) => s + p.comments.length, 0);
    const reposts = scope.reduce((s, p) => s + p.repostedByIds.length, 0);
    const saves = scope.reduce((s, p) => s + p.savedByUserIds.length, 0);
    const totalInteractions = likes + replies + reposts + saves;
    const engRate =
      currentUser.followersCount > 0 && scope.length > 0
        ? Math.round((totalInteractions / scope.length / currentUser.followersCount) * 100)
        : 0;
    const topPost = [...myPosts].sort(
      (a, b) =>
        b.likedByIds.length + b.comments.length * 2 + b.repostedByIds.length * 2 -
        (a.likedByIds.length + a.comments.length * 2 + a.repostedByIds.length * 2)
    )[0];

    // 7-day post + engagement histogram
    const days: { label: string; value: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const start = d.getTime();
      const end = start + 86_400_000;
      const dayPosts = scope.filter((p) => p.timestampMs >= start && p.timestampMs < end);
      const val = dayPosts.reduce(
        (s, p) => s + 1 + p.likedByIds.length + p.comments.length + p.repostedByIds.length,
        0
      );
      days.push({
        label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        value: val,
      });
    }
    const maxVal = Math.max(1, ...days.map((d) => d.value));

    return { focusPost, count: scope.length, likes, replies, reposts, saves, engRate, topPost, days, maxVal };
  }, [db.posts, myPosts, threadsModal, currentUser.followersCount]);

  return (
    <>
      {threadsModal.type === 'insights' && (
        <div className="ig-modal-backdrop" role="dialog" aria-modal="true" aria-label="Insights" onClick={close}>
          <div className="tr-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="tr-modal-head">
              <h3>{insightsData.focusPost ? 'Post Insights' : 'Account Insights'}</h3>
              <button type="button" className="tr-icon-btn" aria-label="Close" onClick={close}>
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="tr-modal-body">
              {insightsData.focusPost && (
                <div className="tr-list-card">
                  <div className="tr-list-card-meta">
                    <strong>{insightsData.focusPost.caption || 'Media post'}</strong>
                    <small>{insightsData.focusPost.createdAt}</small>
                  </div>
                </div>
              )}

              <div className="tr-kpi-grid">
                <div className="tr-kpi-card">
                  <strong>{formatCompactNumber(insightsData.likes)}</strong>
                  <span>Likes</span>
                </div>
                <div className="tr-kpi-card">
                  <strong>{formatCompactNumber(insightsData.replies)}</strong>
                  <span>Replies</span>
                </div>
                <div className="tr-kpi-card">
                  <strong>{formatCompactNumber(insightsData.reposts)}</strong>
                  <span>Reposts</span>
                </div>
                <div className="tr-kpi-card">
                  <strong>{formatCompactNumber(insightsData.saves)}</strong>
                  <span>Bookmarks</span>
                </div>
                <div className="tr-kpi-card">
                  <strong>{formatCompactNumber(insightsData.count)}</strong>
                  <span>{insightsData.focusPost ? 'Post' : 'Posts'}</span>
                </div>
                <div className="tr-kpi-card">
                  <strong>{insightsData.engRate}%</strong>
                  <span>Eng. rate</span>
                </div>
              </div>

              <div>
                <small style={{ color: 'var(--ig-text-secondary)', fontWeight: 600, display: 'block', marginBottom: 6 }}>
                  7-day activity & engagement
                </small>
                <div className="tr-bar-chart">
                  {insightsData.days.map((d, idx) => (
                    <div key={`${d.label}-${idx}`} className="tr-bar-col" title={`${d.value} activity`}>
                      <div
                        className="tr-bar-fill"
                        style={{ height: `${Math.max(6, Math.round((d.value / insightsData.maxVal) * 76))}%` }}
                      />
                      <span>{d.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {!insightsData.focusPost && insightsData.topPost && (
                <div className="tr-list-card">
                  <div className="tr-list-card-meta">
                    <small style={{ marginBottom: 2 }}>Top performing post</small>
                    <strong>{insightsData.topPost.caption || 'Media post'}</strong>
                    <small>
                      {insightsData.topPost.likedByIds.length} likes · {insightsData.topPost.comments.length} replies · {insightsData.topPost.repostedByIds.length} reposts
                    </small>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {threadsModal.type === 'drafts' && (
        <div className="ig-modal-backdrop" role="dialog" aria-modal="true" aria-label="Saved Drafts" onClick={close}>
          <div className="tr-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="tr-modal-head">
              <h3>Drafts ({settings.drafts.length})</h3>
              <button type="button" className="tr-icon-btn" aria-label="Close" onClick={close}>
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="tr-modal-body">
              {settings.drafts.length === 0 ? (
                <small style={{ color: 'var(--ig-text-secondary)' }}>
                  No saved drafts yet. Write a post in the Home composer and tap “Save draft”.
                </small>
              ) : (
                settings.drafts.map((d) => (
                  <div key={d.id} className="tr-list-card">
                    <div className="tr-list-card-meta">
                      <strong>
                        {d.isGhost && <GhostIcon size={12} />} {d.caption || '(Poll / empty draft)'}
                      </strong>
                      <small>
                        {d.topic ? `${d.topic} · ` : ''}
                        {new Date(d.updatedAtMs).toLocaleString()}
                      </small>
                    </div>
                    <div className="tr-list-actions">
                      <button type="button" className="hy-pill-solid" onClick={() => requestLoadDraft(d)}>
                        Load
                      </button>
                      <button type="button" className="tr-icon-btn" aria-label="Delete draft" onClick={() => deleteDraft(d.id)}>
                        <TrashIcon size={15} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {threadsModal.type === 'customFeed' && (
        <CustomFeedModalBody
          key={threadsModal.feedId ?? 'new'}
          existingId={threadsModal.feedId}
          onClose={close}
          posts={db.posts}
          getUser={getUser}
          saveCustomFeed={saveCustomFeed}
          deleteCustomFeed={deleteCustomFeed}
          existing={settings.customFeeds.find((f) => f.id === threadsModal.feedId)}
        />
      )}

      {breakDue && (
        <div className="tr-break-banner" role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <TimerIcon size={18} />
            <strong>Time for a quick break?</strong>
          </div>
          <small style={{ color: 'var(--ig-text-secondary)', lineHeight: 1.4 }}>
            You’ve been active on Feed for about {Math.max(1, Math.round(todaySeconds / 60))} minutes today.
          </small>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="hy-pill-solid" onClick={snoozeBreak}>
              Remind later
            </button>
            <button
              type="button"
              className="tr-seg-btn"
              onClick={() => {
                snoozeBreak();
                setSettingsSection('time');
                setRoute('settings');
              }}
            >
              Time settings
            </button>
          </div>
        </div>
      )}
    </>
  );
};

const CustomFeedModalBody: React.FC<{
  existingId?: string;
  existing?: { id: string; name: string; keywords: string[]; usernames: string[]; pinned: boolean };
  posts: ReturnType<typeof useInstagram>['db']['posts'];
  getUser: ReturnType<typeof useInstagram>['getUser'];
  saveCustomFeed: ReturnType<typeof useSettings>['saveCustomFeed'];
  deleteCustomFeed: ReturnType<typeof useSettings>['deleteCustomFeed'];
  onClose: () => void;
}> = ({ existingId, existing, posts, getUser, saveCustomFeed, deleteCustomFeed, onClose }) => {
  const [name, setName] = useState(existing?.name ?? '');
  const [keywordsText, setKeywordsText] = useState(existing?.keywords.join(', ') ?? '');
  const [usersText, setUsersText] = useState(existing?.usernames.join(', ') ?? '');
  const [pinned, setPinned] = useState(existing?.pinned ?? true);

  const parsedKeywords = keywordsText.split(',').map((s) => s.trim()).filter(Boolean);
  const parsedUsers = usersText.split(',').map((s) => s.trim().replace(/^@/, '')).filter(Boolean);

  const matchCount = useMemo(() => {
    const previewFeed = {
      id: 'preview',
      name: name || 'Preview',
      keywords: parsedKeywords,
      usernames: parsedUsers,
      pinned,
      createdAtMs: 0,
    };
    return posts.filter((p) => matchesCustomFeed(previewFeed, p, getUser(p.userId))).length;
  }, [posts, getUser, name, parsedKeywords, parsedUsers, pinned]);

  return (
    <div className="ig-modal-backdrop" role="dialog" aria-modal="true" aria-label="Custom Feed" onClick={onClose}>
      <div className="tr-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="tr-modal-head">
          <h3>{existingId ? 'Edit Custom Feed' : 'Create Custom Feed'}</h3>
          <button type="button" className="tr-icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>
        <form
          className="tr-modal-body"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            saveCustomFeed({ name, keywords: parsedKeywords, usernames: parsedUsers, pinned }, existingId);
            onClose();
          }}
        >
          <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600 }}>
            Feed name
            <input
              type="text"
              className="ig-input-field"
              placeholder="e.g. Design, Cricket, AI"
              maxLength={28}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </label>
          <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600 }}>
            Keywords / #hashtags (comma separated)
            <input
              type="text"
              className="ig-input-field"
              placeholder="design, #ui, react"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
            />
          </label>
          <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600 }}>
            Accounts @username (comma separated)
            <input
              type="text"
              className="ig-input-field"
              placeholder="alex, maya"
              value={usersText}
              onChange={(e) => setUsersText(e.target.value)}
            />
          </label>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <small style={{ color: 'var(--ig-text-secondary)' }}>
              Matches <strong>{matchCount}</strong> live {matchCount === 1 ? 'post' : 'posts'} right now
            </small>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
              Pin as Home tab
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
            {existingId ? (
              <button
                type="button"
                className="tr-danger-btn"
                onClick={() => {
                  deleteCustomFeed(existingId);
                  onClose();
                }}
              >
                Delete
              </button>
            ) : (
              <span />
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="tr-seg-btn" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="hy-pill-solid"
                disabled={!name.trim() || (parsedKeywords.length === 0 && parsedUsers.length === 0)}
              >
                {existingId ? 'Save' : 'Create feed'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
