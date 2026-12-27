import type { SongTrack } from '../services/musicService';

export type ReelPinStatus = 'pinned' | 'pinning' | 'needs_attention' | 'failed' | 'unpinned';
export type ReelProcessingStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type ReelDeletionStatus =
  | 'active'
  | 'deletion_pending'
  | 'unpinning'
  | 'deleted'
  | 'deletion_failed';

export type ReelPublishStage =
  | 'idle'
  | 'preparing'
  | 'compressing'
  | 'uploading'
  | 'processing'
  | 'pinning'
  | 'verifying'
  | 'publishing'
  | 'completed'
  | 'failed';

export interface Reel {
  reelId: string;
  userId: string;
  username: string;
  fullName: string;
  userAvatar: string;
  caption: string;
  location?: string;
  videoCid: string;
  videoProvider?: string;
  thumbnailCid?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  mimeType?: string;
  duration: number;
  fileSize: number;
  width?: number;
  height?: number;
  audioName: string;
  audioTrack?: SongTrack | null;
  originalAudioMuted: boolean;
  aiGenerated?: boolean;
  visibility: 'public' | 'deleted';
  pinStatus: ReelPinStatus;
  processingStatus: ReelProcessingStatus;
  deletionStatus: ReelDeletionStatus;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  viewsCount: number;
  createdAtMs: number;
  updatedAtMs: number;
  lastCheckedAtMs?: number;
}

export interface ReelComment {
  id: string;
  reelId: string;
  authorId: string;
  authorUsername: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  createdAtMs: number;
}

export interface IpfsHealthStatus {
  reachable: boolean;
  configured: boolean;
  provider?: string;
  gatewayUrl?: string;
  limits: {
    maxVideoBytes: number;
    maxDurationSec: number;
    allowedFormats: string[];
    rateLimitPerHour: number;
  };
  quotaNote?: string;
  reason?: string;
}

export interface AdminIpfsStats {
  provider: string;
  configured: boolean;
  gatewayBase: string;
  totalReels: number;
  activeReels: number;
  totalMediaBytes: number;
  pinnedCount: number;
  failedPins: number;
  pendingUploads: number;
  failedDeletions: number;
  quota?: {
    provider: string;
    usedBytes?: number;
    limitBytes?: number;
    pinnedCount?: number;
    limitFiles?: number;
    note: string;
  };
  runtimeConfig?: {
    gatewayUrl?: string;
    maxVideoBytes?: number;
    maxDurationSec?: number;
    rateLimitPerHour?: number;
    allowedFormats?: string[];
    monitorIntervalMin?: number;
  };
}
