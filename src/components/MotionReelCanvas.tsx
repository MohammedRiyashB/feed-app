import React, { useEffect, useRef } from 'react';
import type { PhotoFilter, ReelMotionTheme } from '../types/instagram';

interface MotionReelCanvasProps {
  src: string;
  theme?: ReelMotionTheme;
  filter?: PhotoFilter;
  playing: boolean;
  onProgress?: (pct: number) => void;
  className?: string;
}

export const MotionReelCanvas: React.FC<MotionReelCanvasProps> = ({
  src,
  theme = 'tokyo-rain',
  filter = 'normal',
  playing,
  onProgress,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playingRef = useRef(playing);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.src = src;

    const width = 540;
    const height = 960;
    canvas.width = width;
    canvas.height = height;

    // Particle pool for cinematic atmospheric motion
    const particles = Array.from({ length: 48 }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      speed: 0.7 + Math.random() * 2.2,
      size: 1.5 + Math.random() * 3.5,
      alpha: 0.15 + Math.random() * 0.45,
      phase: idx * 0.45,
    }));

    let rafId = 0;
    let elapsed = 0;
    let lastTime = performance.now();
    const durationMs = 10000;

    const drawFrame = (now: number) => {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;
      if (playingRef.current) {
        elapsed = (elapsed + dt) % durationMs;
        onProgress?.((elapsed / durationMs) * 100);
      }

      const t = elapsed / 1000;
      ctx.clearRect(0, 0, width, height);

      // Slow Ken Burns camera pan/zoom on the underlying photo
      if (img.complete && img.naturalWidth > 0) {
        const scale = 1.06 + Math.sin(t * 0.65) * 0.035;
        const panX = Math.sin(t * 0.45) * 14;
        const panY = Math.cos(t * 0.35) * 10;

        const imgAspect = img.naturalWidth / img.naturalHeight;
        const canvasAspect = width / height;
        let drawW = width;
        let drawH = height;
        if (imgAspect > canvasAspect) {
          drawH = height * scale;
          drawW = drawH * imgAspect;
        } else {
          drawW = width * scale;
          drawH = drawW / imgAspect;
        }
        const dx = (width - drawW) / 2 + panX;
        const dy = (height - drawH) / 2 + panY;
        ctx.drawImage(img, dx, dy, drawW, drawH);
      } else {
        ctx.fillStyle = '#121212';
        ctx.fillRect(0, 0, width, height);
      }

      // Theme-specific live atmospheric motion overlay
      if (theme === 'tokyo-rain') {
        ctx.strokeStyle = 'rgba(255, 224, 178, 0.36)';
        ctx.lineWidth = 1.4;
        for (const p of particles) {
          if (playingRef.current) {
            p.y = (p.y + p.speed * 5.2) % height;
            p.x = (p.x - p.speed * 0.8 + width) % width;
          }
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 4, p.y + 18);
          ctx.stroke();
        }
        // Subtle warm lantern shimmer
        const grad = ctx.createRadialGradient(130, 320, 10, 130, 320, 210);
        grad.addColorStop(0, `rgba(255, 160, 75, ${0.12 + Math.sin(t * 3) * 0.04})`);
        grad.addColorStop(1, 'rgba(255, 160, 75, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      } else if (theme === 'coastal-swell') {
        // Golden mist & shimmering sea highlights
        for (let i = 0; i < 6; i++) {
          const yWave = height * 0.58 + i * 44;
          const xOffset = Math.sin(t * 1.4 + i) * 32;
          const mistGrad = ctx.createRadialGradient(
            width * 0.55 + xOffset,
            yWave,
            8,
            width * 0.55 + xOffset,
            yWave,
            240
          );
          mistGrad.addColorStop(0, 'rgba(255, 232, 192, 0.14)');
          mistGrad.addColorStop(1, 'rgba(255, 232, 192, 0)');
          ctx.fillStyle = mistGrad;
          ctx.fillRect(0, yWave - 140, width, 280);
        }
      } else if (theme === 'synth-pulse') {
        // Animated modular synth waveform & VU bars along bottom-middle
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 184, 77, 0.65)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let x = 24; x < width - 24; x += 6) {
          const amp = 18 + Math.sin(t * 2.8) * 10;
          const y =
            height * 0.64 +
            Math.sin(x * 0.04 + t * 5.2) * amp * Math.sin((x / width) * Math.PI);
          if (x === 24) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Glow pulse
        const glow = ctx.createRadialGradient(width * 0.6, height * 0.42, 12, width * 0.6, height * 0.42, 240);
        glow.addColorStop(0, `rgba(255, 145, 50, ${0.14 + Math.sin(t * 4) * 0.06})`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      } else {
        // Floating warm morning dust motes / rising steam
        for (const p of particles) {
          if (playingRef.current) {
            p.y = (p.y - p.speed * 0.75 + height) % height;
            p.x += Math.sin(t * 1.4 + p.phase) * 0.35;
          }
          ctx.fillStyle = `rgba(255, 250, 232, ${p.alpha * 0.7})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [src, theme, onProgress]);

  const filterClass = filter && filter !== 'normal' ? `ig-filter-${filter}` : '';

  return <canvas ref={canvasRef} className={`${className} ${filterClass}`.trim()} />;
};
