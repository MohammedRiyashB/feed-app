import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import {
  ChevronIcon,
  CopyIcon,
  CreateIcon,
  EmojiSmileIcon,
  GalleryIcon,
  HeartIcon,
  InfoIcon,
  ReplyIcon,
  VerifiedBadge,
} from './Icons';

const DM_PRESET_PHOTOS = [
  '/images/post-tokyo-alley.jpg',
  '/images/post-matcha-latte.jpg',
  '/images/post-coastal-cliff.jpg',
  '/images/post-sourdough-table.jpg',
];

const DM_REACTIONS = ['❤️', '😂', '😮', '😢', '👏', '🔥'];
const DM_QUICK_EMOJIS = ['😊', '😂', '❤️', '🔥', '🙌', '✨', '🍵', '📷'];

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
    showToast,
  } = useInstagram();

  const [draft, setDraft] = useState('');
  const [replyingTo, setReplyingTo] = useState<{ text: string; sender: string } | null>(null);
  const [showPhotoTray, setShowPhotoTray] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const myThreads = useMemo(
    () =>
      db.threads
        .filter((t) => t.participantIds.includes(currentUser.id))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [db.threads, currentUser.id]
  );

  const activeThread = myThreads.find((t) => t.id === activeThreadId) ?? myThreads[0];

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
    const finalText = replyingTo ? `Replying to "${replyingTo.text.slice(0, 36)}": ${draft.trim()}` : draft.trim();
    sendMessage(activeThread.id, { text: finalText });
    setDraft('');
    setReplyingTo(null);
    setShowEmojiPicker(false);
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
            style={{ fontSize: 19, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}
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

        {/* Instagram Notes Strip with 2-line wrapped bubbles */}
        <div className="ig-scroll-fade-wrap">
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
                  <img src={u.avatar} alt={u.username} className="ig-note-avatar" />
                  <span className="ig-note-name">
                    {isMe ? 'Your note' : u.fullName.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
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

        {/* Threads List with clean non-clipped timestamps */}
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
                    style={{ width: 54, height: 54, borderRadius: '50%', objectFit: 'cover' }}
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
                    className={`ig-dm-thread-preview ${t.unreadCount > 0 ? 'is-unread' : ''}`}
                  >
                    <span className="ig-dm-thread-preview__text">{preview}</span>
                    {lastMsg && (
                      <span className="ig-dm-thread-preview__time">· {lastMsg.createdAt}</span>
                    )}
                  </div>
                </div>
                {t.unreadCount > 0 && <span className="ig-dm-unread-dot" />}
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
                className="ig-icon-btn"
                aria-label="Conversation details"
                onClick={() => setShowDetails((v) => !v)}
              >
                <InfoIcon size={22} />
              </button>
            </header>

            <div className="ig-dm-main-split">
              <div className="ig-dm-conversation">
                <div className="ig-dm-chat-body">
                  {/* Profile Intro Card */}
                  <div className="ig-dm-intro-card">
                    <img src={peer.avatar} alt={peer.username} />
                    <div style={{ fontWeight: 700, fontSize: 18 }}>{peer.fullName}</div>
                    <div style={{ color: 'var(--ig-text-secondary)', fontSize: 13, marginBottom: 12 }}>
                      @{peer.username} · Feed
                    </div>
                    <button
                      type="button"
                      className="ig-btn ig-btn--secondary"
                      onClick={() => openProfile(peer.id)}
                    >
                      View profile
                    </button>
                  </div>

                  {activeThread.messages.map((m) => {
                    const isMe = m.senderId === currentUser.id;
                    const sharedPost = m.sharedPostId
                      ? db.posts.find((p) => p.id === m.sharedPostId)
                      : undefined;
                    const sharedAuthor = sharedPost ? getUser(sharedPost.userId) : undefined;

                    return (
                      <div
                        key={m.id}
                        className={`ig-dm-bubble-row ig-bubble-in ${isMe ? 'ig-dm-bubble-row--me' : ''}`}
                        onDoubleClick={() => toggleMessageReaction(activeThread.id, m.id, '❤️')}
                      >
                        {!isMe && (
                          <img
                            src={peer.avatar}
                            alt={peer.username}
                            style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                          />
                        )}

                        <div className="ig-dm-bubble-wrap">
                          {sharedPost ? (
                            <div
                              className="ig-dm-shared-card"
                              onClick={() => setModal({ type: 'post', postId: sharedPost.id })}
                            >
                              <div className="ig-dm-shared-card__head">
                                {sharedAuthor && (
                                  <img src={sharedAuthor.avatar} alt={sharedAuthor.username} />
                                )}
                                <span>{sharedAuthor?.username ?? 'creator'}</span>
                              </div>
                              <img src={sharedPost.media[0].src} alt={sharedPost.media[0].alt} />
                              {sharedPost.caption && (
                                <div className="ig-dm-shared-card__cap">{sharedPost.caption}</div>
                              )}
                            </div>
                          ) : m.imageSrc ? (
                            <img
                              src={m.imageSrc}
                              alt="Attachment"
                              style={{
                                width: 210,
                                borderRadius: 18,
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
                              className={`ig-dm-reaction-badge ${isMe ? 'is-me' : ''}`}
                              onClick={() => toggleMessageReaction(activeThread.id, m.id, m.reaction!)}
                              title="Remove reaction"
                            >
                              {m.reaction}
                            </span>
                          )}
                        </div>

                        {/* Hover Quick Reaction & Action Toolbar */}
                        <div className={`ig-dm-hover-tools ${isMe ? 'is-me' : ''}`}>
                          <div className="ig-dm-react-bar">
                            {DM_REACTIONS.map((em) => (
                              <button
                                key={em}
                                type="button"
                                aria-label={`React with ${em}`}
                                onClick={() => toggleMessageReaction(activeThread.id, m.id, em)}
                              >
                                {em}
                              </button>
                            ))}
                          </div>
                          {m.text && (
                            <>
                              <button
                                type="button"
                                className="ig-dm-tool-icon"
                                aria-label="Reply to message"
                                onClick={() => {
                                  setReplyingTo({
                                    text: m.text!,
                                    sender: isMe ? 'yourself' : peer.fullName,
                                  });
                                  inputRef.current?.focus();
                                }}
                              >
                                <ReplyIcon size={14} />
                              </button>
                              <button
                                type="button"
                                className="ig-dm-tool-icon"
                                aria-label="Copy message"
                                onClick={() => {
                                  navigator.clipboard?.writeText(m.text!).catch(() => {});
                                  showToast('Message copied');
                                }}
                              >
                                <CopyIcon size={14} />
                              </button>
                            </>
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
                      <div className="ig-dm-bubble ig-typing-dots">
                        <span />
                        <span />
                        <span />
                      </div>
                    </div>
                  )}

                  <div ref={chatEndRef} />
                </div>

                {/* Replying-to bar */}
                {replyingTo && (
                  <div className="ig-dm-reply-banner">
                    <span>
                      Replying to <strong>{replyingTo.sender}</strong>: {replyingTo.text.slice(0, 60)}
                    </span>
                    <button
                      type="button"
                      aria-label="Cancel reply"
                      onClick={() => setReplyingTo(null)}
                      style={{ fontSize: 18, color: 'var(--ig-text-secondary)' }}
                    >
                      ×
                    </button>
                  </div>
                )}

                {showPhotoTray && (
                  <div className="ig-dm-photo-tray no-scrollbar">
                    {DM_PRESET_PHOTOS.map((src) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => {
                          sendMessage(activeThread.id, { imageSrc: src });
                          setShowPhotoTray(false);
                        }}
                      >
                        <img src={src} alt="Send preset photo" />
                      </button>
                    ))}
                  </div>
                )}

                <form className="ig-dm-composer" onSubmit={handleSend}>
                  <div className="ig-dm-pill-input" style={{ position: 'relative' }}>
                    <button
                      type="button"
                      className="ig-icon-btn"
                      aria-label="Insert emoji"
                      onClick={() => {
                        setShowEmojiPicker((v) => !v);
                        setShowPhotoTray(false);
                      }}
                    >
                      <EmojiSmileIcon size={21} />
                    </button>
                    <input
                      ref={inputRef}
                      id="dm-message-input"
                      type="text"
                      placeholder="Message..."
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                    />
                    {draft.trim() ? (
                      <button id="dm-send-btn" type="submit" className="ig-link-blue">
                        Send
                      </button>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button
                          type="button"
                          className="ig-icon-btn"
                          aria-label="Attach photo"
                          onClick={() => {
                            setShowPhotoTray((v) => !v);
                            setShowEmojiPicker(false);
                          }}
                        >
                          <GalleryIcon size={21} />
                        </button>
                        <button
                          type="button"
                          className="ig-icon-btn"
                          aria-label="Send heart"
                          onClick={() => sendMessage(activeThread.id, { text: '❤️' })}
                        >
                          <HeartIcon size={21} color="currentColor" />
                        </button>
                      </div>
                    )}

                    {showEmojiPicker && (
                      <div className="ig-emoji-popover" style={{ bottom: 52, left: 0 }}>
                        {DM_QUICK_EMOJIS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            className="ig-emoji-popover__btn"
                            onClick={() => {
                              setDraft((prev) => `${prev}${em}`);
                              inputRef.current?.focus();
                            }}
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </form>
              </div>

              {showDetails && (
                <aside className="ig-dm-details">
                  <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 14 }}>Details</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
                    <img
                      src={peer.avatar}
                      alt={peer.username}
                      style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover' }}
                    />
                    <div>
                      <div style={{ fontWeight: 600 }}>{peer.fullName}</div>
                      <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>
                        @{peer.username}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ig-btn ig-btn--secondary"
                    style={{ width: '100%' }}
                    onClick={() => openProfile(peer.id)}
                  >
                    Open profile
                  </button>
                </aside>
              )}
            </div>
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
