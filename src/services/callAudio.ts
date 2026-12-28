// Synthesizes crisp WhatsApp-style ringback, incoming ringtone, connect & hangup chimes via Web Audio API.
// Zero external MP3 assets required.

class CallAudioEngine {
  private ctx: AudioContext | null = null;
  private loopTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    startOffsetSec = 0,
    volume = 0.08,
    type: OscillatorType = 'sine'
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + startOffsetSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.03);
    } catch {
      // Ignore audio errors on restricted autoplay contexts
    }
  }

  stopAll() {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  startRingback() {
    this.stopAll();
    const burst = () => {
      // Original FEED call signature: a warm five-note rising/falling motif.
      const notes = [659.25, 783.99, 987.77, 880, 783.99];
      notes.forEach((freq, index) => {
        this.playTone(freq, 0.19, index * 0.22, 0.042, 'sine');
        this.playTone(freq / 2, 0.2, index * 0.22, 0.018, 'triangle');
      });
      this.playTone(659.25, 0.58, 1.35, 0.038, 'sine');
      this.playTone(783.99, 0.58, 1.35, 0.032, 'sine');
    };
    burst();
    this.loopTimer = window.setInterval(burst, 3600);
  }

  startIncomingRingtone() {
    this.stopAll();
    const chime = () => {
      // Gentle three-pulse "brr-brr" identity tone for an incoming FEED call.
      [0, 0.48, 0.96].forEach((offset, index) => {
        const base = index === 1 ? 698.46 : 659.25;
        this.playTone(base, 0.16, offset, 0.058, 'triangle');
        this.playTone(base * 1.25, 0.18, offset + 0.11, 0.046, 'sine');
      });
      this.playTone(523.25, 0.3, 1.42, 0.035, 'sine');
    };
    chime();
    this.loopTimer = window.setInterval(chime, 2900);
  }

  playConnectedChime() {
    this.stopAll();
    this.playTone(523.25, 0.14, 0, 0.06, 'sine');
    this.playTone(783.99, 0.22, 0.09, 0.06, 'sine');
  }

  playEndedTone() {
    this.stopAll();
    this.playTone(420, 0.14, 0, 0.06, 'sine');
    this.playTone(310, 0.22, 0.11, 0.06, 'sine');
  }
}

export const callAudio = new CallAudioEngine();

export function formatCallDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
