import type { KeyboardProfile } from '../models/keyboard/themes';

interface ThockConfig {
  sounds: {
    default: { down: string[]; up?: string[] };
    space?: { down: string[]; up?: string[] };
    enter?: { down: string[]; up?: string[] };
    backspace?: { down: string[]; up?: string[] };
  };
}

interface MechvibesSingleDef {
  timing: Array<[number, number]>;
}

interface MechvibesMultiDef {
  audio_file: string;
  timing: Array<[number, number]>;
}

interface MechvibesConfig {
  definition_method: 'single' | 'multi';
  audio_file?: string;
  definitions: Record<string, MechvibesSingleDef | MechvibesMultiDef>;
}

interface LoadedSlice {
  buffer: AudioBuffer;
  offsetSec: number;
  durationSec?: number;
}

interface LoadedPack {
  profile: KeyboardProfile;
  downByKey: Map<string, LoadedSlice[]>;
  upByKey: Map<string, LoadedSlice[]>;
  defaultDown: LoadedSlice[];
  defaultUp: LoadedSlice[];
  spaceDown: LoadedSlice[];
  spaceUp: LoadedSlice[];
  enterDown: LoadedSlice[];
  enterUp: LoadedSlice[];
  backspaceDown: LoadedSlice[];
  backspaceUp: LoadedSlice[];
  shiftDown: LoadedSlice[];
  shiftUp: LoadedSlice[];
}

export class KeyboardAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private packs = new Map<string, Promise<LoadedPack>>();
  private activeProfileId: string | null = null;
  private activePack: LoadedPack | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.002;
      this.compressor.release.value = 0.08;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.92;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private unlockedIos = false;

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!this.unlockedIos) {
      this.unlockedIos = true;
      try {
        // Play a 1-sample silent buffer to reliably unlock Web Audio on iOS Safari
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore if context isn't ready yet
      }
    }
  }

  public async setProfile(profile: KeyboardProfile): Promise<void> {
    this.activeProfileId = profile.id;
    const pack = await this.loadPack(profile);
    if (this.activeProfileId === profile.id) {
      this.activePack = pack;
    }
  }

  public preload(profile: KeyboardProfile): void {
    void this.loadPack(profile);
  }

  private loadPack(profile: KeyboardProfile): Promise<LoadedPack> {
    const existing = this.packs.get(profile.id);
    if (existing) return existing;

    const promise = this.fetchAndDecodePack(profile).catch((err) => {
      console.error(`Failed loading soundpack ${profile.id}:`, err);
      this.packs.delete(profile.id);
      throw err;
    });
    this.packs.set(profile.id, promise);
    return promise;
  }

  private async decodeUrl(url: string): Promise<AudioBuffer> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const arrayBuffer = await res.arrayBuffer();
    const ctx = this.ensureContext();
    return ctx.decodeAudioData(arrayBuffer.slice(0));
  }

  private async fetchAndDecodePack(profile: KeyboardProfile): Promise<LoadedPack> {
    const configRes = await fetch(`${profile.basePath}/config.json`);
    if (!configRes.ok) throw new Error(`Missing config.json for ${profile.id}`);
    const rawConfig = await configRes.json();

    const pack: LoadedPack = {
      profile,
      downByKey: new Map(),
      upByKey: new Map(),
      defaultDown: [],
      defaultUp: [],
      spaceDown: [],
      spaceUp: [],
      enterDown: [],
      enterUp: [],
      backspaceDown: [],
      backspaceUp: [],
      shiftDown: [],
      shiftUp: [],
    };

    if (profile.format === 'thock-multi') {
      const cfg = rawConfig as ThockConfig;
      const loadList = async (files?: string[]): Promise<LoadedSlice[]> => {
        if (!files || !files.length) return [];
        const buffers = await Promise.all(files.map((f) => this.decodeUrl(`${profile.basePath}/${f}`)));
        return buffers.map((buffer) => ({ buffer, offsetSec: 0 }));
      };

      const [dd, du, sd, su, ed, eu, bd, bu] = await Promise.all([
        loadList(cfg.sounds.default.down),
        loadList(cfg.sounds.default.up),
        loadList(cfg.sounds.space?.down),
        loadList(cfg.sounds.space?.up),
        loadList(cfg.sounds.enter?.down),
        loadList(cfg.sounds.enter?.up),
        loadList(cfg.sounds.backspace?.down),
        loadList(cfg.sounds.backspace?.up),
      ]);

      pack.defaultDown = dd;
      pack.defaultUp = du;
      pack.spaceDown = sd;
      pack.spaceUp = su;
      pack.enterDown = ed;
      pack.enterUp = eu;
      pack.backspaceDown = bd;
      pack.backspaceUp = bu;
      return pack;
    }

    const cfg = rawConfig as MechvibesConfig;

    if (profile.format === 'mechvibes-single' && cfg.audio_file) {
      const buffer = await this.decodeUrl(`${profile.basePath}/${cfg.audio_file}`);
      const genericPool: LoadedSlice[] = [];
      const genericUpPool: LoadedSlice[] = [];

      for (const [keyName, def] of Object.entries(cfg.definitions)) {
        const timing = (def as MechvibesSingleDef).timing;
        if (!timing || timing.length === 0) continue;

        const [dStart, dEnd] = timing[0];
        const downSlice: LoadedSlice = {
          buffer,
          offsetSec: Math.max(0, dStart / 1000),
          durationSec: Math.max(0.025, (dEnd - dStart) / 1000),
        };
        pack.downByKey.set(keyName, [downSlice]);

        let upSlice: LoadedSlice | null = null;
        if (timing.length > 1) {
          const [uStart, uEnd] = timing[1];
          if (uEnd > uStart) {
            upSlice = {
              buffer,
              offsetSec: Math.max(0, uStart / 1000),
              durationSec: Math.max(0.02, (uEnd - uStart) / 1000),
            };
            pack.upByKey.set(keyName, [upSlice]);
          }
        }

        if (keyName === 'Generic' || keyName.startsWith('Key')) {
          genericPool.push(downSlice);
          if (upSlice) genericUpPool.push(upSlice);
        }
        if (keyName === 'Space') {
          pack.spaceDown.push(downSlice);
          if (upSlice) pack.spaceUp.push(upSlice);
        } else if (keyName === 'Enter') {
          pack.enterDown.push(downSlice);
          if (upSlice) pack.enterUp.push(upSlice);
        } else if (keyName === 'Backspace') {
          pack.backspaceDown.push(downSlice);
          if (upSlice) pack.backspaceUp.push(upSlice);
        } else if (keyName === 'ShiftLeft' || keyName === 'ShiftRight') {
          pack.shiftDown.push(downSlice);
          if (upSlice) pack.shiftUp.push(upSlice);
        }
      }

      pack.defaultDown = genericPool.length > 0 ? genericPool : [...pack.downByKey.values()].flat();
      pack.defaultUp = genericUpPool;
      return pack;
    }

    // mechvibes-multi: per-key audio files (e.g. aula_f75)
    const bufferCache = new Map<string, Promise<AudioBuffer>>();
    const getBuffer = (filename: string): Promise<AudioBuffer> => {
      let p = bufferCache.get(filename);
      if (!p) {
        p = this.decodeUrl(`${profile.basePath}/${filename}`);
        bufferCache.set(filename, p);
      }
      return p;
    };

    const entries = Object.entries(cfg.definitions);
    await Promise.all(
      entries.map(async ([keyName, rawDef]) => {
        const def = rawDef as MechvibesMultiDef;
        if (!def.audio_file || !def.timing || def.timing.length === 0) return;
        const buffer = await getBuffer(def.audio_file);
        const [dStart, dEnd] = def.timing[0];
        const slice: LoadedSlice = {
          buffer,
          offsetSec: Math.max(0, dStart / 1000),
          durationSec: Math.max(0.03, (dEnd - dStart) / 1000),
        };
        pack.downByKey.set(keyName, [slice]);
        if (keyName === 'Space') pack.spaceDown.push(slice);
        else if (keyName === 'Enter') pack.enterDown.push(slice);
        else if (keyName === 'Backspace') pack.backspaceDown.push(slice);
        else if (keyName === 'ShiftLeft' || keyName === 'ShiftRight') pack.shiftDown.push(slice);
        else if (keyName.startsWith('Key') || keyName.startsWith('Digit')) {
          pack.defaultDown.push(slice);
        }
      }),
    );

    if (pack.defaultDown.length === 0) {
      pack.defaultDown = [...pack.downByKey.values()].flat();
    }
    return pack;
  }

  private pickSlice(pack: LoadedPack, code: string, phase: 'down' | 'up'): LoadedSlice | null {
    const pickRandom = (arr: LoadedSlice[]): LoadedSlice | null =>
      arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)] : null;

    if (phase === 'down') {
      // Avoid rotary knob clicks on Escape if present in studio packs
      const direct = code === 'Escape' && pack.profile.id === 'reaper' ? undefined : pack.downByKey.get(code);
      if (direct && direct.length > 0) {
        // For multi-variant feel, occasionally blend in neighbor variant from generic pool on repeats
        return pickRandom(direct);
      }
      if (code === 'Space' && pack.spaceDown.length > 0) return pickRandom(pack.spaceDown);
      if (code === 'Enter' && pack.enterDown.length > 0) return pickRandom(pack.enterDown);
      if (code === 'Backspace' && pack.backspaceDown.length > 0) return pickRandom(pack.backspaceDown);
      if ((code === 'ShiftLeft' || code === 'ShiftRight') && pack.shiftDown.length > 0) return pickRandom(pack.shiftDown);
      return pickRandom(pack.defaultDown);
    }

    const directUp = code === 'Escape' && pack.profile.id === 'reaper' ? undefined : pack.upByKey.get(code);
    if (directUp && directUp.length > 0) return pickRandom(directUp);
    if (code === 'Space' && pack.spaceUp.length > 0) return pickRandom(pack.spaceUp);
    if (code === 'Enter' && pack.enterUp.length > 0) return pickRandom(pack.enterUp);
    if (code === 'Backspace' && pack.backspaceUp.length > 0) return pickRandom(pack.backspaceUp);
    if ((code === 'ShiftLeft' || code === 'ShiftRight') && pack.shiftUp.length > 0) return pickRandom(pack.shiftUp);
    return pickRandom(pack.defaultUp);
  }

  /**
   * Plays a key-down or key-up sample with subtle stereo panning & organic micro-variation.
   * @param code DOM KeyboardEvent.code (e.g. 'KeyA', 'Space')
   * @param phase 'down' | 'up'
   * @param panX Normalized X position on board (-1 left .. +1 right)
   */
  public play(code: string, phase: 'down' | 'up', panX = 0): void {
    const pack = this.activePack;
    if (!pack) return;
    const ctx = this.ensureContext();
    if (!this.compressor) return;

    const slice = this.pickSlice(pack, code, phase);
    if (!slice) return;

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = slice.buffer;

    // Organic pitch variation so rapid typing never sounds robotic
    const pitchJitter = phase === 'down' ? 1 + (Math.random() - 0.5) * 0.042 : 1 + (Math.random() - 0.5) * 0.05;
    source.playbackRate.value = pack.profile.woodResonance ? pitchJitter * 0.88 : pitchJitter;

    const gainNode = ctx.createGain();
    const baseGain = pack.profile.audioGain * (phase === 'down' ? 1.0 : 0.62);
    const velJitter = 0.92 + Math.random() * 0.14;
    gainNode.gain.setValueAtTime(baseGain * velJitter, now);

    // Subtle soft fade-out tail for sliced sprite samples to eliminate clicks
    if (slice.durationSec !== undefined) {
      const endTime = now + slice.durationSec / source.playbackRate.value;
      gainNode.gain.setValueAtTime(baseGain * velJitter, Math.max(now, endTime - 0.006));
      gainNode.gain.linearRampToValueAtTime(0.0001, endTime);
    }

    let tailNode: AudioNode = source;

    // Warm hollow walnut body resonance for the Wood profile
    if (pack.profile.woodResonance) {
      const lowBody = ctx.createBiquadFilter();
      lowBody.type = 'peaking';
      lowBody.frequency.value = 260;
      lowBody.Q.value = 2.4;
      lowBody.gain.value = 6.5;

      const midKnock = ctx.createBiquadFilter();
      midKnock.type = 'peaking';
      midKnock.frequency.value = 690;
      midKnock.Q.value = 2.1;
      midKnock.gain.value = 4.2;

      const tameHighs = ctx.createBiquadFilter();
      tameHighs.type = 'lowpass';
      tameHighs.frequency.value = 3400;

      tailNode.connect(lowBody);
      lowBody.connect(midKnock);
      midKnock.connect(tameHighs);
      tailNode = tameHighs;
    }

    tailNode.connect(gainNode);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.34, Math.min(0.34, panX * 0.34));
      gainNode.connect(panner);
      panner.connect(this.compressor);
    } else {
      gainNode.connect(this.compressor);
    }

    if (slice.durationSec !== undefined) {
      // Slight extra slack so playback finishes after ramp
      source.start(now, slice.offsetSec, slice.durationSec + 0.015);
    } else {
      source.start(now, slice.offsetSec);
    }
  }
}
