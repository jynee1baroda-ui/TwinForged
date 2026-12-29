import { AudioSettings, MusicScene, MusicVibe } from './preferences';

export type { MusicScene, MusicVibe };

export interface CaptionEvent {
  id: number;
  category: 'sfx' | 'notify' | 'ambient' | 'music';
  text: string;
  at: number;
}

const MUTE_KEY = 'twinforge_muted_v1';
type CaptionListener = (evt: CaptionEvent) => void;

interface ChordProgression {
  bass: number[];
  pad: number[][];
  arp: number[][];
  melody: (number | null)[][];
}

const SCORE_THEMES: Record<
  MusicScene,
  {
    label: string;
    bpm: number;
    chords: ChordProgression;
    hasHeavyDrums: boolean;
    hasAnvilAccent: boolean;
    padFilterHz: number;
    luteBrightHz: number;
  }
> = {
  // Candlelit Tavern & Hearth (86 BPM, D Dorian warmth)
  hearth: {
    label: 'Candlelit Tavern Lute',
    bpm: 86,
    hasHeavyDrums: false,
    hasAnvilAccent: false,
    padFilterHz: 780,
    luteBrightHz: 2300,
    chords: {
      bass: [73.42, 65.41, 58.27, 55.0], // D2 -> C2 -> Bb1 -> A1
      pad: [
        [146.83, 220.0, 261.63, 329.63], // Dm9
        [130.81, 196.0, 246.94, 329.63], // Cmaj7
        [116.54, 174.61, 220.0, 293.66], // Bbmaj7
        [110.0, 164.81, 220.0, 277.18], // A7/sus
      ],
      arp: [
        [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 440.0],
        [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 392.0],
        [233.08, 293.66, 349.23, 440.0, 349.23, 293.66, 261.63, 349.23],
        [220.0, 277.18, 329.63, 440.0, 392.0, 329.63, 277.18, 220.0],
      ],
      melody: [
        [587.33, null, 659.25, null, 698.46, null, 659.25, 587.33],
        [523.25, null, 587.33, null, 659.25, null, 587.33, 523.25],
        [440.0, null, 523.25, null, 587.33, null, 523.25, 440.0],
        [440.0, null, 493.88, null, 554.37, null, 440.0, null],
      ],
    },
  },
  // Tactical War-Table (98 BPM, A Dorian / Aeolian intrigue)
  prep: {
    label: 'War-Table Strategy',
    bpm: 98,
    hasHeavyDrums: false,
    hasAnvilAccent: true,
    padFilterHz: 940,
    luteBrightHz: 2650,
    chords: {
      bass: [110.0, 87.31, 98.0, 82.41], // A2 -> F2 -> G2 -> E2
      pad: [
        [110.0, 164.81, 261.63, 329.63], // Am
        [87.31, 174.61, 220.0, 329.63], // Fmaj7
        [98.0, 196.0, 246.94, 329.63], // G6
        [82.41, 164.81, 246.94, 293.66], // Em7
      ],
      arp: [
        [220.0, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63],
        [174.61, 261.63, 329.63, 349.23, 440.0, 349.23, 329.63, 261.63],
        [196.0, 293.66, 392.0, 493.88, 440.0, 392.0, 329.63, 293.66],
        [164.81, 246.94, 329.63, 392.0, 329.63, 293.66, 246.94, 220.0],
      ],
      melody: [
        [440.0, null, 523.25, 587.33, 659.25, null, 587.33, null],
        [523.25, null, 440.0, null, 392.0, 440.0, 523.25, null],
        [587.33, null, 659.25, null, 587.33, 493.88, 440.0, null],
        [392.0, null, 493.88, null, 329.63, null, null, null],
      ],
    },
  },
  // Arena Clash (118 BPM, Driving D Minor Heroic)
  combat: {
    label: 'Arena Battle Drums',
    bpm: 118,
    hasHeavyDrums: true,
    hasAnvilAccent: true,
    padFilterHz: 1320,
    luteBrightHz: 3200,
    chords: {
      bass: [73.42, 58.27, 65.41, 82.41], // D2 -> Bb1 -> C2 -> E2/A
      pad: [
        [146.83, 220.0, 293.66, 349.23], // Dm
        [116.54, 174.61, 233.08, 293.66], // Bb
        [130.81, 196.0, 261.63, 329.63], // C
        [110.0, 164.81, 220.0, 293.66], // Asus4->Am
      ],
      arp: [
        [293.66, 440.0, 587.33, 440.0, 349.23, 440.0, 523.25, 440.0],
        [233.08, 349.23, 466.16, 349.23, 293.66, 349.23, 440.0, 349.23],
        [261.63, 392.0, 523.25, 392.0, 329.63, 392.0, 493.88, 392.0],
        [220.0, 329.63, 440.0, 329.63, 293.66, 329.63, 392.0, 329.63],
      ],
      melody: [
        [587.33, null, 698.46, 659.25, 587.33, null, 880.0, null],
        [698.46, null, 659.25, 587.33, 523.25, null, 587.33, null],
        [659.25, null, 783.99, 698.46, 659.25, null, 587.33, null],
        [587.33, 659.25, 698.46, null, 880.0, null, 659.25, null],
      ],
    },
  },
  // Crucible Boss / Sovereign Trial (128 BPM, Phrygian-Dorian Epic)
  boss: {
    label: 'Forge Crucible Boss',
    bpm: 128,
    hasHeavyDrums: true,
    hasAnvilAccent: true,
    padFilterHz: 1580,
    luteBrightHz: 3500,
    chords: {
      bass: [73.42, 77.78, 65.41, 55.0], // D2 -> Eb2 -> C2 -> A1
      pad: [
        [146.83, 220.0, 293.66, 349.23], // Dm
        [155.56, 233.08, 311.13, 392.0], // Ebmaj7
        [130.81, 196.0, 261.63, 311.13], // Cm
        [110.0, 164.81, 220.0, 277.18], // A7
      ],
      arp: [
        [293.66, 440.0, 587.33, 698.46, 587.33, 440.0, 349.23, 440.0],
        [311.13, 466.16, 622.25, 587.33, 466.16, 392.0, 311.13, 392.0],
        [261.63, 392.0, 523.25, 622.25, 523.25, 392.0, 311.13, 392.0],
        [220.0, 329.63, 440.0, 554.37, 659.25, 554.37, 440.0, 329.63],
      ],
      melody: [
        [587.33, 622.25, 698.46, null, 880.0, null, 783.99, 698.46],
        [622.25, null, 783.99, 698.46, 622.25, null, 587.33, null],
        [523.25, 587.33, 622.25, null, 783.99, null, 698.46, null],
        [659.25, null, 880.0, null, 1108.73, null, 880.0, null],
      ],
    },
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private sfxVolume = 0.75;
  private musicVolume = 0.34;
  private ambientVolume = 0.24;
  private notifyVolume = 0.65;
  private notifySounds = true;
  private captionsEnabled = false;
  private captionSeq = 0;
  private captionListeners = new Set<CaptionListener>();

  // Master acoustic bus (compressor + warm stereo hall reverb)
  private masterGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous hearth ambient + ember crackle
  private ambientGain: GainNode | null = null;
  private ambientStarted = false;
  private crackleTimer: number | null = null;

  // Dynamic Lookahead Web Audio Orchestra Sequencer
  private musicScene: MusicScene = 'hearth';
  private musicVibe: MusicVibe = 'auto';
  private musicSchedulerId: number | null = null;
  private nextNoteTime = 0;
  private stepIndex = 0; // 0..15 within bar
  private barIndex = 0;  // 0..3 within 4-bar phrase
  private gestureHooked = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    this.installGestureUnlock();
  }

  private installGestureUnlock(): void {
    if (typeof window === 'undefined' || this.gestureHooked) return;
    this.gestureHooked = true;
    const onFirstGesture = () => {
      this.unlock();
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
  }

  public unlock(): void {
    if (typeof window === 'undefined' || this.muted) return;
    if (this.musicVolume > 0.01 || this.ambientVolume > 0.01) {
      const ctx = this.getCtx(true);
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      this.updateAmbientBus();
      this.updateMusicBus();
    }
  }

  public subscribeCaptions(listener: CaptionListener): () => void {
    this.captionListeners.add(listener);
    return () => {
      this.captionListeners.delete(listener);
    };
  }

  private emitCaption(category: CaptionEvent['category'], text: string): void {
    if (!this.captionsEnabled || this.captionListeners.size === 0) return;
    const evt: CaptionEvent = {
      id: ++this.captionSeq,
      category,
      text,
      at: Date.now(),
    };
    for (const l of this.captionListeners) l(evt);
  }

  public getActiveMusicScene(): MusicScene {
    return this.musicVibe === 'auto' ? this.musicScene : this.musicVibe;
  }

  public getMusicVibe(): MusicVibe {
    return this.musicVibe;
  }

  public setMusicScene(scene: MusicScene): void {
    if (this.musicScene === scene) return;
    this.musicScene = scene;
    if (this.musicVibe === 'auto' && this.musicSchedulerId !== null && !this.muted && this.musicVolume > 0.01) {
      const theme = SCORE_THEMES[this.getActiveMusicScene()];
      this.emitCaption('music', `Score shifted: ${theme.label}`);
    }
  }

  public syncSettings(settings: AudioSettings): void {
    this.muted = settings.muted;
    this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    this.musicVolume = Math.max(0, Math.min(1, settings.musicVolume));
    this.ambientVolume = Math.max(0, Math.min(1, settings.ambientVolume));
    this.notifyVolume = Math.max(0, Math.min(1, settings.notifyVolume));
    this.captionsEnabled = settings.captions;
    this.notifySounds = settings.notifySounds;
    this.musicVibe = settings.musicVibe ?? 'auto';
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    this.updateAmbientBus();
    this.updateMusicBus();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    try {
      localStorage.setItem(MUTE_KEY, val ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    this.updateAmbientBus();
    this.updateMusicBus();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) this.click();
    return this.muted;
  }

  private ensureMasterBus(ctx: AudioContext): void {
    if (this.masterGain && this.reverbSend) return;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -15;
    compressor.knee.value = 16;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.18;

    // Gentle warm oaken body tilt + silky top filter
    const bodyLow = ctx.createBiquadFilter();
    bodyLow.type = 'lowshelf';
    bodyLow.frequency.value = 150;
    bodyLow.gain.value = 2.2;

    const silkHigh = ctx.createBiquadFilter();
    silkHigh.type = 'lowpass';
    silkHigh.frequency.value = 8200;

    const master = ctx.createGain();
    master.gain.value = 0.92;
    master.connect(bodyLow);
    bodyLow.connect(silkHigh);
    silkHigh.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = master;

    // Lush true-stereo stone tavern hall impulse response
    const irLen = Math.floor(ctx.sampleRate * 0.92);
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        const t = i / irLen;
        const env = Math.pow(1 - t, 2.5);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.74 + white * 0.26;
        data[i] = lp * env * 0.62;
      }
    }

    const convolver = ctx.createConvolver();
    convolver.buffer = ir;

    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 2900;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.34;

    const send = ctx.createGain();
    send.gain.value = 1;
    send.connect(convolver);
    convolver.connect(wetFilter);
    wetFilter.connect(wetGain);
    wetGain.connect(master);
    this.reverbSend = send;

    // Shared 1.5s organic pink/brown-tilted noise buffer for transients & hearth crackle
    const noiseLen = Math.floor(ctx.sampleRate * 1.5);
    const nBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nData = nBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < noiseLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      nData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
    }
    this.noiseBuffer = nBuf;
  }

  private getCtx(allowWhenZeroSfx = false): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!allowWhenZeroSfx && this.sfxVolume <= 0.001) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ensureMasterBus(this.ctx);
    return this.ctx;
  }

  private busGain(bus: 'sfx' | 'notify' | 'music' | 'ambient'): number {
    if (bus === 'notify') return this.notifySounds ? this.notifyVolume : 0;
    if (bus === 'music') return this.musicVolume;
    if (bus === 'ambient') return this.ambientVolume;
    return this.sfxVolume;
  }

  private routeNode(node: AudioNode, ctx: AudioContext, wetAmount = 0.2, pan = 0): void {
    let targetNode: AudioNode = node;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      node.connect(panner);
      targetNode = panner;
    }

    if (!this.masterGain) {
      targetNode.connect(ctx.destination);
      return;
    }
    targetNode.connect(this.masterGain);
    if (this.reverbSend && wetAmount > 0) {
      const send = ctx.createGain();
      send.gain.value = wetAmount;
      targetNode.connect(send);
      send.connect(this.reverbSend);
    }
  }

  private updateAmbientBus(): void {
    if (typeof window === 'undefined') return;
    if (this.muted || this.ambientVolume <= 0.01) {
      if (this.ambientGain && this.ctx) {
        this.ambientGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
      }
      if (this.crackleTimer !== null) {
        window.clearInterval(this.crackleTimer);
        this.crackleTimer = null;
      }
      return;
    }
    const ctx = this.getCtx(true);
    if (!ctx) return;
    if (!this.ambientStarted) {
      // Deep warm candlelit forge hearth rumble
      const bufSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (last + 0.024 * white) / 1.024;
        last = data[i];
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(gain);
      this.routeNode(gain, ctx, 0.18);
      src.start();
      this.ambientGain = gain;
      this.ambientStarted = true;
      this.emitCaption('ambient', 'Oaken hearth embers crackling');
    }
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(this.ambientVolume * 0.078, ctx.currentTime, 0.3);
    }

    // Subtle organic wood-ember crackle pops
    if (this.crackleTimer === null) {
      this.crackleTimer = window.setInterval(() => {
        if (this.muted || this.ambientVolume <= 0.01) return;
        if (Math.random() < 0.65) {
          this.noiseBurst(0.018 + Math.random() * 0.022, {
            filterType: 'bandpass',
            startHz: 1800 + Math.random() * 2400,
            endHz: 900 + Math.random() * 600,
            q: 2.2,
            gain: 0.022 + Math.random() * 0.024,
            wet: 0.22,
            bus: 'ambient',
            pan: (Math.random() - 0.5) * 0.65,
          });
        }
      }, 420);
    }
  }

  private updateMusicBus(): void {
    if (typeof window === 'undefined') return;
    if (this.muted || this.musicVolume <= 0.01) {
      if (this.musicSchedulerId !== null) {
        window.clearInterval(this.musicSchedulerId);
        this.musicSchedulerId = null;
      }
      return;
    }
    if (this.musicSchedulerId !== null) return;

    const ctx = this.getCtx(true);
    if (!ctx) return;

    const theme = SCORE_THEMES[this.getActiveMusicScene()];
    this.emitCaption('music', `${theme.label} playing`);
    this.nextNoteTime = ctx.currentTime + 0.06;

    // Sample-accurate lookahead sequencer (runs every 100ms, schedules 240ms ahead)
    this.musicSchedulerId = window.setInterval(() => {
      if (this.muted || this.musicVolume <= 0.01) return;
      const c = this.getCtx(true);
      if (!c || c.state !== 'running') return;

      if (this.nextNoteTime < c.currentTime - 0.35) {
        this.nextNoteTime = c.currentTime + 0.05;
      }

      while (this.nextNoteTime < c.currentTime + 0.24) {
        const activeTheme = SCORE_THEMES[this.getActiveMusicScene()];
        const eighthDur = 60 / activeTheme.bpm / 2; // 8th-note grid (8 steps per bar)
        this.scheduleMusicStep(c, this.nextNoteTime, eighthDur, activeTheme);
        this.nextNoteTime += eighthDur;
        this.stepIndex = (this.stepIndex + 1) % 8;
        if (this.stepIndex === 0) {
          this.barIndex = (this.barIndex + 1) % 4;
        }
      }
    }, 100);
  }

  private scheduleMusicStep(
    ctx: AudioContext,
    atTime: number,
    stepDur: number,
    theme: (typeof SCORE_THEMES)[MusicScene]
  ): void {
    const bar = this.barIndex % 4;
    const step = this.stepIndex % 8;
    const delay = Math.max(0, atTime - ctx.currentTime);
    const barDuration = stepDur * 8;

    // Beat 1: Rich cello drone & warm chamber chord pad + deep frame-drum pulse
    if (step === 0) {
      const bassFreq = theme.chords.bass[bar];
      this.warmPad(bassFreq, barDuration * 0.96, {
        gain: 0.044,
        filterHz: 340,
        endFilterHz: 220,
        attack: 0.16,
        detuneCents: 4,
        delay,
        bus: 'music',
        wet: 0.35,
        waveform: 'filtered-saw',
      });

      const padChord = theme.chords.pad[bar];
      padChord.forEach((freq, idx) => {
        this.warmPad(freq, barDuration * 0.94, {
          gain: idx === 0 ? 0.024 : 0.017,
          filterHz: theme.padFilterHz,
          endFilterHz: theme.padFilterHz * 0.58,
          attack: 0.28,
          detuneCents: idx % 2 === 0 ? -6 : 6,
          delay: delay + idx * 0.018,
          bus: 'music',
          wet: 0.46,
          waveform: 'filtered-saw',
          pan: idx % 2 === 0 ? -0.25 : 0.25,
        });
      });

      // Bodhrán root beat
      this.frameDrum(theme.hasHeavyDrums ? 124 : 96, 44, 0.22, theme.hasHeavyDrums ? 0.08 : 0.045, delay, false);
    }

    // Tavern Lute fingerpicked arpeggio on every 8th note
    const arpFreq = theme.chords.arp[bar][step];
    if (arpFreq) {
      const accent = step % 2 === 0 ? 1 : 0.72;
      this.pluckedLute(arpFreq, stepDur * 2.4, 0.036 * accent, delay, step % 2 === 0 ? -0.28 : 0.28, theme.luteBrightHz);
    }

    // Expressive Celesta / Dulcimer lead motif
    const melFreq = theme.chords.melody[bar][step];
    if (melFreq) {
      this.bellPartial(melFreq, stepDur * 3.1, 0.024, delay, 'music', 0.48, 2.0, 0.14);
    }

    // Percussion groove: subtle leather bodhrán & anvil accents
    if (theme.hasHeavyDrums) {
      if (step === 2 || step === 4 || step === 6) {
        const isSnareLike = step === 4;
        this.frameDrum(isSnareLike ? 148 : 112, 48, 0.16, isSnareLike ? 0.068 : 0.048, delay, isSnareLike);
      }
      if (step === 3 || step === 7) {
        this.frameDrum(190, 90, 0.09, 0.03, delay, true);
      }
      if (theme.hasAnvilAccent && bar === 3 && step === 6) {
        this.anvilTone(587.33, 0.45, 0.018, delay);
      }
    } else {
      if (step === 4) {
        this.frameDrum(92, 48, 0.18, 0.036, delay, false);
      }
      if (step === 2 || step === 6) {
        this.noiseBurst(0.035, {
          filterType: 'bandpass',
          startHz: 1500,
          endHz: 2600,
          q: 1.5,
          gain: 0.015,
          delay,
          wet: 0.25,
          bus: 'music',
          pan: step === 2 ? -0.35 : 0.35,
        });
      }
      if (theme.hasAnvilAccent && bar === 2 && step === 7) {
        this.anvilTone(659.25, 0.36, 0.014, delay);
      }
    }
  }

  /** Resonant medieval plucked lute / harp string (filtered body + fast nail click) */
  private pluckedLute(
    freq: number,
    duration: number,
    gainLevel = 0.04,
    delay = 0,
    pan = 0,
    brightHz = 2600
  ): void {
    const vol = this.busGain('music');
    if (vol <= 0.001) return;
    const ctx = this.getCtx(true);
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const peak = Math.max(0.0001, gainLevel * vol);

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'triangle';
    oscB.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, now);
    oscB.frequency.setValueAtTime(freq, now);
    oscB.detune.setValueAtTime(4, now);

    const oscBMix = ctx.createGain();
    oscBMix.gain.value = 0.32;

    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.Q.value = 1.6;
    bodyFilter.frequency.setValueAtTime(Math.min(brightHz, freq * 6), now);
    bodyFilter.frequency.exponentialRampToValueAtTime(Math.max(220, freq * 1.45), now + Math.min(0.28, duration * 0.55));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscA.connect(bodyFilter);
    oscB.connect(oscBMix);
    oscBMix.connect(bodyFilter);
    bodyFilter.connect(gain);
    this.routeNode(gain, ctx, 0.36, pan);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + duration + 0.04);
    oscB.stop(now + duration + 0.04);
  }

  /** Organic medieval frame drum / bodhrán & leather rim tap */
  private frameDrum(
    startHz: number,
    endHz: number,
    duration: number,
    gainLevel: number,
    delay: number,
    withRimBurst: boolean
  ): void {
    const vol = this.busGain('music');
    if (vol <= 0.001) return;
    const ctx = this.getCtx(true);
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, endHz), now + duration * 0.72);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, gainLevel * vol), now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    this.routeNode(gain, ctx, 0.18, 0);
    osc.start(now);
    osc.stop(now + duration + 0.03);

    if (withRimBurst) {
      this.noiseBurst(0.055, {
        filterType: 'bandpass',
        startHz: 950,
        endHz: 420,
        q: 1.4,
        gain: gainLevel * 0.55,
        delay,
        wet: 0.24,
        bus: 'music',
        pan: 0.15,
      });
    }
  }

  /** Realistic stiff-bar blacksmith anvil harmonics */
  private anvilTone(freq: number, duration: number, gainLevel: number, delay = 0, bus: 'sfx' | 'music' = 'music'): void {
    const vol = this.busGain(bus);
    if (vol <= 0.001) return;
    const ctx = this.getCtx(bus !== 'sfx');
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const ratios = [
      { r: 1.0, a: 0.6, d: 1.0 },
      { r: 2.756, a: 0.45, d: 0.72 },
      { r: 4.07, a: 0.24, d: 0.42 },
      { r: 5.404, a: 0.14, d: 0.28 },
    ];
    for (const part of ratios) {
      const dur = Math.max(0.05, duration * part.d);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * part.r, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(Math.max(0.0001, gainLevel * part.a * vol), now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      this.routeNode(g, ctx, 0.38, 0.12);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }
  }

  /** Smooth filtered synth voice (no harsh raw 8-bit square/saw waves) */
  private warmPad(
    freq: number,
    duration: number,
    opts: {
      gain?: number;
      endFreq?: number;
      filterHz?: number;
      endFilterHz?: number;
      attack?: number;
      detuneCents?: number;
      delay?: number;
      bus?: 'sfx' | 'notify' | 'music';
      wet?: number;
      waveform?: 'sine' | 'triangle' | 'filtered-saw';
      pan?: number;
    } = {}
  ): void {
    const bus = opts.bus ?? 'sfx';
    const vol = this.busGain(bus);
    if (vol <= 0.001) return;
    const ctx = this.getCtx(bus !== 'sfx');
    if (!ctx) return;

    const now = ctx.currentTime + (opts.delay ?? 0);
    const attack = Math.min(duration * 0.45, opts.attack ?? 0.025);
    const peakGain = Math.max(0.0001, (opts.gain ?? 0.07) * vol);

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    if (opts.waveform === 'filtered-saw') {
      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
    } else if (opts.waveform === 'sine') {
      oscA.type = 'sine';
      oscB.type = 'sine';
    } else {
      oscA.type = 'triangle';
      oscB.type = 'sine';
    }

    oscA.frequency.setValueAtTime(freq, now);
    oscB.frequency.setValueAtTime(freq, now);
    oscB.detune.setValueAtTime(opts.detuneCents ?? 7, now);
    if (opts.endFreq !== undefined) {
      const target = Math.max(32, opts.endFreq);
      oscA.frequency.exponentialRampToValueAtTime(target, now + duration);
      oscB.frequency.exponentialRampToValueAtTime(target, now + duration);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(opts.filterHz ?? 1600, now);
    if (opts.endFilterHz !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, opts.endFilterHz), now + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    this.routeNode(gain, ctx, opts.wet ?? 0.22, opts.pan ?? 0);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + duration + 0.04);
    oscB.stop(now + duration + 0.04);
  }

  /** Acoustic-like chime/bell partial cluster (marimba, coin, anvil ring, harp) */
  private bellPartial(
    freq: number,
    duration: number,
    gainLevel = 0.06,
    delay = 0,
    bus: 'sfx' | 'notify' | 'music' = 'sfx',
    wet = 0.34,
    shimmerRatio = 2.0,
    pan = 0
  ): void {
    const vol = this.busGain(bus);
    if (vol <= 0.001) return;
    const ctx = this.getCtx(bus !== 'sfx');
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const partials: Array<{ ratio: number; amp: number; decayMul: number }> = [
      { ratio: 1, amp: 1, decayMul: 1 },
      { ratio: shimmerRatio, amp: 0.32, decayMul: 0.52 },
      { ratio: 3.01, amp: 0.1, decayMul: 0.26 },
    ];

    partials.forEach(({ ratio, amp, decayMul }) => {
      const dur = Math.max(0.04, duration * decayMul);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, now);
      const peak = Math.max(0.0001, gainLevel * amp * vol);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      this.routeNode(gain, ctx, wet, pan);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });
  }

  /** Filtered organic noise transient for parchment, leather, blades, and impacts */
  private noiseBurst(
    duration: number,
    opts: {
      filterType?: BiquadFilterType;
      startHz?: number;
      endHz?: number;
      q?: number;
      gain?: number;
      attack?: number;
      delay?: number;
      wet?: number;
      bus?: 'sfx' | 'notify' | 'music' | 'ambient';
      pan?: number;
    } = {}
  ): void {
    const bus = opts.bus ?? 'sfx';
    const vol = this.busGain(bus);
    if (vol <= 0.001) return;
    const ctx = this.getCtx(bus !== 'sfx');
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.Q.value = opts.q ?? 1.2;
    filter.frequency.setValueAtTime(opts.startHz ?? 1000, now);
    if (opts.endHz !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.endHz), now + duration);
    }

    const gain = ctx.createGain();
    const peak = Math.max(0.0001, (opts.gain ?? 0.08) * vol);
    const atk = Math.min(duration * 0.4, opts.attack ?? 0.006);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    this.routeNode(gain, ctx, opts.wet ?? 0.16, opts.pan ?? 0);

    src.start(now, Math.random() * 0.35, duration + 0.02);
  }

  public click(): void {
    // Crisp carved-oak & brass UI latch tap
    this.warmPad(240, 0.044, { gain: 0.052, endFreq: 118, filterHz: 960, attack: 0.003, wet: 0.08, waveform: 'sine' });
    this.noiseBurst(0.02, { filterType: 'bandpass', startHz: 2100, endHz: 980, q: 1.9, gain: 0.045, wet: 0.07 });
  }

  public buy(): void {
    // Authentic gold coin cluster + leather clasp
    this.warmPad(172, 0.075, { gain: 0.055, endFreq: 96, filterHz: 660, attack: 0.005, wet: 0.14, waveform: 'sine' });
    this.bellPartial(1046.5, 0.15, 0.042, 0.008, 'sfx', 0.28, 2.04, -0.15);
    this.bellPartial(1396.91, 0.18, 0.036, 0.038, 'sfx', 0.3, 2.01, 0.15);
    this.bellPartial(1760.0, 0.24, 0.032, 0.072, 'sfx', 0.34, 2.0, 0.05);
    this.emitCaption('sfx', 'Purchase / Equip chime');
  }

  public sell(): void {
    // Coin pouch clink + cloth rustle
    this.noiseBurst(0.065, { filterType: 'bandpass', startHz: 2300, endHz: 3200, q: 1.4, gain: 0.038, wet: 0.12 });
    this.bellPartial(1174.66, 0.15, 0.04, 0.01, 'sfx', 0.26, 2.02, 0.18);
    this.bellPartial(1567.98, 0.22, 0.036, 0.052, 'sfx', 0.3, 2.0, -0.12);
    this.emitCaption('sfx', 'Sold for gold');
  }

  public reroll(): void {
    // Brisk tavern card-deck riffle (staggered parchment flicks + wood table tap)
    this.noiseBurst(0.055, { filterType: 'bandpass', startHz: 950, endHz: 2300, q: 1.1, gain: 0.055, wet: 0.16, pan: -0.25 });
    this.noiseBurst(0.06, { filterType: 'bandpass', startHz: 1250, endHz: 2650, q: 1.2, gain: 0.05, delay: 0.045, wet: 0.18, pan: 0.0 });
    this.noiseBurst(0.065, { filterType: 'bandpass', startHz: 1500, endHz: 3000, q: 1.3, gain: 0.045, delay: 0.09, wet: 0.2, pan: 0.25 });
    this.warmPad(260, 0.055, { gain: 0.036, endFreq: 330, filterHz: 980, attack: 0.005, delay: 0.08, wet: 0.14 });
    this.emitCaption('sfx', 'Shop refreshed');
  }

  public recruit(): void {
    // Warm medieval horn fifth + steel lock-in
    this.warmPad(196.0, 0.11, { gain: 0.058, endFreq: 261.63, filterHz: 960, attack: 0.008, wet: 0.2, waveform: 'triangle' });
    this.bellPartial(659.25, 0.2, 0.042, 0.015, 'sfx', 0.3, 2.0);
    this.emitCaption('sfx', 'Unit recruited');
  }

  public merge(isStar3 = false): void {
    // Resonant blacksmith anvil strike + steam quench + ascending heroic chord
    this.warmPad(130.81, isStar3 ? 0.45 : 0.3, { gain: 0.088, endFreq: 86, filterHz: 780, attack: 0.004, wet: 0.28, waveform: 'triangle' });
    this.anvilTone(isStar3 ? 587.33 : 493.88, isStar3 ? 0.72 : 0.48, 0.055, 0, 'sfx');
    this.noiseBurst(0.14, { filterType: 'highpass', startHz: 3100, endHz: 1400, q: 0.9, gain: 0.042, delay: 0.035, wet: 0.3 });
    this.bellPartial(587.33, 0.38, 0.048, 0.015, 'sfx', 0.38, 2.0, -0.2);
    this.bellPartial(880.0, 0.44, 0.045, 0.075, 'sfx', 0.42, 2.0, 0.2);
    this.bellPartial(1174.66, 0.56, 0.048, 0.14, 'sfx', 0.46, 2.0, 0);
    if (isStar3) {
      this.bellPartial(1479.98, 0.68, 0.048, 0.2, 'sfx', 0.5, 2.0, -0.22);
      this.bellPartial(1760.0, 0.78, 0.044, 0.27, 'sfx', 0.54, 2.0, 0.22);
      this.emitCaption('sfx', '★3 Golden Ascension fanfare!');
    } else {
      this.emitCaption('sfx', 'Anvil Forge & Merge fanfare');
    }
  }

  public relic(): void {
    // Mythic Vault Relic: cathedral brass fifth + crystalline chime cascade
    this.warmPad(146.83, 0.58, { gain: 0.078, filterHz: 1050, attack: 0.04, waveform: 'filtered-saw', wet: 0.46 });
    this.warmPad(220.0, 0.54, { gain: 0.055, filterHz: 1200, attack: 0.05, delay: 0.04, waveform: 'filtered-saw', wet: 0.46 });
    this.bellPartial(783.99, 0.48, 0.048, 0.02, 'sfx', 0.48, 2.0, -0.25);
    this.bellPartial(1046.5, 0.6, 0.045, 0.1, 'sfx', 0.52, 2.0, 0.25);
    this.bellPartial(1567.98, 0.74, 0.042, 0.18, 'sfx', 0.56, 2.0, 0);
    this.emitCaption('sfx', 'Mythic Vault Relic forged');
  }

  public archetypeIntro(): void {
    // War drum + distant heroic horn fifth
    this.warmPad(82.41, 0.36, { gain: 0.1, endFreq: 52, filterHz: 340, attack: 0.008, wet: 0.28, waveform: 'sine' });
    this.warmPad(220.0, 0.45, { gain: 0.048, filterHz: 1150, attack: 0.045, delay: 0.08, waveform: 'filtered-saw', wet: 0.4 });
    this.warmPad(329.63, 0.52, { gain: 0.042, filterHz: 1280, attack: 0.05, delay: 0.16, waveform: 'filtered-saw', wet: 0.44 });
    this.emitCaption('sfx', 'Tactical Archetype challenger enters');
  }

  public hit(): void {
    // Deep armored thud + crisp leather/shield strike
    const pan = (Math.random() - 0.5) * 0.4;
    this.warmPad(146, 0.11, { gain: 0.095, endFreq: 46, filterHz: 420, attack: 0.004, wet: 0.16, waveform: 'sine', pan });
    this.noiseBurst(0.075, { filterType: 'bandpass', startHz: 1050, endHz: 310, q: 1.1, gain: 0.072, wet: 0.18, pan });
    this.emitCaption('sfx', 'Unit hit');
  }

  public crit(): void {
    // Heavy steel cleave + bright tempered blade ring
    this.warmPad(172, 0.15, { gain: 0.12, endFreq: 40, filterHz: 540, attack: 0.003, wet: 0.24, waveform: 'sine' });
    this.noiseBurst(0.12, { filterType: 'bandpass', startHz: 2600, endHz: 760, q: 0.9, gain: 0.09, wet: 0.28 });
    this.anvilTone(1174.66, 0.24, 0.036, 0.01, 'sfx');
    this.emitCaption('sfx', 'Critical strike!');
  }

  public cast(): void {
    // Swirling arcane breeze + celesta harmonic swell
    this.noiseBurst(0.24, { filterType: 'bandpass', startHz: 420, endHz: 2300, q: 1.7, gain: 0.055, attack: 0.045, wet: 0.38 });
    this.warmPad(392.0, 0.34, { gain: 0.055, endFreq: 587.33, filterHz: 1550, endFilterHz: 2500, attack: 0.035, wet: 0.4 });
    this.bellPartial(880.0, 0.3, 0.036, 0.05, 'sfx', 0.44, 2.0, 0.18);
    this.emitCaption('sfx', 'Ability cast');
  }

  public heal(): void {
    // Warm golden harp/celesta restoration shimmer
    this.bellPartial(587.33, 0.26, 0.04, 0, 'sfx', 0.4, 2.0, -0.2);
    this.bellPartial(739.99, 0.3, 0.038, 0.06, 'sfx', 0.42, 2.0, 0.0);
    this.bellPartial(880.0, 0.36, 0.038, 0.12, 'sfx', 0.44, 2.0, 0.2);
    this.bellPartial(1174.66, 0.42, 0.03, 0.18, 'sfx', 0.46, 2.0, 0.0);
    this.emitCaption('sfx', 'Heal restored');
  }

  public faint(): void {
    // Soft muffled drop & armor settle
    this.warmPad(118, 0.18, { gain: 0.075, endFreq: 48, filterHz: 320, attack: 0.008, wet: 0.22, waveform: 'sine' });
    this.noiseBurst(0.2, { filterType: 'lowpass', startHz: 680, endHz: 180, q: 0.8, gain: 0.05, attack: 0.02, wet: 0.24 });
    this.emitCaption('sfx', 'Unit defeated');
  }

  public roundWin(): void {
    // Heroic tavern brass & dulcimer victory cadence (D major)
    this.warmPad(293.66, 0.36, { gain: 0.055, filterHz: 1180, attack: 0.035, waveform: 'filtered-saw', wet: 0.36 });
    this.warmPad(369.99, 0.36, { gain: 0.052, filterHz: 1280, attack: 0.035, delay: 0.1, waveform: 'filtered-saw', wet: 0.36 });
    this.warmPad(440.0, 0.46, { gain: 0.056, filterHz: 1450, attack: 0.04, delay: 0.2, waveform: 'filtered-saw', wet: 0.4 });
    this.warmPad(587.33, 0.68, { gain: 0.062, filterHz: 1700, attack: 0.05, delay: 0.31, waveform: 'filtered-saw', wet: 0.44 });
    this.bellPartial(1174.66, 0.6, 0.036, 0.32, 'sfx', 0.48, 2.0, -0.2);
    this.bellPartial(1479.98, 0.65, 0.03, 0.39, 'sfx', 0.5, 2.0, 0.2);
    this.emitCaption('sfx', 'Round Victory fanfare');
  }

  public roundLose(): void {
    // Warm low cello/horn resolution instead of harsh buzzer
    this.warmPad(293.66, 0.36, { gain: 0.05, filterHz: 850, attack: 0.04, waveform: 'filtered-saw', wet: 0.35 });
    this.warmPad(261.63, 0.38, { gain: 0.05, filterHz: 760, attack: 0.04, delay: 0.14, waveform: 'filtered-saw', wet: 0.35 });
    this.warmPad(196.0, 0.62, { gain: 0.058, endFreq: 185, filterHz: 580, attack: 0.05, delay: 0.28, waveform: 'filtered-saw', wet: 0.4 });
    this.emitCaption('sfx', 'Round Defeat chord');
  }

  public notify(label = 'Notification alert'): void {
    // Soft modern glass-marimba chime
    this.bellPartial(659.25, 0.2, 0.045, 0, 'notify', 0.34, 2.0);
    this.bellPartial(987.77, 0.28, 0.04, 0.075, 'notify', 0.38, 2.0);
    this.emitCaption('notify', label);
  }

  public woodPlace(): void {
    // Tactile hollow carved-oak piece settling onto a wooden war table
    this.warmPad(175, 0.068, { gain: 0.078, endFreq: 86, filterHz: 620, attack: 0.003, wet: 0.16, waveform: 'triangle' });
    this.noiseBurst(0.034, { filterType: 'bandpass', startHz: 1120, endHz: 420, q: 2.0, gain: 0.058, wet: 0.12 });
    this.emitCaption('sfx', 'Piece placed on board');
  }

  public parchment(): void {
    // Soft parchment scroll/page rustle for Codex, Forge, and shop tabs
    this.noiseBurst(0.09, { filterType: 'bandpass', startHz: 1800, endHz: 3200, q: 0.9, gain: 0.04, attack: 0.015, wet: 0.12 });
    this.emitCaption('sfx', 'Parchment turned');
  }

  public readyPing(): void {
    // Warm double brass bell for co-op partner ready check
    this.bellPartial(698.46, 0.22, 0.048, 0, 'notify', 0.36, 2.0);
    this.bellPartial(1046.5, 0.32, 0.046, 0.095, 'notify', 0.42, 2.0);
    this.emitCaption('notify', 'Co-op partner ready!');
  }

  public error(): void {
    // Gentle muted wooden knock (never harsh square-wave buzz)
    this.warmPad(158, 0.085, { gain: 0.06, endFreq: 105, filterHz: 420, attack: 0.004, wet: 0.12, waveform: 'sine' });
    this.noiseBurst(0.04, { filterType: 'lowpass', startHz: 480, endHz: 220, q: 1.0, gain: 0.04, wet: 0.1 });
    this.emitCaption('sfx', 'Action blocked');
  }
}

export const sfx = new SoundEngine();
