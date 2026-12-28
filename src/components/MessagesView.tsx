import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCall } from '../context/CallContext';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { useSettings } from '../context/SettingsContext';
import { formatCallDuration } from '../services/callAudio';
import { getCallLogPreview, parseCallLog } from '../services/callSignaling';
import {
  DISAPPEAR_OPTIONS,
  decodeDmText,
  encodeDmText,
  encodeViewOnceText,
  formatPresenceStatus,
  formatTimeRemaining,
  isUserActivelyOnline,
  loadDisappearTimer,
  loadOpenedViewOnceIds,
  markViewOnceOpenedLocal,
  saveDisappearTimer,
  type DisappearTimer,
  type ReplyMeta,
} from '../services/chatFeatures';
import {
  decryptDmText,
  deriveThreadAesKey,
  encodeDmKeyControl,
  encryptDmText,
  getOrCreateThreadIdentity,
  isDmEncryptedText,
  parseDmKeyControl,
} from '../services/dmCrypto';
import { uploadMediaFile } from '../services/mediaStorage';
import type { MessageThread, User } from '../types/instagram';
import {
  ArrowLeftIcon,
  BellIcon,
  BellOffIcon,
  CameraIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  CopyIcon,
  EmojiSmileIcon,
  EyeOffIcon,
  GalleryIcon,
  GifBadgeIcon,
  LinkChainIcon,
  LockShieldIcon,
  MoreDotsIcon,
  PencilSquareIcon,
  PhoneCallIcon,
  PlusIcon,
  ReplyIcon,
  SearchIcon,
  ShareArrowIcon,
  TimerIcon,
  TrashIcon,
  UserPlusIcon,
  UsersGroupIcon,
  VerifiedBadge,
  VideoCallIcon,
} from './Icons';
import { GifPickerModal } from './GifPickerModal';
import { NotesTray } from './NotesTray';
import { NoteComposerModal } from './NoteComposerModal';
import { NoteViewerModal } from './NoteViewerModal';
import {
  deleteUserNote,
  publishUserNote,
  reactToUserNote,
  subscribeNotes,
  type UserNote,
} from '../services/notesService';
import { SmartAutocomplete } from './SmartAutocomplete';
import { extractSongFromCaption } from '../services/musicService';

const DM_REACTIONS = ['❤️', '😂', '😮', '😢', '👏', '🔥'];
const DM_QUICK_EMOJIS = ['😊', '😂', '❤️', '🔥', '🙌', '👍', '🎉', '📷'];
const DM_QUICK_STICKERS = [
  'Hello! 👋',
  'On my way 🚀',
  'Sounds good 👍',
  'Thank you! 🙏',
  'Let’s go! 🔥',
  'Love this ❤️',
  'Haha 😂',
  'See you soon!',
];

type InboxSection = 'inbox' | 'requests' | 'hidden';
type InboxFilter = 'all' | 'unread' | 'unverified';
type ComposeView = 'none' | 'menu' | 'new_dm' | 'group' | 'group_link';

export const MessagesView: React.FC = () => {
  const {
    db,
    currentUser,
    activeThreadId,
    activeThreadNonce,
    setActiveThreadId,
    getUser,
    startOrOpenThread,
    sendMessage,
    deleteMessage,
    toggleMessageReaction,
    markThreadRead,
    createGroupChat,
    renameGroup,
    addGroupMembers,
    setThreadRequestState,
    dmMuted,
    setDmMuted,
    openProfile,
    setModal,
    setRoute,
    showToast,
    typingThreadIds,
    sendTypingPulse,
    dmKeyControlDocs,
    sendSignalDoc,
    allHashtags,
  } = useInstagram();
  const { parsed, navigate } = useRouter();
  const { settings } = useSettings();
  const { startCall } = useCall();

  // Sidebar navigation & filters (NO Live Chat, NO Settings at top)
  const [section, setSection] = useState<InboxSection>(() =>
    parsed.page === 'chat' ? parsed.section : 'inbox'
  );
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [inboxQuery, setInboxQuery] = useState('');

  // Compose flows (Pencil icon -> New Message / Create a Group Chat / Create with a Link)
  const [composeView, setComposeView] = useState<ComposeView>('none');
  const [dmSearch, setDmSearch] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupSearch, setGroupSearch] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [linkGroupName, setLinkGroupName] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Notification prompt modal ("Never Miss a Message")
  const [notifPromptOpen, setNotifPromptOpen] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  // Active chat composer & full-screen state
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendFlying, setSendFlying] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ReplyMeta | null>(null);
  const [flashMsgId, setFlashMsgId] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [notes, setNotes] = useState<UserNote[]>([]);
  const [noteComposerOpen, setNoteComposerOpen] = useState(false);
  const [activeNote, setActiveNote] = useState<UserNote | null>(null);
  const [screenshotPrivacy, setScreenshotPrivacy] = useState<boolean>(() => {
    try {
      return localStorage.getItem('feed_dm_ss_privacy_v1') !== '0';
    } catch {
      return true;
    }
  });
  const [privacyCurtain, setPrivacyCurtain] = useState(false);
  const lastScreenshotAlertRef = useRef<number>(0);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const lastScrollThreadRef = useRef<string>('');
  const nearBottomRef = useRef<boolean>(true);
  const [showDetails, setShowDetails] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [activeActionMsgId, setActiveActionMsgId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(() => activeThreadNonce > 0 && Boolean(activeThreadId));

  // Disappearing messages, View-Once photo viewer, and E2EE text chat
  const [disappearTimer, setDisappearTimer] = useState<DisappearTimer>(0);
  const [viewOnceMode, setViewOnceMode] = useState(false);
  const [openedViewOnceIds, setOpenedViewOnceIds] = useState<Set<string>>(() =>
    loadOpenedViewOnceIds(currentUser.id)
  );
  const [activeViewOnce, setActiveViewOnce] = useState<{ msgId: string; src: string } | null>(null);
  const [dmE2eeEnabled, setDmE2eeEnabled] = useState(false);
  const [dmAesKey, setDmAesKey] = useState<CryptoKey | null>(null);
  const [dmMyPubB64, setDmMyPubB64] = useState<string>('');
  const [dmSafetyCode, setDmSafetyCode] = useState<string>('');
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const [dmSecurityOpen, setDmSecurityOpen] = useState(false);

  // Group edit & add members modals
  const [editGroupOpen, setEditGroupOpen] = useState(false);
  const [editGroupName, setEditGroupName] = useState('');
  const [addMembersOpen, setAddMembersOpen] = useState(false);
  const [addMemberIds, setAddMemberIds] = useState<string[]>([]);
  const [addMemberSearch, setAddMemberSearch] = useState('');
  const [savingGroupEdit, setSavingGroupEdit] = useState(false);

  const lastHandledNonceRef = useRef(activeThreadNonce);
  const filterRef = useRef<HTMLDivElement | null>(null);
  const attachRef = useRef<HTMLDivElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Sync full-screen mobile chat class on body (hides bottom nav dock on all browsers)
  useEffect(() => {
    if (mobileShowChat) {
      document.body.classList.add('feed-mobile-chat-open');
    } else {
      document.body.classList.remove('feed-mobile-chat-open');
    }
    return () => {
      document.body.classList.remove('feed-mobile-chat-open');
    };
  }, [mobileShowChat]);

  // Close popovers/modals on outside click / Escape
  useEffect(() => {
    if (!filterOpen && !notifPromptOpen && !attachMenuOpen && !editGroupOpen && !addMembersOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (filterOpen && filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
      if (attachMenuOpen && attachRef.current && !attachRef.current.contains(e.target as Node)) {
        setAttachMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFilterOpen(false);
        setAttachMenuOpen(false);
        setNotifPromptOpen(false);
        setEditGroupOpen(false);
        setAddMembersOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [filterOpen, notifPromptOpen, attachMenuOpen, editGroupOpen, addMembersOpen]);

  // All threads belonging to current user
  const myThreads = useMemo(
    () =>
      db.threads
        .filter((t) => t.participantIds.includes(currentUser.id))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [db.threads, currentUser.id]
  );

  const requestThreads = useMemo(
    () => myThreads.filter((t) => t.requestState === 'request'),
    [myThreads]
  );
  const hiddenThreads = useMemo(
    () => myThreads.filter((t) => t.requestState === 'hidden'),
    [myThreads]
  );

  const visibleThreads = useMemo(() => {
    const q = inboxQuery.trim().toLowerCase().replace(/^@/, '');
    return myThreads.filter((t) => {
      const state = t.requestState ?? 'inbox';
      if (section === 'inbox' && state !== 'inbox') return false;
      if (section === 'requests' && state !== 'request') return false;
      if (section === 'hidden' && state !== 'hidden') return false;

      if (filter === 'unread' && t.unreadCount <= 0) return false;
      if (filter === 'unverified') {
        if (t.isGroup) {
          // Include groups only if creator isn't verified
          const admin = t.groupAdminId ? db.users.find((u) => u.id === t.groupAdminId) : undefined;
          if (admin?.verified) return false;
        } else {
          const otherId = t.participantIds.find((id) => id !== currentUser.id) ?? currentUser.id;
          const other = db.users.find((u) => u.id === otherId);
          if (other?.verified) return false;
        }
      }

      if (!q) return true;
      const lastMsg = t.messages[t.messages.length - 1];
      const lastText = (lastMsg && decryptedMap[lastMsg.id]) || lastMsg?.text || '';
      if (t.isGroup) {
        return (
          (t.groupName ?? '').toLowerCase().includes(q) ||
          lastText.toLowerCase().includes(q)
        );
      }
      const otherId = t.participantIds.find((id) => id !== currentUser.id) ?? currentUser.id;
      const other = db.users.find((u) => u.id === otherId);
      return (
        Boolean(other && (other.username.toLowerCase().includes(q) || other.fullName.toLowerCase().includes(q))) ||
        lastText.toLowerCase().includes(q)
      );
    });
  }, [myThreads, section, filter, inboxQuery, currentUser.id, db.users, decryptedMap]);

  // Active thread resolution (supports existing DMs, Groups, and virtual new 1:1 threads)
  const activeThread = useMemo<MessageThread | undefined>(() => {
    const existing = myThreads.find((t) => t.id === activeThreadId);
    if (existing) return existing;
    if (activeThreadId && activeThreadId.startsWith('thread_')) {
      const stripped = activeThreadId.replace(/^thread_/, '');
      const peerMatch = db.users.find(
        (u) =>
          u.id !== currentUser.id &&
          (stripped === `${u.id}_${currentUser.id}` || stripped === `${currentUser.id}_${u.id}`)
      );
      if (peerMatch) {
        return {
          id: activeThreadId,
          participantIds: [currentUser.id, peerMatch.id],
          messages: [],
          unreadCount: 0,
          updatedAtMs: 0,
          isGroup: false,
          requestState: 'inbox',
        };
      }
    }
    return section === 'inbox' ? visibleThreads[0] ?? myThreads.find((t) => (t.requestState ?? 'inbox') === 'inbox') : visibleThreads[0];
  }, [myThreads, visibleThreads, activeThreadId, db.users, currentUser.id, section]);

  const peer = activeThread && !activeThread.isGroup
    ? getUser(activeThread.participantIds.find((id) => id !== currentUser.id) ?? currentUser.id)
    : undefined;

  const groupMembers = useMemo<User[]>(() => {
    if (!activeThread?.isGroup) return [];
    return activeThread.participantIds
      .map((id) => getUser(id))
      .filter((u): u is User => Boolean(u));
  }, [activeThread, getUser]);

  // Auto-open chat on mobile when navigating via Profile/Share/Create Group
  useEffect(() => {
    if (activeThreadNonce > 0 && activeThreadNonce !== lastHandledNonceRef.current) {
      lastHandledNonceRef.current = activeThreadNonce;
      setMobileShowChat(true);
      setComposeView('none');
      setReplyingTo(null);
      setShowEmojiPicker(false);
      setActiveActionMsgId(null);
    }
  }, [activeThreadNonce]);

  // Subscribe to real-time Notes (with graceful localStorage fallback)
  useEffect(() => {
    const unsub = subscribeNotes((next) => {
      setNotes(next);
      setActiveNote((curr) => (curr ? next.find((n) => n.userId === curr.userId) ?? null : null));
    });
    return unsub;
  }, []);

  // Chat Screenshot Privacy: blur curtain on app switcher/blur + best-effort keystroke alert & system notification
  useEffect(() => {
    if (!screenshotPrivacy || !activeThread) {
      setPrivacyCurtain(false);
      return;
    }
    const isChatVisible = window.innerWidth > 768 || mobileShowChat;
    if (!isChatVisible) {
      setPrivacyCurtain(false);
      return;
    }

    const emitScreenshotAlert = () => {
      const now = Date.now();
      if (now - lastScreenshotAlertRef.current < 10_000) return;
      lastScreenshotAlertRef.current = now;

      showToast('⚠️ Screenshot privacy: screenshot attempt detected in chat.');
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification('Feed Privacy Alert', {
            body: `Screenshot attempt detected in your chat with ${activeThread.isGroup ? activeThread.groupName || 'group' : `@${peer?.username ?? 'user'}`}.`,
            icon: '/favicon-192.png',
          });
        } catch {
          // ignore sandboxed notification errors
        }
      }
      if (!activeThread.isGroup && peer) {
        void sendMessage(activeThread.id, {
          recipientId: peer.id,
          text: `⚠️ Privacy alert: @${currentUser.username} may have taken a screenshot.`,
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const isPrint = e.key === 'PrintScreen';
      const isMacShot = e.metaKey && e.shiftKey && ['3', '4', '5'].includes(e.key);
      const isSnip = (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's';
      if (isPrint || isMacShot || isSnip) {
        setPrivacyCurtain(true);
        emitScreenshotAlert();
        window.setTimeout(() => setPrivacyCurtain(false), 1600);
      }
    };
    const onBlur = () => setPrivacyCurtain(true);
    const onFocus = () => setPrivacyCurtain(false);
    const onVis = () => setPrivacyCurtain(document.hidden);

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [screenshotPrivacy, activeThread, mobileShowChat, peer, currentUser.username, sendMessage, showToast]);

  // Keep section and mobile chat pane synchronized with browser URL (/chat, /chat/requests, /chat/:id)
  const lastParsedKeyRef = useRef<string>('');
  useEffect(() => {
    if (parsed.page !== 'chat') return;
    const key = parsed.threadId ? `t:${parsed.threadId}` : `s:${parsed.section}`;
    if (lastParsedKeyRef.current === key) return;
    lastParsedKeyRef.current = key;
    if (parsed.threadId) {
      setMobileShowChat(true);
      setActiveThreadId(parsed.threadId);
    } else {
      setSection(parsed.section);
      setMobileShowChat(false);
    }
  }, [parsed, setActiveThreadId]);

  useEffect(() => {
    if (!activeThread || activeThread.unreadCount <= 0) return;
    if (window.innerWidth <= 768 && !mobileShowChat) return;
    markThreadRead(activeThread.id);
  }, [activeThread, mobileShowChat, markThreadRead]);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el || !activeThread?.id) return;
    const isNewThread = lastScrollThreadRef.current !== activeThread.id;
    lastScrollThreadRef.current = activeThread.id;
    const snapBottom = (smooth: boolean) => {
      if (!chatScrollRef.current) return;
      const target = chatScrollRef.current;
      if (smooth) {
        target.scrollTo({ top: target.scrollHeight, behavior: 'smooth' });
      } else {
        target.scrollTop = target.scrollHeight;
      }
      setShowScrollBottom(false);
      setShowScrollTop(target.scrollTop > 220);
      nearBottomRef.current = true;
    };
    if (isNewThread) {
      requestAnimationFrame(() => snapBottom(false));
      const t = window.setTimeout(() => snapBottom(false), 120);
      return () => window.clearTimeout(t);
    }
    if (nearBottomRef.current) {
      requestAnimationFrame(() => snapBottom(true));
    }
  }, [activeThread?.id, activeThread?.messages.length, mobileShowChat]);

  // Hydrate per-thread disappearing message timer
  useEffect(() => {
    if (!activeThread?.id || !currentUser.id) return;
    setDisappearTimer(loadDisappearTimer(currentUser.id, activeThread.id));
    setOpenedViewOnceIds(loadOpenedViewOnceIds(currentUser.id));
  }, [activeThread?.id, currentUser.id]);

  // Derive E2EE AES-256-GCM shared key for 1:1 thread when peer public key is exchanged
  useEffect(() => {
    if (!activeThread || activeThread.isGroup || !peer || !currentUser.id) {
      setDmAesKey(null);
      setDmSafetyCode('');
      setDmE2eeEnabled(false);
      return;
    }
    const threadKeys = dmKeyControlDocs
      .filter((d) => d.threadId === activeThread.id)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    const peerKeyDoc = threadKeys.find((d) => d.senderId === peer.id);
    const peerPub = parseDmKeyControl(peerKeyDoc?.text);
    const myKeyDoc = threadKeys.find((d) => d.senderId === currentUser.id);
    const enabledLocally = (() => {
      try {
        return localStorage.getItem(`feed_dm_e2ee_on_v1:${currentUser.id}:${activeThread.id}`) === '1';
      } catch {
        return false;
      }
    })();

    let cancelled = false;
    const syncKeys = async () => {
      try {
        const identity = await getOrCreateThreadIdentity(currentUser.id, activeThread.id);
        if (cancelled) return;
        setDmMyPubB64(identity.pubB64);

        if ((enabledLocally || peerPub) && !myKeyDoc) {
          void sendSignalDoc(peer.id, encodeDmKeyControl(identity.pubB64));
        }

        if (peerPub) {
          const derived = await deriveThreadAesKey(
            identity.privateKey,
            identity.pubB64,
            peerPub,
            activeThread.id
          );
          if (cancelled) return;
          setDmAesKey(derived.aesKey);
          setDmSafetyCode(derived.safetyCode);
          setDmE2eeEnabled(true);
        } else {
          setDmAesKey(null);
          setDmSafetyCode('');
          setDmE2eeEnabled(enabledLocally);
        }
      } catch {
        if (!cancelled) {
          setDmAesKey(null);
          setDmSafetyCode('');
          setDmE2eeEnabled(false);
        }
      }
    };
    void syncKeys();
    return () => {
      cancelled = true;
    };
  }, [activeThread, peer, currentUser.id, dmKeyControlDocs, sendSignalDoc]);

  // Decrypt encrypted messages inside the active thread locally on device
  useEffect(() => {
    if (!activeThread || !dmAesKey) return;
    let cancelled = false;
    const run = async () => {
      const next: Record<string, string> = {};
      for (const m of activeThread.messages) {
        const decoded = decodeDmText(m.text);
        if (isDmEncryptedText(decoded.bodyText)) {
          const plain = await decryptDmText(dmAesKey, decoded.bodyText);
          if (plain !== null) next[m.id] = plain;
        }
      }
      if (!cancelled && Object.keys(next).length > 0) {
        setDecryptedMap((prev) => ({ ...prev, ...next }));
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [activeThread, dmAesKey]);

  // Decrypt latest encrypted message preview across all 1:1 threads in the inbox
  useEffect(() => {
    if (!currentUser.id || dmKeyControlDocs.length === 0) return;
    let cancelled = false;
    const runPreviews = async () => {
      const updates: Record<string, string> = {};
      for (const t of myThreads) {
        if (t.isGroup) continue;
        const lastMsg = t.messages[t.messages.length - 1];
        if (!lastMsg || decryptedMap[lastMsg.id]) continue;
        const decoded = decodeDmText(lastMsg.text);
        if (!isDmEncryptedText(decoded.bodyText)) continue;
        const otherId = t.participantIds.find((id) => id !== currentUser.id);
        if (!otherId) continue;
        const peerKeyDoc = dmKeyControlDocs
          .filter((d) => d.threadId === t.id && d.senderId === otherId)
          .sort((a, b) => b.createdAtMs - a.createdAtMs)[0];
        const peerPub = parseDmKeyControl(peerKeyDoc?.text);
        if (!peerPub) continue;
        try {
          const identity = await getOrCreateThreadIdentity(currentUser.id, t.id);
          const derived = await deriveThreadAesKey(
            identity.privateKey,
            identity.pubB64,
            peerPub,
            t.id
          );
          const plain = await decryptDmText(derived.aesKey, decoded.bodyText);
          if (plain !== null) updates[lastMsg.id] = plain;
        } catch {
          // leave encrypted placeholder if key derivation fails
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setDecryptedMap((prev) => ({ ...prev, ...updates }));
      }
    };
    void runPreviews();
    return () => {
      cancelled = true;
    };
  }, [myThreads, currentUser.id, dmKeyControlDocs, decryptedMap]);

  // Platform-wide users for New Message (anyone on Feed, not just friends)
  const dmDirectory = useMemo(() => {
    const q = dmSearch.trim().toLowerCase().replace(/^@/, '');
    return db.users
      .filter((u) => u.id !== currentUser.id)
      .filter(
        (u) =>
          !q ||
          u.username.toLowerCase().includes(q) ||
          u.fullName.toLowerCase().includes(q) ||
          u.bio.toLowerCase().includes(q)
      )
      .sort((a, b) => Number(currentUser.followingIds.includes(b.id)) - Number(currentUser.followingIds.includes(a.id)));
  }, [db.users, currentUser.id, currentUser.followingIds, dmSearch]);

  // STRICT RESTRICTION: Group Chats selectable list is ONLY Friends & Following users
  const eligibleGroupUsers = useMemo(() => {
    const q = groupSearch.trim().toLowerCase().replace(/^@/, '');
    return db.users
      .filter((u) => u.id !== currentUser.id && currentUser.followingIds.includes(u.id))
      .filter(
        (u) =>
          !q ||
          u.username.toLowerCase().includes(q) ||
          u.fullName.toLowerCase().includes(q)
      );
  }, [db.users, currentUser.id, currentUser.followingIds, groupSearch]);

  const toggleGroupMember = (uid: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const resetCompose = () => {
    setComposeView('none');
    setDmSearch('');
    setGroupName('');
    setGroupSearch('');
    setSelectedMemberIds([]);
    setLinkGroupName('');
  };

  const handleTurnOnNotifications = async () => {
    if (typeof Notification === 'undefined') {
      showToast('Browser notifications are not supported on this device.');
      setNotifPromptOpen(false);
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
      if (result === 'granted') {
        setDmMuted(false);
        showToast('Notifications enabled!');
        try {
          new Notification('Feed Messages', {
            body: 'Notifications are now on — you will never miss a message.',
            icon: '/favicon-192.png',
          });
        } catch {
          // ignore sandboxed Notification display errors
        }
      } else if (result === 'denied') {
        showToast('Notifications are blocked in your Chrome site settings.');
      }
    } catch {
      showToast('Could not request notification permission.');
    }
    setNotifPromptOpen(false);
  };

  const handleCreateSelectedGroup = async () => {
    if (creatingGroup) return;
    if (selectedMemberIds.length === 0) {
      showToast('Select at least one friend or someone you follow.');
      return;
    }
    const autoName =
      groupName.trim() ||
      selectedMemberIds
        .slice(0, 3)
        .map((id) => getUser(id)?.fullName.split(' ')[0] || 'Member')
        .join(', ');
    setCreatingGroup(true);
    const gid = await createGroupChat({
      name: autoName,
      memberIds: selectedMemberIds,
      createdByLink: false,
    });
    setCreatingGroup(false);
    if (gid) {
      setSection('inbox');
      setFilter('all');
      resetCompose();
      setMobileShowChat(true);
    }
  };

  const handleCreateLinkGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingGroup || !linkGroupName.trim()) return;
    setCreatingGroup(true);
    const gid = await createGroupChat({
      name: linkGroupName.trim(),
      memberIds: [],
      createdByLink: true,
    });
    setCreatingGroup(false);
    if (gid) {
      setSection('inbox');
      setFilter('all');
      resetCompose();
      setMobileShowChat(true);
    }
  };

  const handleCopyGroupInvite = (t: MessageThread) => {
    if (!t.isGroup) return;
    const rawId = t.id.replace(/^group_/, '');
    const url = `${window.location.origin}/?join=${rawId}${t.inviteCode ? `&code=${t.inviteCode}` : ''}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast('Group invite link copied');
  };

  const jumpToMessage = (messageId: string) => {
    const el = document.getElementById(`msg-item-${messageId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFlashMsgId(messageId);
    window.setTimeout(() => setFlashMsgId((curr) => (curr === messageId ? null : curr)), 1600);
  };

  const handleEnableE2eeToggle = async () => {
    if (!activeThread || activeThread.isGroup || !peer) return;
    const next = !dmE2eeEnabled;
    setDmE2eeEnabled(next);
    try {
      localStorage.setItem(
        `feed_dm_e2ee_on_v1:${currentUser.id}:${activeThread.id}`,
        next ? '1' : '0'
      );
    } catch {
      // ignore
    }
    if (next) {
      const identity = await getOrCreateThreadIdentity(currentUser.id, activeThread.id);
      setDmMyPubB64(identity.pubB64);
      const alreadySent = dmKeyControlDocs.some(
        (d) => d.threadId === activeThread.id && d.senderId === currentUser.id
      );
      if (!alreadySent) {
        await sendSignalDoc(peer.id, encodeDmKeyControl(identity.pubB64));
      }
      showToast(dmAesKey ? 'End-to-end encrypted chat active' : 'Encryption requested — waiting for peer key');
    } else {
      showToast('Encryption paused for new messages');
    }
  };

  const handleSetDisappearTimer = (timer: DisappearTimer) => {
    if (!activeThread) return;
    setDisappearTimer(timer);
    saveDisappearTimer(currentUser.id, activeThread.id, timer);
    showToast(timer === 0 ? 'Disappearing messages off' : `Messages disappear after ${DISAPPEAR_OPTIONS.find((o) => o.value === timer)?.label}`);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    if (!activeThread || (!activeThread.isGroup && !peer)) {
      showToast('Select a conversation first.');
      return;
    }
    const rawText = draft.trim();
    const pendingReply = replyingTo;
    let payloadText = rawText;

    // Trigger animated send pulse & clear optimistically while keeping keyboard up
    setSendFlying(true);
    window.setTimeout(() => setSendFlying(false), 420);
    setDraft('');
    setReplyingTo(null);
    setShowEmojiPicker(false);
    inputRef.current?.focus({ preventScroll: true });

    setSending(true);
    try {
      if (!activeThread.isGroup && dmE2eeEnabled && dmAesKey && dmMyPubB64) {
        try {
          payloadText = await encryptDmText(dmAesKey, dmMyPubB64, rawText);
        } catch {
          payloadText = rawText;
        }
      }

      const expiresAtMs = disappearTimer > 0 ? Date.now() + disappearTimer * 1000 : undefined;
      // Preserve valid JSON envelope by trimming body text before encoding metadata
      const overhead = encodeDmText({ text: '', replyTo: pendingReply, expiresAtMs }).length;
      const maxBody = Math.max(0, 990 - overhead);
      const safeBody = payloadText.length > maxBody && !payloadText.startsWith('__FEED_')
        ? payloadText.slice(0, maxBody)
        : payloadText;
      const finalText = encodeDmText({
        text: safeBody,
        replyTo: pendingReply,
        expiresAtMs,
      });

      const ok = await sendMessage(activeThread.id, {
        recipientId: activeThread.isGroup ? undefined : peer?.id,
        text: finalText.length <= 1000 ? finalText : rawText.slice(0, 990),
      });
      if (ok) {
        if (!activeThread.isGroup && peer) {
          sendTypingPulse(peer.id, activeThread.id, false);
        }
        requestAnimationFrame(() => {
          inputRef.current?.focus({ preventScroll: true });
        });
      } else {
        setDraft(rawText);
        if (pendingReply) setReplyingTo(pendingReply);
      }
    } catch {
      setDraft(rawText);
      if (pendingReply) setReplyingTo(pendingReply);
      showToast('Could not send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeThread || (!activeThread.isGroup && !peer)) return;
    setUploadingPhoto(true);
    try {
      const res = await uploadMediaFile(file, 'dm');
      const expiresAtMs = disappearTimer > 0 ? Date.now() + disappearTimer * 1000 : undefined;
      const metaText = viewOnceMode
        ? encodeViewOnceText(expiresAtMs)
        : expiresAtMs
        ? encodeDmText({ text: '', expiresAtMs })
        : undefined;
      await sendMessage(activeThread.id, {
        recipientId: activeThread.isGroup ? undefined : peer?.id,
        imageSrc: res.url,
        ...(metaText ? { text: metaText } : {}),
      });
      if (viewOnceMode) {
        setViewOnceMode(false);
        showToast('Sent as View-Once photo');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSendSticker = async (stickerText: string) => {
    if (!activeThread || (!activeThread.isGroup && !peer) || sending) return;
    setSending(true);
    try {
      const ok = await sendMessage(activeThread.id, {
        recipientId: activeThread.isGroup ? undefined : peer?.id,
        text: stickerText,
      });
      if (ok) {
        setShowEmojiPicker(false);
        setAttachMenuOpen(false);
      }
    } catch {
      showToast('Could not send sticker.');
    } finally {
      setSending(false);
    }
  };

  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distance > 140);
    setShowScrollTop(el.scrollTop > 220);
    nearBottomRef.current = distance < 120;
  };

  const scrollToBottom = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  const scrollToTop = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addableFriends = useMemo(() => {
    if (!activeThread?.isGroup) return [];
    const existing = new Set(activeThread.participantIds);
    const q = addMemberSearch.trim().toLowerCase().replace(/^@/, '');
    return db.users
      .filter((u) => u.id !== currentUser.id && currentUser.followingIds.includes(u.id) && !existing.has(u.id))
      .filter(
        (u) =>
          !q ||
          u.username.toLowerCase().includes(q) ||
          u.fullName.toLowerCase().includes(q)
      );
  }, [activeThread, db.users, currentUser.id, currentUser.followingIds, addMemberSearch]);

  const handleRenameGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread?.isGroup || !editGroupName.trim() || savingGroupEdit) return;
    setSavingGroupEdit(true);
    const ok = await renameGroup(activeThread.id, editGroupName.trim());
    setSavingGroupEdit(false);
    if (ok) setEditGroupOpen(false);
  };

  const handleAddMembersSubmit = async () => {
    if (!activeThread?.isGroup || addMemberIds.length === 0 || savingGroupEdit) return;
    setSavingGroupEdit(true);
    const ok = await addGroupMembers(activeThread.id, addMemberIds);
    setSavingGroupEdit(false);
    if (ok) {
      setAddMembersOpen(false);
      setAddMemberIds([]);
      setAddMemberSearch('');
    }
  };

  const lastMyMessageId = useMemo(() => {
    if (!activeThread) return null;
    for (let i = activeThread.messages.length - 1; i >= 0; i--) {
      if (activeThread.messages[i].senderId === currentUser.id) return activeThread.messages[i].id;
    }
    return null;
  }, [activeThread, currentUser.id]);

  const notificationsMuted = dmMuted || notifPermission !== 'granted';
  const activeTitle = activeThread?.isGroup
    ? activeThread.groupName || 'Group Chat'
    : peer?.fullName || peer?.username || 'Messages';
  const peerIsTyping = Boolean(activeThread && !activeThread.isGroup && typingThreadIds[activeThread.id]);
  const activeMemberSubtitle = activeThread?.isGroup
    ? activeThread.participantIds.length <= 1
      ? 'No other members'
      : `${activeThread.participantIds.length} members`
    : peerIsTyping
    ? 'typing…'
    : peer
    ? formatPresenceStatus(peer.username, peer.isOnline, peer.lastSeenMs)
    : '';
  const isGroupAdmin = Boolean(
    activeThread?.isGroup &&
      (!activeThread.groupAdminId || activeThread.groupAdminId === currentUser.id)
  );

  return (
    <div className={`msg-shell ${mobileShowChat ? 'is-chat-open' : ''}`}>
      <h1 className="sr-only">Messages</h1>

      {/* =================================================================
          LEFT PANE: Fresh Modern Messaging Inbox / Requests / Compose
          ================================================================= */}
      <aside className={`msg-pane ${mobileShowChat ? 'is-hidden-mobile' : ''}`}>
        {composeView === 'none' ? (
          <>
            {/* Clean Threads-style Top Bar: Messages + Compose icon */}
            <header className="msg-topbar">
              <div className="msg-topbar-left">
                <h2 className="msg-heading">Messages</h2>
              </div>

              <button
                id="dm-new-message-btn"
                type="button"
                className="msg-compose-btn"
                aria-label="New message or group chat"
                title="New message"
                onClick={() => setComposeView('menu')}
              >
                <PencilSquareIcon size={20} />
              </button>
            </header>

            {/* Sleek Search Field */}
            <div className="msg-search-wrap">
              <div className="msg-search-box">
                <SearchIcon size={16} />
                <input
                  id="msg-inbox-search"
                  type="search"
                  value={inboxQuery}
                  onChange={(e) => setInboxQuery(e.target.value)}
                  placeholder="Search"
                  aria-label="Search chats or messages"
                />
                {inboxQuery && (
                  <button
                    type="button"
                    className="msg-clear-btn"
                    aria-label="Clear search"
                    onClick={() => setInboxQuery('')}
                  >
                    <CloseIcon size={12} />
                  </button>
                )}
              </div>
            </div>

            {/* FEED Notes Tray (mutual-follow friends only) */}
            {section === 'inbox' && !inboxQuery.trim() && (
              <NotesTray
                currentUser={currentUser}
                users={db.users}
                notes={notes}
                closeFriendIds={[]}
                onOpenComposer={() => setNoteComposerOpen(true)}
                onOpenMyNote={(n) => setActiveNote(n)}
                onOpenNote={(n) => setActiveNote(n)}
              />
            )}

            {/* Minimal Requests Link (shown ONLY when requests exist or inside Requests/Hidden) */}
            {section === 'inbox' && requestThreads.length > 0 && (
              <div className="msg-minimal-subrow">
                <span />
                <button
                  id="msg-tab-requests"
                  type="button"
                  className="msg-minimal-link"
                  onClick={() => setSection('requests')}
                >
                  Requests ({requestThreads.length})
                </button>
              </div>
            )}

            {section === 'hidden' && (
              <div className="msg-requests-bar">
                <button
                  id="msg-hidden-back-btn"
                  type="button"
                  className="msg-back-chip"
                  onClick={() => setSection('requests')}
                >
                  <ArrowLeftIcon size={16} />
                  <span>Back</span>
                </button>
                <span className="msg-subbar-title">Hidden Requests</span>
              </div>
            )}

            {/* Requests Action Bar: Back + Hidden Requests */}
            {section === 'requests' && (
              <div className="msg-requests-bar">
                <button
                  id="msg-requests-back-btn"
                  type="button"
                  className="msg-back-chip"
                  onClick={() => setSection('inbox')}
                >
                  <ArrowLeftIcon size={15} />
                  <span>Back</span>
                </button>
                <button
                  id="msg-hidden-requests-btn"
                  type="button"
                  className="msg-hidden-btn"
                  onClick={() => setSection('hidden')}
                >
                  <EyeOffIcon size={15} />
                  <span>Hidden Requests{hiddenThreads.length > 0 ? ` (${hiddenThreads.length})` : ''}</span>
                </button>
              </div>
            )}

            {/* Smooth-Scrolling Conversation Card List */}
            <div className="msg-list">
              {visibleThreads.length === 0 ? (
                <div className="msg-empty">
                  <div className="msg-empty-icon">
                    {section === 'requests' ? (
                      <UsersGroupIcon size={28} />
                    ) : section === 'hidden' ? (
                      <EyeOffIcon size={28} />
                    ) : (
                      <PencilSquareIcon size={26} />
                    )}
                  </div>
                  <h3>
                    {section === 'requests'
                      ? 'No Message Requests'
                      : section === 'hidden'
                      ? 'No Hidden Requests'
                      : filter !== 'all' || inboxQuery.trim()
                      ? 'No matching chats'
                      : 'Your inbox is quiet'}
                  </h3>
                  <p>
                    {section === 'requests'
                      ? 'Messages from people you don’t follow yet appear right here.'
                      : section === 'hidden'
                      ? 'Hidden requests you tuck away stay private here.'
                      : filter !== 'all' || inboxQuery.trim()
                      ? 'Try clearing your search or switching back to All.'
                      : 'Tap the compose button to start a direct chat or create a group.'}
                  </p>
                  {section === 'inbox' && filter === 'all' && !inboxQuery.trim() && (
                    <button
                      type="button"
                      className="msg-primary-btn"
                      onClick={() => setComposeView('menu')}
                    >
                      New Message
                    </button>
                  )}
                  {(filter !== 'all' || inboxQuery.trim()) && (
                    <button
                      type="button"
                      className="msg-ghost-btn"
                      onClick={() => {
                        setFilter('all');
                        setInboxQuery('');
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                visibleThreads.map((t) => {
                  const isActive = activeThread?.id === t.id && section === 'inbox';
                  const lastMsg = t.messages[t.messages.length - 1];
                  const isGroup = Boolean(t.isGroup);
                  const otherId = !isGroup
                    ? t.participantIds.find((id) => id !== currentUser.id) ?? currentUser.id
                    : '';
                  const other = !isGroup ? getUser(otherId) : undefined;
                  if (!isGroup && !other) return null;

                  const title = isGroup ? t.groupName || 'Group Chat' : other!.fullName || other!.username;
                  const callPreview = getCallLogPreview(lastMsg?.text);
                  const decodedLast = decodeDmText(lastMsg?.text);
                  const isOtherTyping = !isGroup && Boolean(typingThreadIds[t.id]);
                  const preview = isOtherTyping
                    ? 'typing…'
                    : lastMsg?.sharedPostId
                    ? decodedLast.bodyText
                      ? `Shared · ${decodedLast.bodyText}`
                      : 'Shared a post'
                    : decodedLast.isViewOnce
                    ? 'View-once photo'
                    : lastMsg?.imageSrc
                    ? 'Sent a photo'
                    : callPreview
                    ? callPreview
                    : isDmEncryptedText(decodedLast.bodyText)
                    ? decryptedMap[lastMsg!.id] || '🔒 Encrypted message'
                    : decodedLast.bodyText
                    ? decodedLast.bodyText
                    : isGroup
                    ? `${t.participantIds.length} ${t.participantIds.length === 1 ? 'member' : 'members'}${t.createdByLink ? ' · Invite link' : ''}`
                    : 'Start chatting';

                  const stackAvatars = isGroup
                    ? t.participantIds
                        .map((id) => getUser(id)?.avatar)
                        .filter((src): src is string => Boolean(src))
                        .slice(0, 2)
                    : [];

                  return (
                    <div
                      key={t.id}
                      className={`msg-card-row ${isActive ? 'is-active' : ''} ${t.unreadCount > 0 ? 'is-unread' : ''}`}
                    >
                      <button
                        type="button"
                        className="msg-card-main"
                        onClick={() => {
                          setActiveThreadId(t.id);
                          setMobileShowChat(true);
                          setReplyingTo(null);
                          setShowEmojiPicker(false);
                          setActiveActionMsgId(null);
                          navigate(`/chat/${t.id}`);
                        }}
                      >
                        {isGroup ? (
                          <div className="msg-group-avatar" aria-hidden="true">
                            {stackAvatars.length >= 2 ? (
                              <>
                                <img src={stackAvatars[0]} alt="" className="is-a" />
                                <img src={stackAvatars[1]} alt="" className="is-b" />
                              </>
                            ) : (
                              <span>{(t.groupName || 'G').slice(0, 2).toUpperCase()}</span>
                            )}
                          </div>
                        ) : (
                          <div className="msg-avatar-box">
                            <img src={other!.avatar} alt={other!.username} />
                            {settings.showActivityStatus &&
                              isUserActivelyOnline(other!.isOnline, other!.lastSeenMs) && (
                                <span className="msg-online-dot" />
                              )}
                          </div>
                        )}

                        <div className="msg-card-body">
                          <div className="msg-card-top">
                            <span className="msg-card-name">
                              <span>{title}</span>
                              {!isGroup && other!.verified && <VerifiedBadge size={13} />}
                              {isGroup && <span className="msg-group-tag">Group</span>}
                            </span>
                            <span className="msg-card-time">{lastMsg?.createdAt ?? ''}</span>
                          </div>
                          <div className="msg-card-preview-row">
                            <span className="msg-card-preview">{preview}</span>
                            {t.unreadCount > 0 && (
                              <span className="msg-unread-pill">{t.unreadCount}</span>
                            )}
                          </div>
                        </div>
                      </button>

                      {/* Request / Hidden inline actions */}
                      {section === 'requests' && !isGroup && (
                        <div className="msg-req-actions">
                          <button
                            type="button"
                            className="msg-req-accept"
                            onClick={() => {
                              void setThreadRequestState(t.id, 'accepted');
                              setSection('inbox');
                              setActiveThreadId(t.id);
                              setMobileShowChat(true);
                            }}
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            className="msg-req-hide"
                            onClick={() => void setThreadRequestState(t.id, 'hidden')}
                          >
                            Hide
                          </button>
                        </div>
                      )}

                      {section === 'hidden' && !isGroup && (
                        <div className="msg-req-actions">
                          <button
                            type="button"
                            className="msg-req-accept"
                            onClick={() => void setThreadRequestState(t.id, 'accepted')}
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            className="msg-req-hide"
                            onClick={() => void setThreadRequestState(t.id, 'clear')}
                          >
                            Unhide
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          /* ===============================================================
             COMPOSE FLOWS: Launcher | New Message | Create Group | Link Group
             =============================================================== */
          <div className="msg-compose-panel">
            {/* Launcher (2 clear options: New Message & Create a Group Chat) */}
            {composeView === 'menu' && (
              <>
                <header className="msg-compose-head">
                  <button
                    type="button"
                    className="msg-icon-btn"
                    aria-label="Back to messages"
                    onClick={resetCompose}
                  >
                    <ArrowLeftIcon size={20} />
                  </button>
                  <h2>New Messages</h2>
                  <span style={{ width: 34 }} />
                </header>

                <div className="msg-compose-scroll">
                  <button
                    id="msg-opt-new-dm"
                    type="button"
                    className="msg-choice-card"
                    onClick={() => setComposeView('new_dm')}
                  >
                    <span className="msg-choice-icon is-blue">
                      <PencilSquareIcon size={20} />
                    </span>
                    <div className="msg-choice-copy">
                      <strong>New Message</strong>
                      <small>Search anyone on Feed and start a private chat</small>
                    </div>
                  </button>

                  <button
                    id="msg-opt-create-group"
                    type="button"
                    className="msg-choice-card"
                    onClick={() => setComposeView('group')}
                  >
                    <span className="msg-choice-icon is-violet">
                      <UsersGroupIcon size={20} />
                    </span>
                    <div className="msg-choice-copy">
                      <strong>Create a Group Chat</strong>
                      <small>Add unlimited friends &amp; following, or invite via link</small>
                    </div>
                  </button>

                  <div className="msg-section-cap">Quick Suggestions</div>
                  <div className="msg-suggestions">
                    {dmDirectory.slice(0, 6).map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        className="msg-user-row"
                        onClick={() => {
                          startOrOpenThread(u.id);
                          setSection('inbox');
                          resetCompose();
                          setMobileShowChat(true);
                        }}
                      >
                        <img src={u.avatar} alt={u.username} />
                        <div>
                          <strong>
                            <span>{u.fullName}</span>
                            {u.verified && <VerifiedBadge size={12} />}
                          </strong>
                          <small>@{u.username}</small>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* New Message — Search ANY user on the platform + Suggestions */}
            {composeView === 'new_dm' && (
              <>
                <header className="msg-compose-head">
                  <button
                    type="button"
                    className="msg-icon-btn"
                    aria-label="Back"
                    onClick={() => {
                      setDmSearch('');
                      setComposeView('menu');
                    }}
                  >
                    <ArrowLeftIcon size={20} />
                  </button>
                  <h2>New Message</h2>
                  <span style={{ width: 34 }} />
                </header>

                <div className="msg-search-wrap">
                  <div className="msg-search-box is-to">
                    <span className="msg-to-label">To</span>
                    <input
                      id="msg-new-dm-search"
                      type="search"
                      autoFocus
                      value={dmSearch}
                      onChange={(e) => setDmSearch(e.target.value)}
                      placeholder="Search anyone on Feed…"
                    />
                    {dmSearch && (
                      <button
                        type="button"
                        className="msg-clear-btn"
                        aria-label="Clear"
                        onClick={() => setDmSearch('')}
                      >
                        <CloseIcon size={12} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="msg-compose-scroll">
                  <button
                    type="button"
                    className="msg-link-shortcut"
                    onClick={() => setComposeView('group')}
                  >
                    <span className="msg-shortcut-icon">
                      <UsersGroupIcon size={18} />
                    </span>
                    <span>Create a Group Chat</span>
                    <span className="msg-chevron">›</span>
                  </button>

                  <div className="msg-section-cap">
                    {dmSearch.trim() ? 'Results' : 'Suggestions'}
                  </div>

                  {dmDirectory.length === 0 ? (
                    <div className="msg-empty is-compact">
                      <p>No users matched “{dmSearch}”.</p>
                    </div>
                  ) : (
                    <div className="msg-suggestions">
                      {dmDirectory.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          className="msg-user-row"
                          onClick={() => {
                            startOrOpenThread(u.id);
                            setSection('inbox');
                            resetCompose();
                            setMobileShowChat(true);
                          }}
                        >
                          <img src={u.avatar} alt={u.username} />
                          <div>
                            <strong>
                              <span>{u.fullName}</span>
                              {u.verified && <VerifiedBadge size={12} />}
                            </strong>
                            <small>@{u.username}</small>
                          </div>
                          {currentUser.followingIds.includes(u.id) && (
                            <span className="msg-rel-tag">Following</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Create a Group Chat (Unlimited Friends/Following + Create with a Link) */}
            {composeView === 'group' && (
              <>
                <header className="msg-compose-head">
                  <button
                    type="button"
                    className="msg-icon-btn"
                    aria-label="Back"
                    onClick={() => setComposeView('menu')}
                  >
                    <ArrowLeftIcon size={20} />
                  </button>
                  <input
                    id="msg-group-name-input"
                    type="text"
                    maxLength={80}
                    className="msg-inline-title-input"
                    placeholder="+ Add group name"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                  />
                  <button
                    id="msg-group-create-btn"
                    type="button"
                    className="msg-done-btn"
                    disabled={selectedMemberIds.length === 0 || creatingGroup}
                    onClick={() => void handleCreateSelectedGroup()}
                  >
                    {creatingGroup ? '…' : 'Create'}
                  </button>
                </header>

                <div className="msg-search-wrap">
                  <div className="msg-search-box is-to">
                    <span className="msg-to-label">To</span>
                    <input
                      id="msg-group-search"
                      type="search"
                      value={groupSearch}
                      onChange={(e) => setGroupSearch(e.target.value)}
                      placeholder="Search friends & following…"
                    />
                  </div>
                </div>

                {selectedMemberIds.length > 0 && (
                  <div className="msg-chip-bar no-scrollbar">
                    {selectedMemberIds.map((uid) => {
                      const u = getUser(uid);
                      if (!u) return null;
                      return (
                        <button
                          key={uid}
                          type="button"
                          className="msg-member-chip"
                          onClick={() => toggleGroupMember(uid)}
                        >
                          <img src={u.avatar} alt="" />
                          <span>{u.fullName.split(' ')[0]}</span>
                          <CloseIcon size={11} />
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="msg-compose-scroll">
                  <button
                    id="msg-create-with-link-btn"
                    type="button"
                    className="msg-link-shortcut is-highlighted"
                    onClick={() => setComposeView('group_link')}
                  >
                    <span className="msg-shortcut-icon is-link">
                      <LinkChainIcon size={18} />
                    </span>
                    <div className="msg-shortcut-copy">
                      <strong>Create with a Link</strong>
                      <small>Create a named group anyone can join via link</small>
                    </div>
                    <span className="msg-chevron">›</span>
                  </button>

                  <div className="msg-section-cap">
                    <span>Friends &amp; Following</span>
                    <span className="msg-cap-count">
                      {selectedMemberIds.length} selected
                    </span>
                  </div>

                  {eligibleGroupUsers.length === 0 ? (
                    <div className="msg-empty is-compact">
                      <p>
                        {groupSearch.trim()
                          ? `No friends or following matched “${groupSearch}”.`
                          : 'Group chats can only include friends or people you follow. Follow people on Explore or use Create with a Link above.'}
                      </p>
                      {!groupSearch.trim() && (
                        <button
                          type="button"
                          className="msg-ghost-btn"
                          onClick={() => setRoute('explore')}
                        >
                          Find people
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="msg-suggestions">
                      {eligibleGroupUsers.map((u) => {
                        const checked = selectedMemberIds.includes(u.id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            className={`msg-user-row ${checked ? 'is-selected' : ''}`}
                            onClick={() => toggleGroupMember(u.id)}
                          >
                            <img src={u.avatar} alt={u.username} />
                            <div>
                              <strong>
                                <span>{u.fullName}</span>
                                {u.verified && <VerifiedBadge size={12} />}
                              </strong>
                              <small>@{u.username}</small>
                            </div>
                            <span className={`msg-checkbox ${checked ? 'is-checked' : ''}`}>
                              {checked && <CheckIcon size={12} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Create Group with a Link (Enter Group Name -> Create) */}
            {composeView === 'group_link' && (
              <form className="msg-link-form" onSubmit={(e) => void handleCreateLinkGroup(e)}>
                <header className="msg-compose-head">
                  <button
                    type="button"
                    className="msg-icon-btn"
                    aria-label="Back"
                    onClick={() => setComposeView('group')}
                  >
                    <ArrowLeftIcon size={20} />
                  </button>
                  <h2>New Group Chat</h2>
                  <button
                    id="msg-link-group-submit"
                    type="submit"
                    className="msg-done-btn"
                    disabled={!linkGroupName.trim() || creatingGroup}
                  >
                    {creatingGroup ? '…' : 'Create'}
                  </button>
                </header>

                <div className="msg-link-form-body">
                  <div className="msg-link-field">
                    <label htmlFor="msg-link-group-name">Group name</label>
                    <input
                      id="msg-link-group-name"
                      type="text"
                      maxLength={80}
                      autoFocus
                      placeholder="Enter group name…"
                      value={linkGroupName}
                      onChange={(e) => setLinkGroupName(e.target.value)}
                    />
                  </div>
                  <p className="msg-link-note">
                    Anyone with the invite link can view the group name and join this conversation live.
                    You can share the link right from the group chat details.
                  </p>
                  <button
                    type="submit"
                    className="msg-primary-btn msg-primary-btn--wide"
                    disabled={!linkGroupName.trim() || creatingGroup}
                  >
                    {creatingGroup ? 'Creating…' : 'Create Group'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </aside>

      {/* =================================================================
          RIGHT PANE: Live 1:1 DM or Group Conversation Stage
          ================================================================= */}
      <section className={`msg-stage ${!mobileShowChat ? 'is-hidden-mobile' : ''}`}>
        {activeThread && (activeThread.isGroup || peer) ? (
          <>
            <header className="msg-stage-head">
              <div className="msg-stage-user">
                <button
                  type="button"
                  className="msg-stage-back"
                  aria-label="Back to messages"
                  onClick={() => {
                    setMobileShowChat(false);
                    navigate('/chat');
                  }}
                >
                  <ArrowLeftIcon size={20} />
                </button>

                {activeThread.isGroup ? (
                  <button
                    type="button"
                    className="msg-stage-identity"
                    onClick={() => setShowDetails((v) => !v)}
                  >
                    <span className="msg-group-avatar is-sm">
                      {groupMembers.length >= 2 ? (
                        <>
                          <img src={groupMembers[0].avatar} alt="" className="is-a" />
                          <img src={groupMembers[1].avatar} alt="" className="is-b" />
                        </>
                      ) : (
                        <span>{(activeThread.groupName || 'G').slice(0, 2).toUpperCase()}</span>
                      )}
                    </span>
                    <span className="msg-stage-names">
                      <strong>{activeTitle}</strong>
                      <small>{activeMemberSubtitle}</small>
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="msg-stage-identity"
                    onClick={() => openProfile(peer!.id)}
                  >
                    <span className="msg-avatar-box is-sm">
                      <img src={peer!.avatar} alt={peer!.username} />
                      {isUserActivelyOnline(peer!.isOnline, peer!.lastSeenMs) && (
                        <span className="msg-online-dot" />
                      )}
                    </span>
                    <span className="msg-stage-names">
                      <strong>
                        <span>{peer!.fullName}</span>
                        {peer!.verified && <VerifiedBadge size={13} />}
                      </strong>
                      <small>{activeMemberSubtitle}</small>
                    </span>
                  </button>
                )}
              </div>

              <div className="msg-stage-actions">
                {!activeThread.isGroup && peer && (
                  <>
                    <button
                      id="dm-video-call-btn"
                      type="button"
                      className="msg-call-btn"
                      aria-label={`Start encrypted HD video call with ${peer.fullName}`}
                      title="HD Video Call (End-to-end encrypted)"
                      onClick={() => void startCall(peer, 'video')}
                    >
                      <VideoCallIcon size={18} />
                    </button>
                    <button
                      id="dm-audio-call-btn"
                      type="button"
                      className="msg-call-btn"
                      aria-label={`Start encrypted HD voice call with ${peer.fullName}`}
                      title="HD Voice Call (End-to-end encrypted)"
                      onClick={() => void startCall(peer, 'audio')}
                    >
                      <PhoneCallIcon size={17} />
                    </button>
                  </>
                )}
                {activeThread.isGroup && activeThread.createdByLink && (
                  <button
                    type="button"
                    className="msg-pill-action msg-pill-action--desk"
                    onClick={() => handleCopyGroupInvite(activeThread)}
                  >
                    <LinkChainIcon size={14} />
                    <span>Invite link</span>
                  </button>
                )}
                <button
                  type="button"
                  className="msg-icon-btn msg-icon-btn--ring"
                  aria-label="Conversation options"
                  onClick={() => setShowDetails((v) => !v)}
                >
                  <MoreDotsIcon size={18} />
                </button>
              </div>
            </header>

            {showDetails && (
              <div className="msg-details-bar">
                {activeThread.isGroup ? (
                  <div className="msg-details-group">
                    <div className="msg-details-row">
                      <strong>Members ({groupMembers.length})</strong>
                      <div style={{ display: 'flex', gap: 10 }}>
                        {isGroupAdmin && (
                          <button
                            type="button"
                            className="msg-link-btn"
                            onClick={() => {
                              setEditGroupName(activeThread.groupName || '');
                              setEditGroupOpen(true);
                            }}
                          >
                            Edit
                          </button>
                        )}
                        {isGroupAdmin && (
                          <button
                            type="button"
                            className="msg-link-btn"
                            onClick={() => {
                              setAddMemberIds([]);
                              setAddMemberSearch('');
                              setAddMembersOpen(true);
                            }}
                          >
                            Add
                          </button>
                        )}
                        {activeThread.createdByLink && (
                          <button
                            type="button"
                            className="msg-link-btn"
                            onClick={() => handleCopyGroupInvite(activeThread)}
                          >
                            Copy link
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="msg-member-list">
                      {groupMembers.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className="msg-member-pill"
                          onClick={() => openProfile(m.id)}
                        >
                          <img src={m.avatar} alt="" />
                          <span>@{m.username}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
                    <div className="msg-details-row">
                      <span>@{peer!.username}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`up-e2ee-chip ${dmE2eeEnabled ? 'is-on' : ''}`}
                          onClick={() => void handleEnableE2eeToggle()}
                        >
                          <LockShieldIcon size={12} />
                          <span>{dmAesKey ? 'E2EE On' : dmE2eeEnabled ? 'E2EE Waiting' : 'Encrypt Chat'}</span>
                        </button>
                        {dmSafetyCode && (
                          <button
                            type="button"
                            className="msg-link-btn"
                            onClick={() => setDmSecurityOpen(true)}
                          >
                            Verify key
                          </button>
                        )}
                        {activeThread.requestState === 'request' && (
                          <button
                            type="button"
                            className="msg-req-accept"
                            onClick={() => void setThreadRequestState(activeThread.id, 'accepted')}
                          >
                            Move to Inbox
                          </button>
                        )}
                        <button
                          type="button"
                          className="msg-link-btn"
                          onClick={() => openProfile(peer!.id)}
                        >
                          View profile
                        </button>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 12 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--ig-text-secondary)', marginRight: 4 }}>
                        <TimerIcon size={13} />
                        <span>Disappearing:</span>
                      </span>
                      {DISAPPEAR_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className={`up-e2ee-chip ${disappearTimer === opt.value ? 'is-on' : ''}`}
                          onClick={() => handleSetDisappearTimer(opt.value)}
                        >
                          {opt.short}
                        </button>
                      ))}
                      <button
                        type="button"
                        className={`up-e2ee-chip ${screenshotPrivacy ? 'is-on' : ''}`}
                        onClick={() => {
                          const next = !screenshotPrivacy;
                          setScreenshotPrivacy(next);
                          try {
                            localStorage.setItem('feed_dm_ss_privacy_v1', next ? '1' : '0');
                          } catch {
                            // ignore
                          }
                          showToast(next ? 'Screenshot privacy on (blur shield + alerts)' : 'Screenshot privacy off');
                        }}
                      >
                        <LockShieldIcon size={11} />
                        <span>{screenshotPrivacy ? 'Privacy Shield On' : 'Privacy Shield Off'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Chat Message Scroll Area */}
            <div
              ref={chatScrollRef}
              className="msg-thread-scroll"
              onScroll={handleChatScroll}
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('button, a, input, textarea, .msg-bubble, .msg-bubble-wrap, .msg-quote-ref, .msg-shared-card')) {
                  inputRef.current?.blur();
                }
              }}
            >
              <div className="msg-thread-intro">
                {activeThread.isGroup ? (
                  <>
                    <div className="msg-group-avatar is-lg">
                      {groupMembers.length >= 2 ? (
                        <>
                          <img src={groupMembers[0].avatar} alt="" className="is-a" />
                          <img src={groupMembers[1].avatar} alt="" className="is-b" />
                        </>
                      ) : (
                        <span>{(activeThread.groupName || 'G').slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <h3>{activeTitle}</h3>
                    <div className="msg-intro-actions">
                      <button
                        id="msg-group-edit-btn"
                        type="button"
                        className="msg-intro-act"
                        disabled={!isGroupAdmin}
                        onClick={() => {
                          setEditGroupName(activeThread.groupName || '');
                          setEditGroupOpen(true);
                        }}
                      >
                        <span className="msg-intro-act-icon">
                          <PencilSquareIcon size={20} />
                        </span>
                        <span>Edit</span>
                      </button>

                      <button
                        id="msg-group-add-btn"
                        type="button"
                        className="msg-intro-act"
                        disabled={!isGroupAdmin}
                        onClick={() => {
                          setAddMemberIds([]);
                          setAddMemberSearch('');
                          setAddMembersOpen(true);
                        }}
                      >
                        <span className="msg-intro-act-icon">
                          <UserPlusIcon size={20} />
                        </span>
                        <span>Add</span>
                      </button>

                      <button
                        id="msg-group-copy-btn"
                        type="button"
                        className="msg-intro-act"
                        onClick={() => handleCopyGroupInvite(activeThread)}
                      >
                        <span className="msg-intro-act-icon">
                          <LinkChainIcon size={20} />
                        </span>
                        <span>Copy</span>
                      </button>
                    </div>
                    <p className="msg-intro-system">You created the group chat.</p>
                  </>
                ) : (
                  <>
                    <img src={peer!.avatar} alt={peer!.username} className="msg-intro-avatar" />
                    <h3>{peer!.fullName}</h3>
                    <p>@{peer!.username} · Feed</p>
                    <p style={{ display: 'inline-flex', alignItems: 'center', color: '#00a884', marginTop: -2 }} aria-hidden="true">
                      <LockShieldIcon size={13} />
                    </p>
                    <button
                      type="button"
                      className="msg-ghost-btn"
                      onClick={() => openProfile(peer!.id)}
                    >
                      View profile
                    </button>
                  </>
                )}
              </div>

              {activeThread.messages.map((m) => {
                const isMe = m.senderId === currentUser.id;
                const sender = getUser(m.senderId);
                const sharedPost = m.sharedPostId
                  ? db.posts.find((p) => p.id === m.sharedPostId)
                  : undefined;
                const sharedAuthor = sharedPost ? getUser(sharedPost.userId) : undefined;
                const showReceipt = isMe && m.id === lastMyMessageId;
                const toolsOpen = activeActionMsgId === m.id;
                const callLog = parseCallLog(m.text);
                const decoded = decodeDmText(m.text);
                const isEncrypted = isDmEncryptedText(decoded.bodyText);
                const displayText = isEncrypted
                  ? decryptedMap[m.id] ?? '🔒 Encrypted message (open on paired device)'
                  : decoded.bodyText;
                const voOpened = Boolean(decoded.isViewOnce && (isMe ? false : openedViewOnceIds.has(m.id)));
                const timerBadge = decoded.expiresAtMs ? formatTimeRemaining(decoded.expiresAtMs) : null;

                return (
                  <div
                    key={m.id}
                    id={`msg-item-${m.id}`}
                    className={`msg-bubble-group ${flashMsgId === m.id ? 'is-flash' : ''}`}
                  >
                    {activeThread.isGroup && !isMe && sender && (
                      <span className="msg-sender-label">{sender.fullName}</span>
                    )}
                    <div className={`msg-bubble-row ${isMe ? 'is-me' : ''} ${toolsOpen ? 'is-open' : ''}`}>
                      {!isMe && sender && (
                        <img src={sender.avatar} alt={sender.username} className="msg-bubble-avatar" />
                      )}

                      <div className={`msg-bubble-stack ${isMe ? 'is-me' : ''}`}>
                        {callLog ? (
                          <button
                            type="button"
                            className={`msg-call-log-card ${
                              callLog.status === 'missed' || callLog.status === 'declined' || callLog.status === 'busy'
                                ? 'is-missed'
                                : ''
                            }`}
                            onClick={() => {
                              if (peer) void startCall(peer, callLog.callType);
                            }}
                          >
                            <span className="msg-call-log-icon">
                              {callLog.callType === 'video' ? (
                                <VideoCallIcon size={18} filled />
                              ) : (
                                <PhoneCallIcon size={17} filled />
                              )}
                            </span>
                            <span className="msg-call-log-body">
                              <strong>
                                {callLog.callType === 'video' ? 'Video call' : 'Voice call'}
                              </strong>
                              <small>
                                {callLog.e2ee && <LockShieldIcon size={10} />}
                                <span>
                                  {callLog.status === 'missed'
                                    ? isMe
                                      ? 'No answer · Tap to call back'
                                      : 'Missed · Tap to call back'
                                    : callLog.status === 'declined'
                                    ? 'Declined · Tap to call back'
                                    : callLog.status === 'busy'
                                    ? 'Busy · Tap to try again'
                                    : callLog.durationSec > 0
                                    ? `${formatCallDuration(callLog.durationSec)} · HD`
                                    : 'Completed'}
                                </span>
                              </small>
                            </span>
                          </button>
                        ) : sharedPost && sharedAuthor ? (
                          <div className="msg-shared-wrap">
                            <button
                              type="button"
                              className="msg-shared-card"
                              onClick={() => setModal({ type: 'post', postId: sharedPost.id })}
                            >
                              <div className="msg-shared-head">
                                <img src={sharedAuthor.avatar} alt="" />
                                <span>{sharedAuthor.username}</span>
                              </div>
                              {sharedPost.media[0] && (
                                <img src={sharedPost.media[0].src} alt="" className="msg-shared-img" />
                              )}
                              {sharedPost.caption && extractSongFromCaption(sharedPost.caption).text && (
                                <p className="msg-shared-cap">
                                  {extractSongFromCaption(sharedPost.caption).text.slice(0, 72)}
                                </p>
                              )}
                            </button>
                            {displayText && (
                              <div className={`msg-bubble ${isMe ? 'is-me' : ''}`}>{displayText}</div>
                            )}
                          </div>
                        ) : m.imageSrc && decoded.isViewOnce ? (
                          <button
                            type="button"
                            className={`up-vo-card ${voOpened ? 'is-opened' : ''}`}
                            disabled={voOpened}
                            onClick={() => {
                              if (voOpened) return;
                              if (isMe) {
                                setActiveViewOnce({ msgId: m.id, src: m.imageSrc! });
                                return;
                              }
                              markViewOnceOpenedLocal(currentUser.id, m.id);
                              setOpenedViewOnceIds((prev) => new Set(prev).add(m.id));
                              setActiveViewOnce({ msgId: m.id, src: m.imageSrc! });
                            }}
                          >
                            <span className="up-vo-badge">1</span>
                            <span>{voOpened ? 'Opened' : isMe ? 'View-once photo sent' : 'Tap to view photo'}</span>
                          </button>
                        ) : m.imageSrc ? (
                          <img src={m.imageSrc} alt="Shared photo" className="msg-photo-bubble" />
                        ) : (
                          <div
                            className={`msg-bubble ${isMe ? 'is-me' : ''}`}
                            onClick={() => setActiveActionMsgId((prev) => (prev === m.id ? null : m.id))}
                            onDoubleClick={() => void toggleMessageReaction(activeThread.id, m.id, '❤️')}
                          >
                            {decoded.replyTo && (
                              <button
                                type="button"
                                className="up-quote-chip"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  jumpToMessage(decoded.replyTo!.id);
                                }}
                              >
                                <strong>{decoded.replyTo.sender}</strong>
                                <span>{decoded.replyTo.text}</span>
                              </button>
                            )}
                            {displayText}
                          </div>
                        )}

                        {m.reaction && !callLog && (
                          <button
                            type="button"
                            className="msg-reaction-pill"
                            onClick={() => void toggleMessageReaction(activeThread.id, m.id, m.reaction!)}
                          >
                            {m.reaction}
                          </button>
                        )}
                      </div>

                      {!callLog && (
                        <div className="msg-tools">
                          {DM_REACTIONS.slice(0, 3).map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => {
                                void toggleMessageReaction(activeThread.id, m.id, em);
                                setActiveActionMsgId(null);
                              }}
                            >
                              {em}
                            </button>
                          ))}
                          {displayText && !decoded.isViewOnce && (
                            <button
                              type="button"
                              aria-label="Reply"
                              onClick={() => {
                                setReplyingTo({
                                  id: m.id,
                                  text: displayText,
                                  sender: isMe ? 'You' : sender?.username || 'member',
                                });
                                setActiveActionMsgId(null);
                                inputRef.current?.focus();
                              }}
                            >
                              <ReplyIcon size={13} />
                            </button>
                          )}
                          {displayText && !decoded.isViewOnce && (
                            <button
                              type="button"
                              aria-label="Copy"
                              onClick={() => {
                                navigator.clipboard?.writeText(displayText).catch(() => {});
                                showToast('Copied');
                                setActiveActionMsgId(null);
                              }}
                            >
                              <CopyIcon size={13} />
                            </button>
                          )}
                          {(isMe || activeThread.groupAdminId === currentUser.id) && (
                            <button
                              type="button"
                              aria-label="Unsend"
                              onClick={() => {
                                void deleteMessage(m.id);
                                setActiveActionMsgId(null);
                              }}
                            >
                              <TrashIcon size={13} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className={`msg-meta ${isMe ? 'is-me' : ''}`}>
                      {isEncrypted && (
                        <span title="End-to-end encrypted" style={{ display: 'inline-flex', alignItems: 'center', color: '#00a884' }}>
                          <LockShieldIcon size={10} />
                        </span>
                      )}
                      {timerBadge && (
                        <span className="up-timer-chip" title="Disappearing message">
                          <TimerIcon size={10} />
                          {timerBadge}
                        </span>
                      )}
                      <span>{m.createdAt}</span>
                      {showReceipt && <span>· {m.seen ? 'Seen' : 'Sent'}</span>}
                    </div>
                  </div>
                );
              })}

              {peerIsTyping && peer && (
                <div className="up-typing-row" aria-live="polite" aria-label={`${peer.username} is typing`}>
                  <img src={peer.avatar} alt="" className="msg-bubble-avatar" />
                  <div className="up-typing-bubble">
                    <span className="up-typing-dot" />
                    <span className="up-typing-dot" />
                    <span className="up-typing-dot" />
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {replyingTo && (
              <div className="msg-reply-bar">
                <span>
                  Replying to <strong>{replyingTo.sender}</strong>: {replyingTo.text.slice(0, 56)}
                </span>
                <button type="button" onClick={() => setReplyingTo(null)}>
                  <CloseIcon size={14} />
                </button>
              </div>
            )}

            {/* Scroll-to-top & Scroll-to-bottom floating controls */}
            {showScrollTop && (
              <button
                type="button"
                className="msg-scroll-top-btn"
                aria-label="Scroll to top of chat"
                onClick={scrollToTop}
              >
                <ChevronIcon dir="up" size={20} />
              </button>
            )}
            {showScrollBottom && (
              <button
                type="button"
                className="msg-scroll-bottom-btn"
                aria-label="Scroll to latest message"
                onClick={scrollToBottom}
              >
                <ChevronIcon dir="down" size={20} />
              </button>
            )}

            {showEmojiPicker && (
              <div className="msg-sticker-tray">
                <div className="msg-emoji-row">
                  {DM_QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        setDraft((d) => d + em);
                        inputRef.current?.focus();
                      }}
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <div className="msg-sticker-grid">
                  {DM_QUICK_STICKERS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      className="msg-sticker-chip"
                      onClick={() => void handleSendSticker(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form className="msg-composer" onSubmit={(e) => void handleSend(e)}>
              <div className="msg-composer-row">
                {/* Circular + Attach Button & Popup Menu */}
                <div className="msg-attach-anchor" ref={attachRef}>
                  {attachMenuOpen && (
                    <div className="msg-attach-menu" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        className="msg-attach-item"
                        onClick={() => {
                          setAttachMenuOpen(false);
                          fileInputRef.current?.click();
                        }}
                      >
                        <span>Media</span>
                        <GalleryIcon size={20} />
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        className="msg-attach-item"
                        onClick={() => {
                          setAttachMenuOpen(false);
                          setGifOpen(true);
                        }}
                      >
                        <span>GIFs</span>
                        <GifBadgeIcon size={21} />
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        className="msg-attach-item"
                        onClick={() => {
                          setAttachMenuOpen(false);
                          cameraInputRef.current?.click();
                        }}
                      >
                        <span>Camera</span>
                        <CameraIcon size={20} />
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        className="msg-attach-item"
                        onClick={() => {
                          setAttachMenuOpen(false);
                          setShowEmojiPicker((v) => !v);
                        }}
                      >
                        <span>Stickers</span>
                        <EmojiSmileIcon size={20} />
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        className="msg-attach-item"
                        onClick={() => {
                          setAttachMenuOpen(false);
                          setViewOnceMode((v) => !v);
                          showToast(!viewOnceMode ? 'Next photo will be View-Once' : 'View-once turned off');
                        }}
                      >
                        <span>{viewOnceMode ? 'View-once: ON' : 'View-once photo'}</span>
                        <span className={`up-viewonce-toggle ${viewOnceMode ? 'is-on' : ''}`}>1</span>
                      </button>
                    </div>
                  )}

                  <button
                    id="dm-attach-btn"
                    type="button"
                    className={`msg-attach-btn ${attachMenuOpen ? 'is-open' : ''}`}
                    aria-label={attachMenuOpen ? 'Close attachments' : 'Add attachment'}
                    aria-expanded={attachMenuOpen}
                    onClick={() => {
                      setAttachMenuOpen((v) => !v);
                      setShowEmojiPicker(false);
                    }}
                  >
                    <PlusIcon size={22} />
                  </button>
                </div>

                {/* Attachable Full-Width Pill Input */}
                <div className="msg-composer-box up-ac-anchor">
                  <SmartAutocomplete
                    value={draft}
                    users={db.users}
                    hashtags={allHashtags}
                    onSelect={(next) => {
                      setDraft(next);
                      inputRef.current?.focus();
                    }}
                    position="above"
                  />
                  <input
                    ref={inputRef}
                    id="dm-message-input"
                    type="text"
                    placeholder={
                      uploadingPhoto
                        ? 'Uploading media…'
                        : dmE2eeEnabled && dmAesKey
                        ? '🔒 Encrypted message…'
                        : 'Message…'
                    }
                    value={draft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft(val);
                      if (activeThread && !activeThread.isGroup && peer && val.trim().length > 0) {
                        sendTypingPulse(peer.id, activeThread.id, true);
                      }
                    }}
                    disabled={uploadingPhoto}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/*"
                    style={{ display: 'none' }}
                    onChange={(e) => void handlePhotoPick(e)}
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    style={{ display: 'none' }}
                    onChange={(e) => void handlePhotoPick(e)}
                  />
                  {draft.trim() ? (
                    <button
                      id="dm-send-btn"
                      type="submit"
                      className={`msg-send-pill is-plane ${sendFlying ? 'is-flying' : ''}`}
                      aria-label="Send message"
                      disabled={sending}
                      onPointerDown={(e) => e.preventDefault()}
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      <ShareArrowIcon size={17} />
                    </button>
                  ) : (
                    <div className="msg-composer-icons">
                      <button
                        type="button"
                        className="msg-icon-btn"
                        aria-label="Send media"
                        disabled={uploadingPhoto}
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <GalleryIcon size={20} />
                      </button>
                      <button
                        type="button"
                        className={`msg-icon-btn ${showEmojiPicker ? 'is-active' : ''}`}
                        aria-label="Stickers and GIFs"
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setGifOpen(true);
                          setAttachMenuOpen(false);
                        }}
                      >
                        <GifBadgeIcon size={21} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </form>
          </>
        ) : (
          <div className="msg-stage-empty">
            <div className="msg-empty-icon is-lg">
              <PencilSquareIcon size={30} />
            </div>
            <h3>Your Messages</h3>
            <p>Pick a conversation, check message requests, or start a new chat or group.</p>
            <button
              type="button"
              className="msg-primary-btn"
              onClick={() => {
                setComposeView('menu');
                setMobileShowChat(false);
              }}
            >
              New Message
            </button>
          </div>
        )}
      </section>

      {/* =================================================================
          Edit Group Name Modal
          ================================================================= */}
      {editGroupOpen && activeThread?.isGroup && (
        <div
          className="msg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="msg-edit-group-title"
          onClick={() => setEditGroupOpen(false)}
        >
          <form
            className="msg-notif-card msg-edit-card"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleRenameGroupSubmit(e)}
          >
            <h3 id="msg-edit-group-title">Edit Group Name</h3>
            <div className="msg-link-field" style={{ width: '100%', textAlign: 'left' }}>
              <label htmlFor="msg-edit-group-input">Group name</label>
              <input
                id="msg-edit-group-input"
                type="text"
                maxLength={80}
                autoFocus
                value={editGroupName}
                onChange={(e) => setEditGroupName(e.target.value)}
                placeholder="Enter group name…"
              />
            </div>
            <div className="msg-notif-actions">
              <button
                type="submit"
                className="msg-primary-btn msg-primary-btn--wide"
                disabled={!editGroupName.trim() || savingGroupEdit}
              >
                {savingGroupEdit ? 'Saving…' : 'Save Name'}
              </button>
              <button
                type="button"
                className="msg-ghost-btn msg-primary-btn--wide"
                onClick={() => setEditGroupOpen(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================
          Add Group Members Modal (Friends & Following only)
          ================================================================= */}
      {addMembersOpen && activeThread?.isGroup && (
        <div
          className="msg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="msg-add-members-title"
          onClick={() => setAddMembersOpen(false)}
        >
          <div className="msg-notif-card msg-add-card" onClick={(e) => e.stopPropagation()}>
            <h3 id="msg-add-members-title">Add Members</h3>
            <p style={{ margin: 0 }}>Choose from friends &amp; people you follow.</p>
            <div className="msg-search-box" style={{ width: '100%' }}>
              <SearchIcon size={15} />
              <input
                type="search"
                value={addMemberSearch}
                onChange={(e) => setAddMemberSearch(e.target.value)}
                placeholder="Search friends & following…"
              />
            </div>
            <div className="msg-add-list">
              {addableFriends.length === 0 ? (
                <div className="msg-empty is-compact">
                  <p>Everyone you follow is already in this group.</p>
                </div>
              ) : (
                addableFriends.map((u) => {
                  const checked = addMemberIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      className={`msg-user-row ${checked ? 'is-selected' : ''}`}
                      onClick={() =>
                        setAddMemberIds((prev) =>
                          prev.includes(u.id) ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                        )
                      }
                    >
                      <img src={u.avatar} alt={u.username} />
                      <div>
                        <strong>
                          <span>{u.fullName}</span>
                          {u.verified && <VerifiedBadge size={12} />}
                        </strong>
                        <small>@{u.username}</small>
                      </div>
                      <span className={`msg-checkbox ${checked ? 'is-checked' : ''}`}>
                        {checked && <CheckIcon size={13} />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
            <div className="msg-notif-actions">
              <button
                type="button"
                className="msg-primary-btn msg-primary-btn--wide"
                disabled={addMemberIds.length === 0 || savingGroupEdit}
                onClick={() => void handleAddMembersSubmit()}
              >
                {savingGroupEdit
                  ? 'Adding…'
                  : addMemberIds.length > 0
                  ? `Add ${addMemberIds.length} ${addMemberIds.length === 1 ? 'Member' : 'Members'}`
                  : 'Select Members'}
              </button>
              <button
                type="button"
                className="msg-ghost-btn msg-primary-btn--wide"
                onClick={() => setAddMembersOpen(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          "Never Miss a Message" Browser Notifications Prompt Modal
          ================================================================= */}
      {notifPromptOpen && (
        <div
          className="msg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="msg-notif-title"
          onClick={() => setNotifPromptOpen(false)}
        >
          <div className="msg-notif-card" onClick={(e) => e.stopPropagation()}>
            <div className="msg-notif-badge">
              {notificationsMuted ? <BellOffIcon size={26} /> : <BellIcon size={26} />}
            </div>
            <h3 id="msg-notif-title">Never Miss a Message</h3>
            <p>
              {notifPermission === 'denied'
                ? 'Notifications are currently blocked by Chrome. Enable them in your site settings to get instant alerts.'
                : notifPermission === 'granted' && !dmMuted
                ? 'Chrome notifications are active for incoming direct and group messages.'
                : 'Get notified right away in Chrome when someone messages you or invites you to a group.'}
            </p>

            <div className="msg-notif-actions">
              {notifPermission === 'granted' && !dmMuted ? (
                <button
                  id="msg-notif-mute-confirm"
                  type="button"
                  className="msg-primary-btn msg-primary-btn--wide"
                  onClick={() => {
                    setDmMuted(true);
                    showToast('Message notifications muted');
                    setNotifPromptOpen(false);
                  }}
                >
                  Mute Notifications
                </button>
              ) : (
                <button
                  id="msg-notif-enable-btn"
                  type="button"
                  className="msg-primary-btn msg-primary-btn--wide"
                  onClick={() => void handleTurnOnNotifications()}
                >
                  Turn On Notifications
                </button>
              )}
              <button
                type="button"
                className="msg-ghost-btn msg-primary-btn--wide"
                onClick={() => setNotifPromptOpen(false)}
              >
                Not now
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Full-Screen View-Once Photo Viewer */}
      {activeViewOnce && (
        <div
          className="up-vo-modal"
          role="dialog"
          aria-modal="true"
          aria-label="View-once photo"
          onClick={() => setActiveViewOnce(null)}
        >
          <span className="up-vo-pill">View-once photo · Tap anywhere to close</span>
          <img
            src={activeViewOnce.src}
            alt="View-once photo"
            onContextMenu={(e) => e.preventDefault()}
          />
          <button
            type="button"
            className="msg-ghost-btn"
            style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }}
            onClick={() => setActiveViewOnce(null)}
          >
            Close
          </button>
        </div>
      )}

      {/* E2EE Private Chat Safety Code Verification Sheet */}
      {dmSecurityOpen && peer && dmSafetyCode && (
        <div
          className="msg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Chat encryption verification"
          onClick={() => setDmSecurityOpen(false)}
        >
          <div className="msg-notif-card" onClick={(e) => e.stopPropagation()}>
            <div className="msg-notif-badge" style={{ color: '#00a884', background: 'rgba(0,168,132,0.14)' }}>
              <LockShieldIcon size={26} />
            </div>
            <h3>End-to-End Encrypted</h3>
            <p>
              Messages sent with <strong>{peer.fullName}</strong> while E2EE is ON are encrypted on your
              device with ECDH P-256 + AES-256-GCM.
            </p>
            <div
              style={{
                width: '100%',
                padding: '12px 14px',
                borderRadius: 12,
                background: 'var(--ig-bg-secondary)',
                border: '1px solid var(--ig-border)',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontWeight: 700,
                fontSize: 15,
                letterSpacing: '0.08em',
              }}
            >
              {dmSafetyCode}
            </div>
            <p style={{ fontSize: 12 }}>
              Compare this 20-digit code with @{peer.username} to verify your encryption keys match.
            </p>
            <button
              type="button"
              className="msg-primary-btn msg-primary-btn--wide"
              onClick={() => setDmSecurityOpen(false)}
            >
              Done
            </button>
          </div>
        </div>
      )}

      <GifPickerModal
        open={gifOpen}
        onClose={() => setGifOpen(false)}
        onSelect={(gifUrl) => {
          if (!activeThread || (!activeThread.isGroup && !peer)) {
            showToast('Select a conversation first.');
            return;
          }
          void sendMessage(activeThread.id, {
            recipientId: activeThread.isGroup ? undefined : peer?.id,
            imageSrc: gifUrl,
          });
        }}
      />

      <NoteComposerModal
        open={noteComposerOpen}
        currentUser={currentUser}
        existingNote={notes.find((n) => n.userId === currentUser.id)}
        closeFriendsCount={0}
        onClose={() => setNoteComposerOpen(false)}
        onToast={showToast}
        onSave={async (nextNote) => {
          const res = await publishUserNote(nextNote);
          setNotes((prev) => [nextNote, ...prev.filter((n) => n.userId !== nextNote.userId)]);
          if (res.synced) showToast('Note shared with mutual friends');
          else showToast(res.error || 'Note saved on this device');
        }}
        onDelete={async () => {
          await deleteUserNote(currentUser.id);
          setNotes((prev) => prev.filter((n) => n.userId !== currentUser.id));
          showToast('Note removed');
        }}
      />

      <NoteViewerModal
        note={activeNote}
        author={activeNote ? getUser(activeNote.userId) : undefined}
        currentUserId={currentUser.id}
        onClose={() => setActiveNote(null)}
        onLeaveNewNote={() => setNoteComposerOpen(true)}
        onDeleteMyNote={async () => {
          await deleteUserNote(currentUser.id);
          setNotes((prev) => prev.filter((n) => n.userId !== currentUser.id));
          showToast('Note deleted');
        }}
        onReact={async (targetNote, emoji) => {
          await reactToUserNote(targetNote.userId, currentUser.id, emoji);
          setNotes((prev) =>
            prev.map((n) => {
              if (n.userId !== targetNote.userId) return n;
              const reactions = { ...(n.reactions ?? {}) };
              if (emoji) reactions[currentUser.id] = emoji;
              else delete reactions[currentUser.id];
              return { ...n, reactions };
            })
          );
          setActiveNote((prev) => {
            if (!prev || prev.userId !== targetNote.userId) return prev;
            const reactions = { ...(prev.reactions ?? {}) };
            if (emoji) reactions[currentUser.id] = emoji;
            else delete reactions[currentUser.id];
            return { ...prev, reactions };
          });
          if (emoji) showToast(`Reacted ${emoji} to @${targetNote.username}’s note`);
        }}
        onReplyToDm={async (targetNote, replyText) => {
          const tid = startOrOpenThread(targetNote.userId);
          const snippet = targetNote.song
            ? `♪ ${targetNote.song.title}`
            : targetNote.text || targetNote.location || 'note';
          const ok = await sendMessage(tid, {
            recipientId: targetNote.userId,
            text: `Replied to note (“${snippet.slice(0, 32)}”): ${replyText}`.slice(0, 990),
          });
          if (ok) {
            setSection('inbox');
            setMobileShowChat(true);
            navigate(`/chat/${tid}`);
          }
        }}
      />

      {privacyCurtain && (
        <div className="fn-privacy-curtain" aria-live="polite">
          <LockShieldIcon size={30} />
          <strong>Chat hidden for privacy</strong>
          <span>Return to this window to continue reading.</span>
        </div>
      )}
    </div>
  );
};
