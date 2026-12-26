export type NavRoute = 'home' | 'explore' | 'reels' | 'messages' | 'profile';

export type DrawerPanel = 'none' | 'search' | 'notifications';

export type ProfileTab = 'posts' | 'reels' | 'saved' | 'tagged';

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

export type ReelMotionTheme = 'tokyo-rain' | 'coastal-swell' | 'synth-pulse' | 'matcha-steam' | 'hearth-glow';

export interface User {
  id: string;
  username: string;
  fullName: string;
  avatar: string;
  bio: string;
  category?: string;
  website?: string;
  verified: boolean;
  isCloseFriend?: boolean;
  followersCount: number;
  followingIds: string[];
  followerIds: string[];
  note?: string;
  isOnline?: boolean;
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
  type: 'image' | 'reel' | 'video';
  src: string;
  alt: string;
  filter?: PhotoFilter;
  brightness?: number;
  contrast?: number;
  saturate?: number;
  reelTheme?: ReelMotionTheme;
}

export interface PersonTag {
  userId: string;
  username: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
}

export interface Post {
  id: string;
  userId: string;
  kind: 'post' | 'carousel' | 'reel';
  media: PostMedia[];
  aspect: AspectChoice;
  caption: string;
  location?: string;
  category: string;
  audioTitle?: string;
  tags: PersonTag[];
  likedByIds: string[];
  savedByUserIds: string[];
  comments: Comment[];
  commentsDisabled?: boolean;
  viewsCount?: number;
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
  createdAt: string;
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

export interface MessageThread {
  id: string;
  participantIds: string[];
  messages: DirectMessage[];
  unreadCount: number;
  updatedAtMs: number;
}

export interface NotificationItem {
  id: string;
  type: 'like' | 'comment' | 'follow' | 'mention';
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
