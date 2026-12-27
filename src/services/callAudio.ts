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
      // Soft dual-tone ringback similar to WhatsApp outgoing call tone
      this.playTone(440, 0.85, 0, 0.045, 'sine');
      this.playTone(480, 0.85, 0, 0.04, 'sine');
    };
    burst();
    this.loopTimer = window.setInterval(burst, 3400);
  }

  startIncomingRingtone() {
    this.stopAll();
    const chime = () => {
      this.playTone(587.33, 0.24, 0, 0.08, 'triangle'); // D5
      this.playTone(880, 0.28, 0.16, 0.075, 'triangle'); // A5
      this.playTone(659.25, 0.22, 0.42, 0.07, 'triangle'); // E5
      this.playTone(987.77, 0.34, 0.56, 0.08, 'triangle'); // B5
    };
    chime();
    this.loopTimer = window.setInterval(chime, 2600);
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
