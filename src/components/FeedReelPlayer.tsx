import React, { forwardRef } from 'react';
import type { VideoHTMLAttributes } from 'react';

type FeedReelPlayerProps = Omit<
  VideoHTMLAttributes<HTMLVideoElement>,
  'src' | 'poster' | 'preload' | 'muted' | 'width' | 'height' | 'controls' | 'autoPlay'
> & {
  src?: string;
  poster?: string;
  active: boolean;
  prefetch: boolean;
  muted: boolean;
  width?: number;
  height?: number;
};

/**
 * FEED's embedded Reels player surface.
 * Playback and decoding stay with the device's native browser media pipeline;
 * FEED owns the player UI, lifecycle, buffering feedback and gesture controls.
 */
export const FeedReelPlayer = forwardRef<HTMLVideoElement, FeedReelPlayerProps>(
  function FeedReelPlayer(
    { src, poster, active, prefetch, muted, width, height, className, ...videoProps },
    ref
  ) {
    return (
      <video
        {...videoProps}
        ref={ref}
        data-feed-player="reels"
        className={className}
        src={src || undefined}
        poster={poster || undefined}
        playsInline
        loop
        muted={muted}
        preload={active ? 'auto' : prefetch ? 'metadata' : 'none'}
        width={width || 360}
        height={height || 640}
        controls={false}
        autoPlay={false}
        disablePictureInPicture
        controlsList="nodownload noplaybackrate noremoteplayback"
      />
    );
  }
);
