import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { ChevronIcon, CreateIcon, HeartIcon, VerifiedBadge } from './Icons';

const DM_PRESET_PHOTOS = [
  '/images/post-tokyo-alley.jpg',
  '/images/post-matcha-latte.jpg',
  '/images/post-coastal-cliff.jpg',
  '/images/post-sourdough-table.jpg',
];

export const MessagesView: React.FC = () => {
  const {
    db,
    currentUser,
    activeThreadId,
    setActiveThreadId,
    getUser,
    sendMessage,
    toggleMessageReaction,
    markThreadRead,
    typingThreadIds,
    openProfile,
    setModal,
  } = useInstagram();

  const [draft, setDraft] = useState('');
  const [showPhotoTray, setShowPhotoTray] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const myThreads = useMemo(
    () =>
      db.threads
        .filter((t) => t.participantIds.includes(currentUser.id))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [db.threads, currentUser.id]
  );

  const activeThread =
    myThreads.find((t) => t.id === activeThreadId) ?? myThreads[0];

  const peer = activeThread
    ? getUser(
        activeThread.participantIds.find((id) => id !== currentUser.id) ?? currentUser.id
      )
    : undefined;

  useEffect(() => {
    if (activeThread && activeThread.unreadCount > 0) {
      markThreadRead(activeThread.id);
    }
  }, [activeThread, markThreadRead]);

  const activeTyping = Boolean(activeThread && typingThreadIds[activeThread.id]);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, activeTyping]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !draft.trim()) return;
    sendMessage(activeThread.id, { text: draft });
    setDraft('');
  };

  const notesUsers = useMemo(
    () => [currentUser, ...db.users.filter((u) => u.id !== currentUser.id && u.note)],
    [currentUser, db.users]
  );

  return (
    <div className="ig-messages-page">
      <h1 className="sr-only">Direct Messages</h1>

      {/* Left Inbox Column */}
      <aside className={`ig-dm-sidebar ${mobileShowChat ? 'is-hidden-mobile' : ''}`}>
        <div className="ig-dm-header">
          <button
            type="button"
            style={{ fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={() => setModal({ type: 'switchAccount' })}
          >
            <span>{currentUser.username}</span>
            <ChevronIcon dir="down" size={14} />
          </button>

          <button
            id="dm-new-message-btn"
            type="button"
            className="ig-icon-btn"
            aria-label="New message"
            onClick={() => setModal({ type: 'newMessage' })}
          >
            <CreateIcon size={22} />
          </button>
        </div>

        {/* Instagram Notes Strip */}
        <div className="ig-dm-notes-strip no-scrollbar">
          {notesUsers.map((u) => {
            const isMe = u.id === currentUser.id;
            return (
              <button
                key={u.id}
                type="button"
                className="ig-note-item"
                onClick={() => {
                  if (isMe) setModal({ type: 'noteEditor' });
                  else openProfile(u.id);
                }}
              >
                <span className="ig-note-bubble">
                  {u.note ? u.note : isMe ? 'Note...' : ''}
                </span>
                <img
                  src={u.avatar}
                  alt={u.username}
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '1px solid var(--ig-border)',
                  }}
                />
                <span
                  style={{
                    fontSize: 11,
                    color: 'var(--ig-text-secondary)',
                    marginTop: 5,
                    maxWidth: 66,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isMe ? 'Your note' : u.fullName.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>

        <div
          style={{
            padding: '12px 20px 6px',
            display: 'flex',
            justifyContent: 'space-between',
            fontWeight: 700,
            fontSize: 15,
          }}
        >
          <span>Messages</span>
          <span style={{ color: 'var(--ig-text-secondary)', fontWeight: 500, fontSize: 13 }}>
            {myThreads.length} chats
          </span>
        </div>

        {/* Threads List */}
        <div className="ig-dm-threads">
          {myThreads.map((t) => {
            const otherId = t.participantIds.find((id) => id !== currentUser.id) ?? currentUser.id;
            const other = getUser(otherId);
            if (!other) return null;
            const lastMsg = t.messages[t.messages.length - 1];
            const isActive = activeThread?.id === t.id;
            const isTyping = typingThreadIds[t.id];

            const preview = isTyping
              ? 'Typing...'
              : lastMsg?.sharedPostId
              ? 'Sent a post'
              : lastMsg?.imageSrc
              ? 'Sent a photo'
              : lastMsg?.text ?? 'Say hi!';

            return (
              <button
                key={t.id}
                type="button"
                className={`ig-dm-thread-row ${isActive ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveThreadId(t.id);
                  markThreadRead(t.id);
                  setMobileShowChat(true);
                }}
              >
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <img
                    src={other.avatar}
                    alt={other.username}
                    style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover' }}
                  />
                  {other.isOnline && <span className="ig-online-dot" />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: t.unreadCount > 0 ? 700 : 500,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {other.fullName}
                    </span>
                    {other.verified && <VerifiedBadge size={12} />}
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      color: t.unreadCount > 0 ? 'var(--ig-text)' : 'var(--ig-text-secondary)',
                      fontWeight: t.unreadCount > 0 ? 600 : 400,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {preview} {lastMsg ? `• ${lastMsg.createdAt}` : ''}
                  </div>
                </div>
                {t.unreadCount > 0 && (
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: 'var(--ig-primary)',
                      flexShrink: 0,
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Chat Conversation */}
      <section className={`ig-dm-chat ${!mobileShowChat ? 'is-hidden-mobile' : ''}`}>
        {activeThread && peer ? (
          <>
            <header className="ig-dm-chat-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button
                  type="button"
                  className="ig-icon-btn ig-dm-back-btn"
                  aria-label="Back to inbox"
                  onClick={() => setMobileShowChat(false)}
                >
                  <ChevronIcon dir="left" size={18} />
                </button>
                <button
                  type="button"
                  style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}
                  onClick={() => openProfile(peer.id)}
                >
                  <div style={{ position: 'relative' }}>
                    <img
                      src={peer.avatar}
                      alt={peer.username}
                      style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                    />
                    {peer.isOnline && <span className="ig-online-dot" />}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                      {peer.fullName}
                      {peer.verified && <VerifiedBadge size={13} />}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>
                      {typingThreadIds[activeThread.id]
                        ? 'Typing...'
                        : peer.isOnline
                        ? 'Active now'
                        : `@${peer.username}`}
                    </div>
                  </div>
                </button>
              </div>

              <button
                type="button"
                className="ig-btn ig-btn--secondary"
                onClick={() => openProfile(peer.id)}
              >
                View profile
              </button>
            </header>

            <div className="ig-dm-chat-body">
              {activeThread.messages.length === 0 && (
                <div style={{ margin: 'auto', textAlign: 'center', maxWidth: 280 }}>
                  <img
                    src={peer.avatar}
                    alt={peer.username}
                    style={{
                      width: 78,
                      height: 78,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      margin: '0 auto 10px',
                    }}
                  />
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{peer.fullName}</div>
                  <div style={{ color: 'var(--ig-text-secondary)', fontSize: 13, marginBottom: 12 }}>
                    @{peer.username} • Feed
                  </div>
                  <button
                    type="button"
                    className="ig-btn ig-btn--secondary"
                    onClick={() => openProfile(peer.id)}
                  >
                    View Profile
                  </button>
                </div>
              )}

              {activeThread.messages.map((m) => {
                const isMe = m.senderId === currentUser.id;
                const sharedPost = m.sharedPostId
                  ? db.posts.find((p) => p.id === m.sharedPostId)
                  : undefined;
                const sharedAuthor = sharedPost ? getUser(sharedPost.userId) : undefined;

                return (
                  <div
                    key={m.id}
                    className={`ig-dm-bubble-row ${isMe ? 'ig-dm-bubble-row--me' : ''}`}
                    onDoubleClick={() => toggleMessageReaction(activeThread.id, m.id, '❤️')}
                  >
                    {!isMe && (
                      <img
                        src={peer.avatar}
                        alt={peer.username}
                        style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }}
                      />
                    )}

                    <div style={{ position: 'relative' }}>
                      {sharedPost ? (
                        <div
                          className="ig-dm-shared-card"
                          onClick={() => setModal({ type: 'post', postId: sharedPost.id })}
                        >
                          <div
                            style={{
                              padding: '8px 10px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              fontSize: 12,
                              fontWeight: 600,
                            }}
                          >
                            {sharedAuthor && (
                              <img
                                src={sharedAuthor.avatar}
                                alt={sharedAuthor.username}
                                style={{ width: 20, height: 20, borderRadius: '50%', objectFit: 'cover' }}
                              />
                            )}
                            <span>{sharedAuthor?.username ?? 'creator'}</span>
                          </div>
                          <img src={sharedPost.media[0].src} alt={sharedPost.media[0].alt} />
                          {sharedPost.caption && (
                            <div
                              style={{
                                padding: '8px 10px',
                                fontSize: 12,
                                color: 'var(--ig-text-secondary)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {sharedPost.caption}
                            </div>
                          )}
                        </div>
                      ) : m.imageSrc ? (
                        <img
                          src={m.imageSrc}
                          alt="Attachment"
                          style={{
                            width: 210,
                            borderRadius: 16,
                            border: '1px solid var(--ig-border)',
                          }}
                        />
                      ) : (
                        <div className={`ig-dm-bubble ${isMe ? 'ig-dm-bubble--me' : ''}`}>
                          {m.text}
                        </div>
                      )}

                      {m.reaction && (
                        <span
                          style={{
                            position: 'absolute',
                            bottom: -10,
                            right: isMe ? 8 : 'auto',
                            left: isMe ? 'auto' : 8,
                            background: 'var(--ig-bg-elevated)',
                            border: '1px solid var(--ig-border)',
                            borderRadius: 999,
                            padding: '1px 6px',
                            fontSize: 12,
                            boxShadow: 'var(--ig-shadow-sm)',
                          }}
                        >
                          {m.reaction}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {typingThreadIds[activeThread.id] && (
                <div className="ig-dm-bubble-row">
                  <img
                    src={peer.avatar}
                    alt={peer.username}
                    style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div className="ig-dm-bubble" style={{ color: 'var(--ig-text-secondary)' }}>
                    •••
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {showPhotoTray && (
              <div
                style={{
                  padding: '8px 20px',
                  borderTop: '1px solid var(--ig-border)',
                  display: 'flex',
                  gap: 10,
                  overflowX: 'auto',
                }}
              >
                {DM_PRESET_PHOTOS.map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => {
                      sendMessage(activeThread.id, { imageSrc: src });
                      setShowPhotoTray(false);
                    }}
                  >
                    <img
                      src={src}
                      alt="Send preset photo"
                      style={{ width: 64, height: 64, borderRadius: 8, objectFit: 'cover' }}
                    />
                  </button>
                ))}
              </div>
            )}

            <form className="ig-dm-composer" onSubmit={handleSend}>
              <div className="ig-dm-pill-input">
                <button
                  type="button"
                  aria-label="Attach photo"
                  onClick={() => setShowPhotoTray((v) => !v)}
                  style={{ fontSize: 18 }}
                >
                  🖼️
                </button>
                <input
                  id="dm-message-input"
                  type="text"
                  placeholder="Message..."
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                {draft.trim() ? (
                  <button
                    id="dm-send-btn"
                    type="submit"
                    style={{ color: 'var(--ig-primary)', fontWeight: 600, fontSize: 14 }}
                  >
                    Send
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label="Send heart"
                    onClick={() => sendMessage(activeThread.id, { text: '❤️' })}
                  >
                    <HeartIcon active size={20} />
                  </button>
                )}
              </div>
            </form>
          </>
        ) : (
          <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--ig-text-secondary)' }}>
            Select a conversation or start a new chat.
          </div>
        )}
      </section>
    </div>
  );
};
