import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  createCommunity,
  subscribeCommunities,
  toggleCommunityMembership,
  type Community,
} from '../services/communitiesService';
import { CloseIcon, PlusIcon, SearchIcon, UsersIcon } from './Icons';
import { PageHeader } from './NavigationShell';
import { PostCard } from './PostCard';

const COMMUNITY_THEMES = [
  { accent: '#3b82f6', grad: 'linear-gradient(135deg, #1d4ed8, #38bdf8)' },
  { accent: '#8b5cf6', grad: 'linear-gradient(135deg, #6d28d9, #c084fc)' },
  { accent: '#ec4899', grad: 'linear-gradient(135deg, #be185d, #f472b6)' },
  { accent: '#10b981', grad: 'linear-gradient(135deg, #047857, #34d399)' },
  { accent: '#f59e0b', grad: 'linear-gradient(135deg, #b45309, #fbbf24)' },
  { accent: '#06b6d4', grad: 'linear-gradient(135deg, #0e7490, #22d3ee)' },
];

export const CommunitiesPage: React.FC<{ communityId?: string }> = ({ communityId }) => {
  const { db, currentUser, showToast } = useInstagram();
  const { navigate } = useRouter();

  const [communities, setCommunities] = useState<Community[]>([]);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'discover' | 'joined'>('discover');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [rules, setRules] = useState('');
  const [themeIdx, setThemeIdx] = useState(1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return subscribeCommunities(setCommunities);
  }, []);

  const activeCommunity = useMemo(
    () => (communityId ? communities.find((c) => c.id === communityId) : undefined),
    [communities, communityId]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return communities.filter((c) => {
      if (tab === 'joined' && !c.memberIds.includes(currentUser.id)) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q);
    });
  }, [communities, query, tab, currentUser.id]);

  const communityPosts = useMemo(() => {
    if (!activeCommunity) return [];
    const target = activeCommunity.name.toLowerCase();
    return db.posts.filter(
      (p) =>
        (p.topic || '').toLowerCase() === target ||
        (p.category || '').toLowerCase() === target ||
        p.caption.toLowerCase().includes(`#${target.replace(/\s+/g, '')}`)
    );
  }, [db.posts, activeCommunity]);

  const handleToggleJoin = async (c: Community) => {
    const joined = await toggleCommunityMembership(c, currentUser.id);
    setCommunities((prev) =>
      prev.map((it) => {
        if (it.id !== c.id) return it;
        const nextIds = joined
          ? Array.from(new Set([...it.memberIds, currentUser.id]))
          : it.memberIds.filter((id) => id !== currentUser.id);
        return { ...it, memberIds: nextIds };
      })
    );
    showToast(joined ? `Joined ${c.name}` : `Left ${c.name}`);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      const theme = COMMUNITY_THEMES[themeIdx] ?? COMMUNITY_THEMES[0];
      const created = await createCommunity({
        name: name.trim(),
        description: desc.trim() || `Discussions and posts about ${name.trim()}.`,
        accent: theme.accent,
        bannerGradient: theme.grad,
        creatorId: currentUser.id,
        rules: rules.trim() || undefined,
      });
      setCommunities((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
      setCreateOpen(false);
      setName('');
      setDesc('');
      setRules('');
      showToast(`Created ${created.name}`);
      navigate(`/communities/${created.id}`);
    } finally {
      setSaving(false);
    }
  };

  if (activeCommunity) {
    const joined = activeCommunity.memberIds.includes(currentUser.id);
    return (
      <div className="rb-page-col cm-page">
        <PageHeader
          title={activeCommunity.name}
          backTo="/communities"
          right={
            <button
              type="button"
              className="cm-mini-cta"
              onClick={() => navigate(`/create?community=${encodeURIComponent(activeCommunity.name)}`)}
            >
              Post
            </button>
          }
        />

        <div className="cm-hero" style={{ background: activeCommunity.bannerGradient }}>
          <div className="cm-hero-content">
            <h2>{activeCommunity.name}</h2>
            <p>{activeCommunity.description}</p>
            <div className="cm-hero-row">
              <span>
                {activeCommunity.memberIds.length + 1} {activeCommunity.memberIds.length === 0 ? 'member' : 'members'}
              </span>
              <button
                type="button"
                className={`cm-join-btn is-hero ${joined ? 'is-joined' : ''}`}
                onClick={() => void handleToggleJoin(activeCommunity)}
              >
                {joined ? 'Joined' : 'Join'}
              </button>
            </div>
          </div>
        </div>

        {activeCommunity.rules && (
          <div className="cm-rules-box">
            <strong>Community guidelines</strong>
            <p>{activeCommunity.rules}</p>
          </div>
        )}

        <div className="hy-stream">
          {communityPosts.length === 0 ? (
            <div className="hy-empty">
              <UsersIcon size={28} />
              <p className="hy-empty-title">No posts in {activeCommunity.name} yet</p>
              <p className="hy-empty-sub">Start the conversation with the first post.</p>
              <button
                type="button"
                className="cm-join-btn"
                onClick={() => navigate('/create')}
              >
                Create post
              </button>
            </div>
          ) : (
            communityPosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rb-page-col cm-page">
      <PageHeader
        title="Communities"
        backTo="/"
        right={
          <button
            type="button"
            className="rb-icon-btn"
            aria-label="Create community"
            onClick={() => setCreateOpen(true)}
          >
            <PlusIcon size={21} />
          </button>
        }
      />

      <div className="cm-controls">
        <div className="cm-search">
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder="Search communities"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="cm-tabs">
          <button
            type="button"
            className={tab === 'discover' ? 'is-active' : ''}
            onClick={() => setTab('discover')}
          >
            Discover
          </button>
          <button
            type="button"
            className={tab === 'joined' ? 'is-active' : ''}
            onClick={() => setTab('joined')}
          >
            Your Communities
          </button>
        </div>
      </div>

      <div className="cm-grid">
        {filtered.length === 0 ? (
          <div className="hy-empty">
            <UsersIcon size={28} />
            <p className="hy-empty-title">
              {tab === 'joined' ? 'You have not joined any communities yet' : 'No matching communities'}
            </p>
            <button type="button" className="cm-join-btn" onClick={() => setCreateOpen(true)}>
              Create community
            </button>
          </div>
        ) : (
          filtered.map((c) => {
            const joined = c.memberIds.includes(currentUser.id);
            const postCount = db.posts.filter(
              (p) => (p.topic || p.category || '').toLowerCase() === c.name.toLowerCase()
            ).length;
            return (
              <div key={c.id} className="cm-card">
                <button
                  type="button"
                  className="cm-card-banner"
                  style={{ background: c.bannerGradient }}
                  onClick={() => navigate(`/communities/${c.id}`)}
                >
                  <span>{c.name.slice(0, 1)}</span>
                </button>
                <div className="cm-card-body">
                  <button
                    type="button"
                    className="cm-card-title"
                    onClick={() => navigate(`/communities/${c.id}`)}
                  >
                    <strong>{c.name}</strong>
                    <small>
                      {c.memberIds.length + 1} members · {postCount} posts
                    </small>
                  </button>
                  <p>{c.description}</p>
                  <div className="cm-card-foot">
                    <button
                      type="button"
                      className={`cm-join-btn ${joined ? 'is-joined' : ''}`}
                      onClick={() => void handleToggleJoin(c)}
                    >
                      {joined ? 'Joined' : 'Join'}
                    </button>
                    <button
                      type="button"
                      className="cm-open-btn"
                      onClick={() => navigate(`/communities/${c.id}`)}
                    >
                      Open
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {createOpen &&
        createPortal(
          <div className="rb-sheet-backdrop" role="dialog" aria-modal="true" onClick={() => setCreateOpen(false)}>
            <form className="cm-create-sheet" onClick={(e) => e.stopPropagation()} onSubmit={(e) => void handleCreate(e)}>
              <div className="rb-sheet-handle" />
              <div className="cm-sheet-head">
                <button type="button" className="rb-icon-btn" onClick={() => setCreateOpen(false)}>
                  <CloseIcon size={20} />
                </button>
                <h3>Create community</h3>
                <button type="submit" className="cm-mini-cta" disabled={!name.trim() || saving}>
                  {saving ? '…' : 'Create'}
                </button>
              </div>
              <label className="cm-field">
                <span>Name</span>
                <input
                  type="text"
                  maxLength={36}
                  placeholder="e.g. Indie Builders"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>
              <label className="cm-field">
                <span>Description</span>
                <textarea
                  rows={2}
                  maxLength={180}
                  placeholder="What is this community about?"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                />
              </label>
              <label className="cm-field">
                <span>Rules (optional)</span>
                <input
                  type="text"
                  maxLength={220}
                  placeholder="Be respectful, share real work..."
                  value={rules}
                  onChange={(e) => setRules(e.target.value)}
                />
              </label>
              <div className="cm-color-row">
                {COMMUNITY_THEMES.map((t, i) => (
                  <button
                    key={t.accent}
                    type="button"
                    className={`cm-color-dot ${themeIdx === i ? 'is-active' : ''}`}
                    style={{ background: t.grad }}
                    onClick={() => setThemeIdx(i)}
                    aria-label={`Color theme ${i + 1}`}
                  />
                ))}
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};
