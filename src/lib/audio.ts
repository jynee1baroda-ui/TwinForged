import { AudioSettings } from './preferences';

export interface CaptionEvent {
  id: number;
  category: 'sfx' | 'notify' | 'ambient' | 'music';
  text: string;
  at: number;
}

const MUTE_KEY = 'twinforge_muted_v1';
type CaptionListener = (evt: CaptionEvent) => void;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private sfxVolume = 0.75;
  private musicVolume = 0;
  private ambientVolume = 0;
  private notifyVolume = 0.65;
  private notifySounds = true;
  private captionsEnabled = false;
  private captionSeq = 0;
  private captionListeners = new Set<CaptionListener>();

  // Master acoustic bus (compressor + subtle hall reverb)
  private masterGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous ambient & music nodes
  private ambientGain: GainNode | null = null;
  private ambientStarted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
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

  public syncSettings(settings: AudioSettings): void {
    this.muted = settings.muted;
    this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    this.musicVolume = Math.max(0, Math.min(1, settings.musicVolume));
    this.ambientVolume = Math.max(0, Math.min(1, settings.ambientVolume));
    this.notifyVolume = Math.max(0, Math.min(1, settings.notifyVolume));
    this.captionsEnabled = settings.captions;
    this.notifySounds = settings.notifySounds;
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
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;

    const master = ctx.createGain();
    master.gain.value = 0.92;
    master.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = master;

    // Build a smooth warm room/hall impulse response for realistic depth
    const irLen = Math.floor(ctx.sampleRate * 0.68);
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        const t = i / irLen;
        const env = Math.pow(1 - t, 2.7);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env * 0.65;
      }
    }

    const convolver = ctx.createConvolver();
    convolver.buffer = ir;

    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 2600;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.3;

    const send = ctx.createGain();
    send.gain.value = 1;
    send.connect(convolver);
    convolver.connect(wetFilter);
    wetFilter.connect(wetGain);
    wetGain.connect(master);
    this.reverbSend = send;

    // Shared 1.5s pink/brown-tilted noise buffer for organic transients & whooshes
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

  private busGain(bus: 'sfx' | 'notify' | 'music'): number {
    if (bus === 'notify') return this.notifySounds ? this.notifyVolume : 0;
    if (bus === 'music') return this.musicVolume;
    return this.sfxVolume;
  }

  private routeNode(node: AudioNode, ctx: AudioContext, wetAmount = 0.2): void {
    if (!this.masterGain) {
      node.connect(ctx.destination);
      return;
    }
    node.connect(this.masterGain);
    if (this.reverbSend && wetAmount > 0) {
      const send = ctx.createGain();
      send.gain.value = wetAmount;
      node.connect(send);
      send.connect(this.reverbSend);
    }
  }

  private updateAmbientBus(): void {
    if (typeof window === 'undefined') return;
    if (this.muted || this.ambientVolume <= 0.01) {
      if (this.ambientGain && this.ctx) {
        this.ambientGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
      }
      return;
    }
    const ctx = this.getCtx(true);
    if (!ctx) return;
    if (!this.ambientStarted) {
      // Cozy deep twilight forge hearth & subtle breeze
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
      filter.frequency.value = 280;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(gain);
      this.routeNode(gain, ctx, 0.15);
      src.start();
      this.ambientGain = gain;
      this.ambientStarted = true;
      this.emitCaption('ambient', 'Twilight forge hearth active');
    }
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(this.ambientVolume * 0.085, ctx.currentTime, 0.3);
    }
  }

  private updateMusicBus(): void {
    if (typeof window === 'undefined') return;
    if (this.muted || this.musicVolume <= 0.01) {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      return;
    }
    if (this.musicTimer !== null) return;

    // Warm cinematic ambient chord progression (Am9 -> Fmaj7 -> Dm9 -> Em7)
    const chords: number[][] = [
      [110.0, 220.0, 261.63, 329.63, 493.88],
      [87.31, 174.61, 220.0, 261.63, 329.63],
      [73.42, 146.83, 220.0, 261.63, 329.63],
      [82.41, 164.81, 246.94, 293.66, 392.0],
    ];
    const harpNotes = [523.25, 493.88, 440.0, 392.0, 587.33, 440.0, 329.63, 392.0];

    this.emitCaption('music', 'Ambient forge strings playing');

    const playBar = () => {
      if (this.muted || this.musicVolume <= 0.01) return;
      const ctx = this.getCtx(true);
      if (!ctx) return;
      const chord = chords[this.musicStep % chords.length];
      chord.forEach((freq, idx) => {
        this.warmPad(freq, 3.6, {
          gain: idx === 0 ? 0.028 : 0.016,
          filterHz: idx === 0 ? 320 : 880,
          attack: 0.9,
          detuneCents: idx % 2 === 0 ? -5 : 5,
          delay: idx * 0.04,
          bus: 'music',
          wet: 0.45,
        });
      });

      const harpA = harpNotes[this.musicStep % harpNotes.length];
      const harpB = harpNotes[(this.musicStep + 2) % harpNotes.length];
      this.bellPartial(harpA, 1.4, 0.018, 0.45, 'music', 0.5);
      this.bellPartial(harpB, 1.6, 0.014, 1.65, 'music', 0.5);
      this.musicStep += 1;
    };

    playBar();
    this.musicTimer = window.setInterval(playBar, 3200);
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
    this.routeNode(gain, ctx, opts.wet ?? 0.22);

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
    shimmerRatio = 2.0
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
      this.routeNode(gain, ctx, wet);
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
      bus?: 'sfx' | 'notify';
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
    this.routeNode(gain, ctx, opts.wet ?? 0.16);

    src.start(now, Math.random() * 0.35, duration + 0.02);
  }

  public click(): void {
    // Soft wooden/stone tactile UI tap (subtle, zero retro beep)
    this.warmPad(230, 0.042, { gain: 0.05, endFreq: 120, filterHz: 900, attack: 0.004, wet: 0.08, waveform: 'sine' });
    this.noiseBurst(0.022, { filterType: 'bandpass', startHz: 1900, endHz: 950, q: 1.8, gain: 0.045, wet: 0.06 });
  }

  public buy(): void {
    // Tactile coin & leather clasp equip
    this.warmPad(165, 0.075, { gain: 0.055, endFreq: 95, filterHz: 620, attack: 0.005, wet: 0.12, waveform: 'sine' });
    this.bellPartial(880, 0.16, 0.045, 0.01, 'sfx', 0.28, 2.02);
    this.bellPartial(1318.5, 0.22, 0.036, 0.045, 'sfx', 0.32, 2.0);
    this.emitCaption('sfx', 'Purchase / Equip chime');
  }

  public sell(): void {
    // Light coin pouch clink + cloth rustle
    this.noiseBurst(0.06, { filterType: 'bandpass', startHz: 2200, endHz: 3100, q: 1.4, gain: 0.035, wet: 0.1 });
    this.bellPartial(1046.5, 0.15, 0.042, 0.01, 'sfx', 0.26, 2.01);
    this.bellPartial(1567.98, 0.22, 0.034, 0.05, 'sfx', 0.3, 2.0);
    this.emitCaption('sfx', 'Sold for gold');
  }

  public reroll(): void {
    // Parchment / card deck shuffle sweep
    this.noiseBurst(0.075, { filterType: 'bandpass', startHz: 900, endHz: 2400, q: 1.1, gain: 0.06, wet: 0.16 });
    this.noiseBurst(0.08, { filterType: 'bandpass', startHz: 1300, endHz: 2800, q: 1.2, gain: 0.05, delay: 0.05, wet: 0.18 });
    this.warmPad(240, 0.055, { gain: 0.035, endFreq: 310, filterHz: 950, attack: 0.005, delay: 0.06, wet: 0.12 });
    this.emitCaption('sfx', 'Shop refreshed');
  }

  public recruit(): void {
    // Crisp leather-and-steel recruitment horn + lock-in
    this.warmPad(196.0, 0.09, { gain: 0.055, endFreq: 246.94, filterHz: 920, attack: 0.008, wet: 0.18, waveform: 'triangle' });
    this.bellPartial(659.25, 0.18, 0.04, 0.015, 'sfx', 0.28, 2.0);
    this.emitCaption('sfx', 'Unit recruited');
  }

  public merge(isStar3 = false): void {
    // Blacksmith anvil ring + warm ascending forge chord (richer golden triad for ★3)
    this.noiseBurst(0.065, { filterType: 'bandpass', startHz: 2600, endHz: 1100, q: 1.4, gain: 0.07, wet: 0.28 });
    this.warmPad(146.83, isStar3 ? 0.42 : 0.28, { gain: 0.08, endFreq: 110, filterHz: 820, attack: 0.006, wet: 0.28, waveform: 'triangle' });
    this.bellPartial(587.33, 0.36, 0.05, 0.01, 'sfx', 0.36, 2.42);
    this.bellPartial(880.0, 0.42, 0.045, 0.06, 'sfx', 0.4, 2.0);
    this.bellPartial(1174.66, 0.55, 0.048, 0.13, 'sfx', 0.44, 2.0);
    if (isStar3) {
      this.bellPartial(1479.98, 0.65, 0.048, 0.19, 'sfx', 0.5, 2.0);
      this.bellPartial(1760.0, 0.72, 0.042, 0.25, 'sfx', 0.52, 2.0);
      this.emitCaption('sfx', '★3 Golden Ascension fanfare!');
    } else {
      this.emitCaption('sfx', 'Merge / Forge fanfare');
    }
  }

  public relic(): void {
    // Mythic Vault Relic resonance: deep cathedral brass + crystalline bell
    this.warmPad(130.81, 0.52, { gain: 0.075, filterHz: 950, attack: 0.04, waveform: 'filtered-saw', wet: 0.45 });
    this.bellPartial(783.99, 0.45, 0.048, 0.02, 'sfx', 0.46, 2.0);
    this.bellPartial(1046.5, 0.58, 0.045, 0.1, 'sfx', 0.5, 2.0);
    this.bellPartial(1567.98, 0.7, 0.042, 0.18, 'sfx', 0.54, 2.0);
    this.emitCaption('sfx', 'Mythic Vault Relic forged');
  }

  public archetypeIntro(): void {
    // Low tactical war drum + distant horn fifth
    this.warmPad(82.41, 0.34, { gain: 0.095, endFreq: 55, filterHz: 320, attack: 0.008, wet: 0.25, waveform: 'sine' });
    this.warmPad(220.0, 0.42, { gain: 0.045, filterHz: 1100, attack: 0.045, delay: 0.08, waveform: 'filtered-saw', wet: 0.38 });
    this.warmPad(329.63, 0.48, { gain: 0.04, filterHz: 1200, attack: 0.05, delay: 0.16, waveform: 'filtered-saw', wet: 0.42 });
    this.emitCaption('sfx', 'Tactical Archetype challenger enters');
  }

  public hit(): void {
    // Deep armored thud + natural impact transient (zero harsh square/saw buzz)
    this.warmPad(142, 0.11, { gain: 0.1, endFreq: 46, filterHz: 420, attack: 0.004, wet: 0.16, waveform: 'sine' });
    this.noiseBurst(0.075, { filterType: 'bandpass', startHz: 980, endHz: 290, q: 1.1, gain: 0.075, wet: 0.18 });
    this.emitCaption('sfx', 'Unit hit');
  }

  public crit(): void {
    // Heavy cinematic cleave + bright steel ring
    this.warmPad(168, 0.14, { gain: 0.12, endFreq: 40, filterHz: 520, attack: 0.003, wet: 0.22, waveform: 'sine' });
    this.noiseBurst(0.11, { filterType: 'bandpass', startHz: 2400, endHz: 720, q: 0.9, gain: 0.09, wet: 0.26 });
    this.bellPartial(1174.66, 0.2, 0.04, 0.012, 'sfx', 0.3, 2.75);
    this.emitCaption('sfx', 'Critical strike!');
  }

  public cast(): void {
    // Shimmering arcane air whoosh + warm harmonic swell
    this.noiseBurst(0.22, { filterType: 'bandpass', startHz: 420, endHz: 2100, q: 1.6, gain: 0.055, attack: 0.045, wet: 0.35 });
    this.warmPad(392.0, 0.32, { gain: 0.055, endFreq: 587.33, filterHz: 1500, endFilterHz: 2400, attack: 0.035, wet: 0.38 });
    this.bellPartial(783.99, 0.28, 0.035, 0.05, 'sfx', 0.42, 2.0);
    this.emitCaption('sfx', 'Ability cast');
  }

  public heal(): void {
    // Gentle harp/chime restoration shimmer
    this.bellPartial(587.33, 0.24, 0.04, 0, 'sfx', 0.38, 2.0);
    this.bellPartial(739.99, 0.28, 0.036, 0.06, 'sfx', 0.4, 2.0);
    this.bellPartial(880.0, 0.34, 0.036, 0.12, 'sfx', 0.42, 2.0);
    this.emitCaption('sfx', 'Heal restored');
  }

  public faint(): void {
    // Soft muffled drop & armor settle
    this.warmPad(118, 0.18, { gain: 0.075, endFreq: 48, filterHz: 320, attack: 0.008, wet: 0.22, waveform: 'sine' });
    this.noiseBurst(0.2, { filterType: 'lowpass', startHz: 680, endHz: 180, q: 0.8, gain: 0.05, attack: 0.02, wet: 0.24 });
    this.emitCaption('sfx', 'Unit defeated');
  }

  public roundWin(): void {
    // Lush warm brass/strings victory cadence (D major)
    this.warmPad(293.66, 0.34, { gain: 0.055, filterHz: 1150, attack: 0.035, waveform: 'filtered-saw', wet: 0.35 });
    this.warmPad(369.99, 0.34, { gain: 0.05, filterHz: 1250, attack: 0.035, delay: 0.1, waveform: 'filtered-saw', wet: 0.35 });
    this.warmPad(440.0, 0.44, { gain: 0.055, filterHz: 1400, attack: 0.04, delay: 0.2, waveform: 'filtered-saw', wet: 0.38 });
    this.warmPad(587.33, 0.65, { gain: 0.06, filterHz: 1650, attack: 0.05, delay: 0.31, waveform: 'filtered-saw', wet: 0.42 });
    this.bellPartial(1174.66, 0.55, 0.035, 0.32, 'sfx', 0.45, 2.0);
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
    this.warmPad(175, 0.065, { gain: 0.075, endFreq: 88, filterHz: 620, attack: 0.003, wet: 0.14, waveform: 'triangle' });
    this.noiseBurst(0.032, { filterType: 'bandpass', startHz: 1100, endHz: 420, q: 2.0, gain: 0.055, wet: 0.1 });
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
