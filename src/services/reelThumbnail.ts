const MAX_THUMBNAIL_BYTES = 512 * 1024;
const MAX_THUMBNAIL_WIDTH = 480;
const MAX_THUMBNAIL_HEIGHT = 854;

function waitForVideoData(video: HTMLVideoElement, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      window.clearTimeout(timeout);
      video.removeEventListener('loadeddata', onLoaded);
      video.removeEventListener('error', onError);
      if (error) reject(error);
      else resolve();
    };
    const onLoaded = () => finish();
    const onError = () => finish(new Error('This MP4 could not be decoded for a thumbnail.'));
    const timeout = window.setTimeout(
      () => finish(new Error('Timed out while generating the Reel thumbnail.')),
      timeoutMs
    );

    video.addEventListener('loadeddata', onLoaded, { once: true });
    video.addEventListener('error', onError, { once: true });
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      finish();
      return;
    }
    video.load();
  });
}

function seekToRepresentativeFrame(video: HTMLVideoElement, frameTimeSeconds = 0.35): Promise<void> {
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  const target = Math.min(Math.max(0, frameTimeSeconds), Math.max(0, duration));
  if (target <= 0.03) return Promise.resolve();

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timeout);
      video.removeEventListener('seeked', finish);
      resolve();
    };
    const timeout = window.setTimeout(finish, 1800);
    video.addEventListener('seeked', finish, { once: true });
    try {
      video.currentTime = target;
    } catch {
      finish();
    }
  });
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The browser could not encode the Reel thumbnail.'));
    }, 'image/jpeg', quality);
  });
}

/** Extracts a compact, properly proportioned representative frame from an MP4. */
export async function createReelThumbnail(file: File, frameTimeSeconds = 0.35): Promise<Blob> {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('Thumbnail generation is unavailable in this browser.');
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  try {
    await waitForVideoData(video, 12000);
    await seekToRepresentativeFrame(video, frameTimeSeconds);

    const sourceWidth = video.videoWidth;
    const sourceHeight = video.videoHeight;
    if (!sourceWidth || !sourceHeight) {
      throw new Error('The MP4 did not provide a usable preview frame.');
    }

    const scale = Math.min(
      1,
      MAX_THUMBNAIL_WIDTH / sourceWidth,
      MAX_THUMBNAIL_HEIGHT / sourceHeight
    );
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));

    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas is unavailable for Reel thumbnail generation.');
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    let thumbnail = await canvasToJpeg(canvas, 0.8);
    if (thumbnail.size > MAX_THUMBNAIL_BYTES) {
      thumbnail = await canvasToJpeg(canvas, 0.62);
    }
    if (thumbnail.size > MAX_THUMBNAIL_BYTES) {
      throw new Error('The generated thumbnail is too large to upload.');
    }
    return thumbnail;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}
