/**
 * Cozy Island Web Audio Sound Engine:
 * - Synthesizes a breezy, cheerful 8-bar acoustic island BGM loop
 *   (warm kalimba/marimba melody + soft ukulele chord plucks + round bass + gentle beach shaker)
 * - Zero external audio files or copyright issues, works 100% offline & on GitHub Pages
 * - Automatically ducks/pauses smoothly while a Work Showcase Modal is open so game/video audio stays clean!
 */

const NOTE_FREQ: Record<string, number> = {
  D2: 73.42,
  E2: 82.41,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  B2: 123.47,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
};

// 8-bar cozy sunny island chord progression (Cmaj7 - Am7 - Fmaj7 - G6 - Em7 - Am7 - Dm7 - G7)
const BGM_CHORDS: { bass: [string, string]; notes: string[] }[] = [
  { bass: ['C3', 'G2'], notes: ['C4', 'E4', 'G4', 'B4'] },
  { bass: ['A2', 'E3'], notes: ['A3', 'C4', 'E4', 'G4'] },
  { bass: ['F2', 'C3'], notes: ['F3', 'A3', 'C4', 'E4'] },
  { bass: ['G2', 'D3'], notes: ['G3', 'B3', 'D4', 'E4'] },
  { bass: ['E2', 'B2'], notes: ['E3', 'G3', 'B3', 'D4'] },
  { bass: ['A2', 'E3'], notes: ['A3', 'C4', 'E4', 'G4'] },
  { bass: ['D2', 'A2'], notes: ['D3', 'F3', 'A3', 'C4'] },
  { bass: ['G2', 'D3'], notes: ['G3', 'B3', 'D4', 'F4'] },
];

// 64 eighth-note steps (8 bars x 8 eighth-notes per bar) of breezy kalimba melody
const BGM_MELODY: (string | null)[] = [
  // Bar 1 (Cmaj7)
  'E5', null, 'G5', 'A5', 'G5', null, 'E5', 'D5',
  // Bar 2 (Am7)
  'C5', null, 'E5', 'G5', 'E5', null, null, 'D5',
  // Bar 3 (Fmaj7)
  'C5', 'D5', 'E5', 'A5', 'G5', null, 'E5', 'C5',
  // Bar 4 (G6)
  'D5', null, 'E5', 'G5', 'D5', null, null, null,
  // Bar 5 (Em7)
  'G5', null, 'B5', 'A5', 'G5', null, 'E5', 'G5',
  // Bar 6 (Am7)
  'A5', null, 'G5', 'E5', 'C5', null, 'D5', 'E5',
  // Bar 7 (Dm7)
  'F5', null, 'E5', 'D5', 'C5', 'D5', 'E5', 'F5',
  // Bar 8 (G7 -> gentle resolve)
  'G5', null, 'A5', 'G5', 'D5', null, 'E5', null,
];

class CozySoundEngine {
  private ctx: AudioContext | null = null;
  private bgmMaster: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public enabled = true;
  private bgmDucked = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmNextNoteTime = 0;
  private bgmActive = false;
  private listeners = new Set<(playing: boolean) => void>();

  private readonly STEP_SEC = 60 / 108 / 2; // 108 BPM eighth-note (~0.278s)
  private readonly BGM_TARGET_GAIN = 0.24;

  public onBgmStateChange(cb: (playing: boolean) => void): () => void {
    this.listeners.add(cb);
    cb(this.bgmActive && this.enabled && !this.bgmDucked);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emitBgmState() {
    const playing = this.bgmActive && this.enabled && !this.bgmDucked;
    for (const cb of this.listeners) cb(playing);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (!this.ctx) return null;

    if (!this.bgmMaster) {
      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 2650;
      this.bgmFilter.Q.value = 0.65;

      this.bgmMaster = this.ctx.createGain();
      this.bgmMaster.gain.value = 0.0001;

      this.bgmFilter.connect(this.bgmMaster);
      this.bgmMaster.connect(this.ctx.destination);
    }

    if (!this.noiseBuffer) {
      const length = Math.floor(this.ctx.sampleRate * 0.06);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  /**
   * Unlocks Web Audio on the visitor's first gesture and smoothly starts the sunny island BGM.
   */
  public unlockAndStartBgm() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const startNow = () => {
      if (!this.enabled) return;
      if (!this.bgmActive) {
        this.bgmActive = true;
        this.bgmNextNoteTime = ctx.currentTime + 0.06;
        this.scheduleBgmLoop();
      }
      this.updateBgmGain();
      this.emitBgmState();
    };

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(startNow)
        .catch(() => {});
    } else {
      startNow();
    }
  }

  public setEnabled(on: boolean) {
    this.enabled = on;
    if (on) {
      this.unlockAndStartBgm();
    } else {
      this.updateBgmGain();
      this.stopBgmScheduler();
      this.emitBgmState();
    }
  }

  /** Smoothly ducks BGM while a Work Showcase Modal is open so video/game audio plays cleanly. */
  public setBgmDucked(ducked: boolean) {
    this.bgmDucked = ducked;
    this.updateBgmGain();
    this.emitBgmState();
  }

  public isBgmPlaying(): boolean {
    return this.bgmActive && this.enabled && !this.bgmDucked;
  }

  private updateBgmGain() {
    if (!this.ctx || !this.bgmMaster) return;
    const now = this.ctx.currentTime;
    const target = this.enabled && this.bgmActive && !this.bgmDucked ? this.BGM_TARGET_GAIN : 0.0001;
    this.bgmMaster.gain.cancelScheduledValues(now);
    this.bgmMaster.gain.setValueAtTime(Math.max(0.0001, this.bgmMaster.gain.value), now);
    this.bgmMaster.gain.linearRampToValueAtTime(target, now + (target > 0.01 ? 0.65 : 0.35));
  }

  private stopBgmScheduler() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmActive = false;
  }

  private scheduleBgmLoop() {
    if (this.bgmTimer !== null) return;
    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.bgmActive || !this.enabled) return;
      if (this.ctx.state !== 'running') return;
      const lookahead = 0.22;
      while (this.bgmNextNoteTime < this.ctx.currentTime + lookahead) {
        this.scheduleBgmStep(this.bgmStep, this.bgmNextNoteTime);
        this.bgmNextNoteTime += this.STEP_SEC;
        this.bgmStep = (this.bgmStep + 1) % BGM_MELODY.length;
      }
    }, 65);
  }

  private scheduleBgmStep(step: number, time: number) {
    if (!this.ctx || !this.bgmFilter) return;
    const barIdx = Math.floor(step / 8);
    const beatInBar = step % 8;
    const chord = BGM_CHORDS[barIdx];

    // 1. Warm bouncy island bass on beats 1 & 3 (steps 0 & 4)
    if (beatInBar === 0 || beatInBar === 4) {
      const bassNote = beatInBar === 0 ? chord.bass[0] : chord.bass[1];
      const freq = NOTE_FREQ[bassNote];
      if (freq) {
        this.playBgmVoice(freq, time, 0.42, 0.24, 'sine');
      }
    }

    // 2. Breezy ukulele / Rhodes arpeggio strum on steps 0, 3, 6
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6) {
      const vol = beatInBar === 0 ? 0.095 : 0.068;
      chord.notes.forEach((n, idx) => {
        const freq = NOTE_FREQ[n];
        if (freq) {
          this.playBgmVoice(freq, time + idx * 0.022, 0.48, vol, 'triangle');
        }
      });
    }

    // 3. Cheerful wooden kalimba / marimba melody
    const melodyNote = BGM_MELODY[step];
    if (melodyNote && NOTE_FREQ[melodyNote]) {
      const freq = NOTE_FREQ[melodyNote];
      this.playKalimbaNote(freq, time, 0.42, 0.22);
    }

    // 4. Delicate beach shaker pulse on off-beats (steps 2 & 6)
    if (beatInBar === 2 || beatInBar === 6) {
      this.playSoftShaker(time, 0.028);
    }
  }

  private playBgmVoice(
    freq: number,
    time: number,
    duration: number,
    volume: number,
    type: OscillatorType
  ) {
    if (!this.ctx || !this.bgmFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.bgmFilter);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private playKalimbaNote(freq: number, time: number, duration: number, volume: number) {
    if (!this.ctx || !this.bgmFilter) return;
    // Fundamental sine + subtle woody 2nd harmonic pluck
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    const g2 = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time);

    g1.gain.setValueAtTime(0.0001, time);
    g1.gain.exponentialRampToValueAtTime(volume, time + 0.008);
    g1.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    g2.gain.setValueAtTime(0.0001, time);
    g2.gain.exponentialRampToValueAtTime(volume * 0.22, time + 0.006);
    g2.gain.exponentialRampToValueAtTime(0.0001, time + duration * 0.35);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(this.bgmFilter);
    g2.connect(this.bgmFilter);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.03);
    osc2.stop(time + duration * 0.4 + 0.03);
  }

  private playSoftShaker(time: number, volume: number) {
    if (!this.ctx || !this.bgmFilter || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.bgmFilter);
    src.start(time);
    src.stop(time + 0.055);
  }

  // === UI Interaction Sound Effects ===

  private playTone(
    freq: number,
    duration: number,
    delay = 0,
    volume = 0.08,
    type: OscillatorType = 'sine'
  ) {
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

  playGreeting() {
    this.playTone(523.25, 0.16, 0, 0.055, 'sine');
    this.playTone(659.25, 0.16, 0.07, 0.055, 'sine');
    this.playTone(783.99, 0.18, 0.14, 0.06, 'triangle');
    this.playTone(1046.5, 0.32, 0.22, 0.065, 'sine');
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
