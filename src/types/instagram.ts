export type NavRoute = 'home' | 'explore' | 'activity' | 'messages' | 'profile' | 'settings';

export type DrawerPanel = 'none' | 'search' | 'notifications';

export type ProfileTab = 'posts' | 'replies' | 'media' | 'reposts' | 'likes' | 'saved';

export type ThemeMode = 'light' | 'dark';

export type PhotoFilter =
  | 'normal'
  | 'clarendon'
  | 'gingham'
  | 'moon'
  | 'lark'
  | 'reyes'
  | 'juno'
  | 'slumber';

export type AspectChoice = '4/5' | '1/1' | '4/3';

export interface User {
  id: string;
  username: string;
  fullName: string;
  avatar: string;
  bio: string;
  category?: string;
  website?: string;
  verified: boolean;
  verifiedUntilMs?: number;
  isCloseFriend?: boolean;
  followersCount: number;
  followingIds: string[];
  followerIds: string[];
  note?: string;
  isOnline?: boolean;
  lastSeenMs?: number;
}

export interface Comment {
  id: string;
  postId: string;
  userId: string;
  text: string;
  createdAt: string;
  likedByIds: string[];
}

export interface PostMedia {
  id: string;
  type: 'image' | 'video';
  src: string;
  alt: string;
  filter?: PhotoFilter;
  brightness?: number;
  contrast?: number;
  saturate?: number;
}

export interface PostPoll {
  options: string[];
  votes: Record<string, number>; // userId -> optionIndex
}

export interface PersonTag {
  userId: string;
  username: string;
  x: number;
  y: number;
}

export interface Post {
  id: string;
  userId: string;
  kind: 'post' | 'carousel' | 'thread';
  media: PostMedia[];
  aspect: AspectChoice;
  caption: string;
  topic?: string;
  location?: string;
  category: string;
  quotedPostId?: string;
  poll?: PostPoll;
  tags: PersonTag[];
  likedByIds: string[];
  repostedByIds: string[];
  savedByUserIds: string[];
  comments: Comment[];
  commentsDisabled?: boolean;
  createdAt: string;
  timestampMs: number;
}

export interface StoryItem {
  id: string;
  userId: string;
  mediaSrc: string;
  caption?: string;
  stickerText?: string;
  filter?: PhotoFilter;
  isCloseFriends?: boolean;
  durationMs?: number;
  createdAt: string;
  createdAtMs?: number;
  viewedByIds: string[];
  likedByIds: string[];
}

export interface StoryHighlight {
  id: string;
  userId: string;
  title: string;
  coverSrc: string;
  items: StoryItem[];
}

export interface DirectMessage {
  id: string;
  senderId: string;
  text?: string;
  imageSrc?: string;
  sharedPostId?: string;
  reaction?: string;
  createdAt: string;
  seen?: boolean;
}

export type ChatRequestPref = 'accepted' | 'hidden';

export interface MessageThread {
  id: string;
  participantIds: string[];
  messages: DirectMessage[];
  unreadCount: number;
  updatedAtMs: number;
  isGroup?: boolean;
  groupName?: string;
  groupAdminId?: string;
  inviteCode?: string;
  createdByLink?: boolean;
  requestState?: 'inbox' | 'request' | 'hidden';
}

export interface NotificationItem {
  id: string;
  type: 'like' | 'comment' | 'reply' | 'follow' | 'repost' | 'mention';
  actorId: string;
  postId?: string;
  text: string;
  createdAt: string;
  bucket: 'Today' | 'This Week' | 'Earlier';
  read: boolean;
}

export interface SavedCollection {
  id: string;
  userId: string;
  name: string;
  postIds: string[];
}

export interface AppDatabase {
  currentUserId: string;
  theme: ThemeMode;
  users: User[];
  posts: Post[];
  stories: StoryItem[];
  highlights: StoryHighlight[];
  threads: MessageThread[];
  notifications: NotificationItem[];
  collections: SavedCollection[];
  recentSearches: string[];
}
