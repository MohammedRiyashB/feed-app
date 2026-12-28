import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { useInstagram } from '../context/InstagramContext';
import {
  ArrowLeftIcon,
  CameraIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  LinkChainIcon,
  MessagesIcon,
  QrScanIcon,
  ShareArrowIcon,
  VerifiedBadge,
} from './Icons';

type SheetView = 'qr' | 'share' | 'scan';

function isFinderModule(r: number, c: number, size: number): boolean {
  const inTL = r < 7 && c < 7;
  const inTR = r < 7 && c >= size - 7;
  const inBL = r >= size - 7 && c < 7;
  return inTL || inTR || inBL;
}

function isLogoClearZone(r: number, c: number, size: number): boolean {
  const mid = (size - 1) / 2;
  const half = Math.max(3.0, size * 0.118);
  return Math.abs(r - mid) <= half && Math.abs(c - mid) <= half;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Resolution-independent vector matching public/images/feed-icon.png exact ratios:
 * Band 1: y 0.248..0.371 (bar x 0.227..0.582 + dot cx 0.7095 cy 0.3095 r 0.0615)
 * Band 2: y 0.438..0.561 (bar x 0.227..0.771)
 * Band 3: y 0.627..0.752 (bar x 0.227..0.582)
 */
function drawOfficialFeedMark(
  ctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  logoSize: number,
  tileColor: string,
  cutColor: string
) {
  ctx.fillStyle = tileColor;
  drawRoundedRect(ctx, lx, ly, logoSize, logoSize, Math.round(logoSize * 0.25));
  ctx.fill();

  ctx.fillStyle = cutColor;
  const x0 = lx + logoSize * 0.227;
  const barH = logoSize * 0.123;
  const r = barH / 2;

  drawRoundedRect(ctx, x0, ly + logoSize * 0.248, logoSize * 0.355, barH, r);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(lx + logoSize * 0.7095, ly + logoSize * 0.3095, logoSize * 0.0615, 0, Math.PI * 2);
  ctx.fill();

  drawRoundedRect(ctx, x0, ly + logoSize * 0.438, logoSize * 0.544, barH, r);
  ctx.fill();

  drawRoundedRect(ctx, x0, ly + logoSize * 0.627, logoSize * 0.355, logoSize * 0.125, r);
  ctx.fill();
}

/**
 * Draws the single official Feed Binary 1010 QR code card.
 * Dark modules render as solid rounded tiles with etched '1' glyphs (strong ink
 * coverage for reliable scanning), and empty modules render faint '0' glyphs.
 */
function drawBinaryQrToCanvas(
  canvas: HTMLCanvasElement,
  qrText: string,
  darkCard: boolean,
  sizePx: number,
  brandFooter?: { username: string }
) {
  const qr = QRCode.create(qrText, { errorCorrectionLevel: 'H' });
  const modules = qr.modules;
  const count = modules.size;

  const pad = Math.round(sizePx * 0.088);
  const footerH = brandFooter ? Math.round(sizePx * 0.22) : 0;
  canvas.width = sizePx;
  canvas.height = sizePx + footerH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const bgColor = darkCard ? '#181818' : '#ffffff';
  const fgColor = darkCard ? '#ffffff' : '#000000';

  if (brandFooter) {
    // Opaque full rectangle on exported PNG so phone galleries never show black/transparent corners
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    const cardRadius = Math.round(sizePx * 0.075);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawRoundedRect(ctx, 0, 0, canvas.width, canvas.height, cardRadius);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.strokeStyle = darkCard ? '#2d2d2d' : '#e5e5e5';
    ctx.lineWidth = Math.max(1.5, sizePx * 0.003);
    ctx.stroke();
  }

  const innerSize = sizePx - pad * 2;
  const cell = innerSize / count;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (isFinderModule(r, c, count) || isLogoClearZone(r, c, count)) continue;
      const isDark = Boolean(modules.get(r, c));
      const x = pad + c * cell;
      const y = pad + r * cell;
      const cx = x + cell / 2;
      const cy = y + cell / 2;

      if (isDark) {
        const inset = cell * 0.04;
        ctx.fillStyle = fgColor;
        drawRoundedRect(ctx, x + inset, y + inset, cell - inset * 2, cell - inset * 2, cell * 0.22);
        ctx.fill();

        // Subtle etched '1' preserves >70% foreground contrast so cameras & jsQR decode instantaneously
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = bgColor;
        ctx.font = `900 ${Math.max(7, cell * 0.78)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillText('1', cx, cy + cell * 0.04);
        ctx.restore();
      } else {
        ctx.fillStyle = darkCard ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.14)';
        ctx.font = `700 ${Math.max(6, cell * 0.76)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillText('0', cx, cy + cell * 0.04);
      }
    }
  }

  // Crisp squircle finder eyes in all 3 corners
  const finderOrigins = [
    [0, 0],
    [0, count - 7],
    [count - 7, 0],
  ];
  for (const [fr, fc] of finderOrigins) {
    const fx = pad + fc * cell;
    const fy = pad + fr * cell;
    const fSize = 7 * cell;

    ctx.fillStyle = fgColor;
    drawRoundedRect(ctx, fx, fy, fSize, fSize, cell * 1.85);
    ctx.fill();

    ctx.fillStyle = bgColor;
    drawRoundedRect(ctx, fx + cell, fy + cell, fSize - cell * 2, fSize - cell * 2, cell * 1.25);
    ctx.fill();

    ctx.fillStyle = fgColor;
    drawRoundedRect(ctx, fx + cell * 2, fy + cell * 2, fSize - cell * 4, fSize - cell * 4, cell * 0.9);
    ctx.fill();
  }

  // Centered Official Feed Squircle Logo
  const logoSize = Math.round(innerSize * 0.195);
  const lx = (sizePx - logoSize) / 2;
  const ly = pad + (innerSize - logoSize) / 2;
  const ringPad = Math.round(logoSize * 0.13);

  ctx.fillStyle = bgColor;
  drawRoundedRect(
    ctx,
    lx - ringPad,
    ly - ringPad,
    logoSize + ringPad * 2,
    logoSize + ringPad * 2,
    Math.round(logoSize * 0.34)
  );
  ctx.fill();

  drawOfficialFeedMark(ctx, lx, ly, logoSize, fgColor, bgColor);

  // Branded footer on downloaded PNG
  if (brandFooter) {
    const centerX = sizePx / 2;
    const baseY = sizePx - Math.round(pad * 0.15);
    ctx.fillStyle = fgColor;
    ctx.font = `800 ${Math.round(sizePx * 0.056)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(`@${brandFooter.username}`, centerX, baseY + Math.round(footerH * 0.22));

    ctx.fillStyle = darkCard ? '#8c8c8c' : '#737373';
    ctx.font = `600 ${Math.round(sizePx * 0.032)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText('Scan on Feed to view profile', centerX, baseY + Math.round(footerH * 0.56));
  }
}

function decodeImageWithJsQr(img: HTMLImageElement): string | null {
  const maxDims = [640, Math.min(1080, Math.max(img.width, img.height))];
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  for (const targetMax of maxDims) {
    const scale = Math.min(1, targetMax / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    c.width = w;
    c.height = h;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h);
    const decoded = jsQR(data.data, data.width, data.height, {
      inversionAttempts: 'attemptBoth',
    });
    if (decoded?.data) return decoded.data;
  }
  return null;
}

export const ProfileQrModal: React.FC<{ userId: string }> = ({ userId }) => {
  const { db, getUser, openProfile, setModal, setRoute, showToast } = useInstagram();
  const user = getUser(userId);
  const darkCard = db.theme === 'dark';

  const [view, setView] = useState<SheetView>('qr');
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const galleryScanInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const profileUrl = useMemo(() => {
    if (!user) return 'https://feedmedia.web.app/';
    return `${window.location.origin}/@${encodeURIComponent(user.username)}`;
  }, [user]);

  useEffect(() => {
    if (!user || !qrCanvasRef.current || view !== 'qr') return;
    drawBinaryQrToCanvas(qrCanvasRef.current, profileUrl, darkCard, 560);
  }, [user, profileUrl, darkCard, view]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModal({ type: 'none' });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [setModal]);

  const stopCamera = useCallback((silent = false) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (!silent) setScanning(false);
  }, []);

  const handleResolvedScan = useCallback(
    (rawValue: string) => {
      const text = rawValue.trim();
      if (!text) return false;

      let candidateUser = '';
      let candidateUid = '';
      try {
        const parsed = new URL(text);
        candidateUser = (parsed.searchParams.get('user') || '').replace(/^@/, '');
        candidateUid = parsed.searchParams.get('uid') || '';
        const joinGid = parsed.searchParams.get('join');
        if (joinGid && parsed.origin === window.location.origin) {
          stopCamera();
          setModal({ type: 'none' });
          window.location.href = parsed.href;
          return true;
        }
      } catch {
        const cleaned = text.replace(/^@/, '');
        if (/^[a-z0-9._-]+$/i.test(cleaned)) {
          candidateUser = cleaned;
          candidateUid = cleaned;
        }
      }

      const match =
        (candidateUid ? db.users.find((u) => u.id === candidateUid) : undefined) ||
        (candidateUser
          ? db.users.find((u) => u.username.toLowerCase() === candidateUser.toLowerCase())
          : undefined);

      if (match) {
        stopCamera();
        setModal({ type: 'none' });
        openProfile(match.id);
        showToast(`Opened @${match.username}'s profile`);
        return true;
      }

      if (candidateUser || candidateUid) {
        stopCamera();
        setModal({ type: 'none' });
        setScanError(null);
        showToast(`No user found for @${candidateUser || candidateUid}`);
        return true;
      }
      return false;
    },
    [db.users, openProfile, setModal, showToast, stopCamera]
  );

  useEffect(() => {
    if (view !== 'scan') {
      stopCamera(true);
      return;
    }
    let cancelled = false;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setScanError('Camera access is unavailable here. Upload a QR screenshot below to scan.');
        }
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setScanError(null);
        setScanning(true);

        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (o: { formats: string[] }) => {
              detect: (s: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
            };
          }
        ).BarcodeDetector;
        const detector = DetectorCtor ? new DetectorCtor({ formats: ['qr_code'] }) : null;

        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          const v = videoRef.current;
          if (v.readyState >= 2 && v.videoWidth > 0) {
            if (detector) {
              try {
                const found = await detector.detect(v);
                if (found[0]?.rawValue && handleResolvedScan(found[0].rawValue)) return;
              } catch {
                // fallback to jsQR below
              }
            }
            const c = scanCanvasRef.current;
            if (c) {
              const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
              c.width = Math.max(1, Math.round(v.videoWidth * scale));
              c.height = Math.max(1, Math.round(v.videoHeight * scale));
              const ctx = c.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(v, 0, 0, c.width, c.height);
                const img = ctx.getImageData(0, 0, c.width, c.height);
                const code = jsQR(img.data, img.width, img.height, {
                  inversionAttempts: 'attemptBoth',
                });
                if (code?.data && handleResolvedScan(code.data)) return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(() => void tick());
        };
        rafRef.current = requestAnimationFrame(() => void tick());
      } catch {
        if (!cancelled) {
          setScanError('Camera permission denied. Tap "Scan from gallery" to pick a QR image.');
        }
      }
    };

    void start();
    return () => {
      cancelled = true;
      stopCamera(true);
    };
  }, [view, stopCamera, handleResolvedScan]);

  const handleGalleryScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const decoded = decodeImageWithJsQr(img);
        if (decoded) {
          if (!handleResolvedScan(decoded)) {
            setScanError('QR detected, but it is not a Feed profile link.');
          }
        } else {
          setScanError('No QR code found in that image. Try a clearer screenshot.');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const buildExportBlob = async (): Promise<Blob | null> => {
    if (!user) return null;
    const exportCanvas = document.createElement('canvas');
    // 720px width stays sharp on mobile screens and decodes cleanly with jsQR & native camera scanners
    drawBinaryQrToCanvas(exportCanvas, profileUrl, darkCard, 720, {
      username: user.username,
    });
    return new Promise((resolve) => exportCanvas.toBlob(resolve, 'image/png'));
  };

  const handleDownloadQr = async () => {
    if (!user) return;
    const blob = await buildExportBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `feed-${user.username}-qr.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Downloaded @${user.username} QR card`);
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(profileUrl).catch(() => {});
    showToast('Profile link copied');
  };

  const handleShareQrImage = async () => {
    if (!user) return;
    const blob = await buildExportBlob();
    if (blob && navigator.share) {
      const file = new File([blob], `feed-${user.username}-qr.png`, { type: 'image/png' });
      try {
        if (
          (navigator as Navigator & { canShare?: (d: ShareData) => boolean }).canShare?.({
            files: [file],
          })
        ) {
          await navigator.share({
            title: `${user.fullName} on Feed`,
            text: `Follow @${user.username} on Feed`,
            files: [file],
          });
          return;
        }
      } catch {
        // fall through to URL share
      }
      try {
        await navigator.share({
          title: `${user.fullName} on Feed`,
          text: `Follow @${user.username} on Feed`,
          url: profileUrl,
        });
        return;
      } catch {
        return;
      }
    }
    handleCopyLink();
  };

  if (!user) return null;

  const encodedUrl = encodeURIComponent(profileUrl);
  const encodedText = encodeURIComponent(`Check out @${user.username} on Feed: ${profileUrl}`);

  return (
    <div
      className="qr-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Share profile"
      onClick={() => setModal({ type: 'none' })}
    >
      <div className="qr-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="qr-handle" aria-hidden="true" />

        {/* ========================= VIEW 1: BINARY 1010 QR CARD ========================= */}
        {view === 'qr' && (
          <div className="qr-view">
            <div className="qr-card-frame">
              <canvas
                ref={qrCanvasRef}
                className="qr-canvas"
                aria-label={`Binary QR code for @${user.username}`}
              />
              <div className="qr-username-row" style={{ flexDirection: 'column', gap: 2 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <strong>{user.fullName}</strong>
                  {user.verified && <VerifiedBadge size={14} />}
                </span>
                <small style={{ color: 'var(--rb-ink-2, #8e8e96)', fontSize: 12 }}>@{user.username}</small>
              </div>
            </div>

            <div className="qr-duo-actions">
              <button
                id="qr-download-btn"
                type="button"
                className="qr-tile-btn"
                onClick={() => void handleDownloadQr()}
              >
                <DownloadIcon size={22} />
                <span>Download</span>
              </button>
              <button
                id="qr-scan-btn"
                type="button"
                className="qr-tile-btn"
                onClick={() => {
                  setScanError(null);
                  setView('scan');
                }}
              >
                <QrScanIcon size={22} />
                <span>Scan</span>
              </button>
            </div>

            <div className="qr-row-group">
              <button
                id="qr-copy-link-btn"
                type="button"
                className="qr-row-btn"
                onClick={handleCopyLink}
              >
                <span>Copy link</span>
                <LinkChainIcon size={18} />
              </button>
              <div className="qr-row-sep" />
              <button
                id="qr-open-share-btn"
                type="button"
                className="qr-row-btn"
                onClick={() => setView('share')}
              >
                <span>Share</span>
                <ShareArrowIcon size={18} />
              </button>
            </div>
          </div>
        )}

        {/* ========================= VIEW 2: SHARING LINK SHEET ========================= */}
        {view === 'share' && (
          <div className="qr-view">
            <div className="qr-subhead">
              <button type="button" className="qr-pill-cancel" onClick={() => setView('qr')}>
                Cancel
              </button>
              <h2>Sharing link</h2>
              <span style={{ width: 64 }} />
            </div>

            <div className="qr-link-box">
              <span className="qr-link-badge">
                <LinkChainIcon size={20} />
              </span>
              <span className="qr-link-url">{profileUrl}</span>
              <button
                type="button"
                className="qr-link-copy"
                aria-label="Copy link"
                onClick={handleCopyLink}
              >
                <CopyIcon size={18} />
              </button>
            </div>

            <div className="qr-share-grid">
              <button
                type="button"
                className="qr-app-tile"
                onClick={() => {
                  setModal({ type: 'none' });
                  setRoute('messages');
                  showToast('Open a chat to send the profile link');
                }}
              >
                <span className="qr-app-icon is-feed">
                  <MessagesIcon size={22} />
                </span>
                <span>Feed DM</span>
              </button>

              <a
                className="qr-app-tile"
                href={`https://wa.me/?text=${encodedText}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="qr-app-icon is-wa">WA</span>
                <span>WhatsApp</span>
              </a>

              <a
                className="qr-app-tile"
                href={`https://twitter.com/intent/tweet?text=${encodedText}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="qr-app-icon is-x">𝕏</span>
                <span>X</span>
              </a>

              <a
                className="qr-app-tile"
                href={`https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(
                  `Follow @${user.username} on Feed`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="qr-app-icon is-tg">TG</span>
                <span>Telegram</span>
              </a>

              <a
                className="qr-app-tile"
                href={`mailto:?subject=${encodeURIComponent(
                  `${user.fullName} on Feed`
                )}&body=${encodedText}`}
              >
                <span className="qr-app-icon is-mail">@</span>
                <span>Email</span>
              </a>

              <button
                type="button"
                className="qr-app-tile"
                onClick={() => void handleShareQrImage()}
              >
                <span className="qr-app-icon is-more">
                  <ShareArrowIcon size={20} />
                </span>
                <span>Share QR</span>
              </button>
            </div>
          </div>
        )}

        {/* ========================= VIEW 3: LIVE IN-APP QR SCANNER ========================= */}
        {view === 'scan' && (
          <div className="qr-view">
            <div className="qr-subhead">
              <button
                type="button"
                className="qr-icon-back"
                aria-label="Back to QR code"
                onClick={() => {
                  stopCamera();
                  setScanError(null);
                  setView('qr');
                }}
              >
                <ArrowLeftIcon size={20} />
              </button>
              <h2>Scan QR code</h2>
              <button
                type="button"
                className="qr-icon-back"
                aria-label="Close"
                onClick={() => {
                  stopCamera();
                  setModal({ type: 'none' });
                }}
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="qr-scanner-box">
              <video ref={videoRef} playsInline muted className="qr-scanner-video" />
              <canvas ref={scanCanvasRef} style={{ display: 'none' }} />
              <div className="qr-scanner-reticle" aria-hidden="true">
                <span className="c-tl" />
                <span className="c-tr" />
                <span className="c-bl" />
                <span className="c-br" />
                {scanning && <div className="qr-scan-beam" />}
              </div>
              {scanError && (
                <div className="qr-scanner-fallback">
                  <CameraIcon size={26} />
                  <p>{scanError}</p>
                </div>
              )}
            </div>

            <p className="qr-scan-hint">
              Point at any Feed profile QR code to open their profile automatically.
            </p>

            <input
              ref={galleryScanInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleGalleryScan}
            />
            <button
              id="qr-gallery-scan-btn"
              type="button"
              className="qr-gallery-btn"
              onClick={() => galleryScanInputRef.current?.click()}
            >
              Scan from gallery
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
