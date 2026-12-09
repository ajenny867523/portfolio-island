/**
 * Lightweight procedural Web Audio chimes (zero external audio files needed).
 */
class CozySoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, delay = 0, volume = 0.08, type: OscillatorType = 'sine') {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(523.25, 0.14, 0, 0.06, 'triangle');
    this.playTone(659.25, 0.16, 0.05, 0.05, 'sine');
  }

  playArrive() {
    this.playTone(523.25, 0.18, 0, 0.06, 'sine');
    this.playTone(659.25, 0.18, 0.08, 0.06, 'sine');
    this.playTone(783.99, 0.28, 0.16, 0.07, 'triangle');
  }

  playOpenWork() {
    this.playTone(440, 0.16, 0, 0.05, 'triangle');
    this.playTone(554.37, 0.18, 0.06, 0.06, 'triangle');
    this.playTone(659.25, 0.22, 0.12, 0.06, 'sine');
    this.playTone(880, 0.3, 0.18, 0.05, 'sine');
  }

  playToggleTheme(toNight: boolean) {
    if (toNight) {
      this.playTone(587.33, 0.22, 0, 0.05, 'sine');
      this.playTone(440, 0.3, 0.09, 0.05, 'sine');
    } else {
      this.playTone(440, 0.2, 0, 0.05, 'sine');
      this.playTone(587.33, 0.26, 0.08, 0.06, 'triangle');
    }
  }
}

export const soundEngine = new CozySoundEngine();
