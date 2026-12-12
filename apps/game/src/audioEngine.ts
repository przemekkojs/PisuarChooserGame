import { clampVolume, pickVariant, stepFade } from './audioMath';
import type { HeartState } from './heart';
import { CUE_KEYS, LOOP_KEYS, SOUNDS, THEME_KEY, type Channel, type Cue, type Theme } from './soundCatalog';

/**
 * Fade times (ms). Nothing is ever cut: every stop is one of these fades. The one
 * exception is `cutMusic` (freeze power-up), a deliberate instant silence.
 */
export const STOP_MS = 120;
export const IN_MS = 60;
export const CUE_IN_MS = 15;
export const THEME_XFADE_MS = 1200;
export const THEME_LOOP_XFADE_MS = 1000;
export const HEART_XFADE_MS = 300;
export const HEART_LOOP_XFADE_MS = 150;
export const PAUSE_MS = 250;
/** Music fade-in after a freeze (`restoreMusic`). */
export const MUSIC_RETURN_MS = 600;
/** Oldest one-shots fade out beyond this many (keeps the voice count low). */
const MAX_CUES = 4;

export interface HostVoice {
  setVolume(v: number): void;
  stop(): void;
  readonly durationSec: number;
}
/** What the engine needs from the sound system (Phaser in the game, a fake in tests). */
export interface SoundHost {
  has(key: string): boolean;
  /** Starts a sound; `loop` voices repeat on their own until stopped. Null (or a throw) means silence. */
  start(key: string, loop: boolean, volume: number): HostVoice | null;
}
export const silentHost: SoundHost = { has: () => false, start: () => null };

type Group = 'theme' | 'heart' | 'cue';
interface Voice {
  key: string;
  group: Group;
  tag: string;
  channel: Channel;
  handle: HostVoice;
  fade: number;
  target: number;
  fadeMs: number;
  ageSec: number;
  durationSec: number;
  loopXfadeMs: number;
  successor: boolean;
  lastVolume: number;
}

const CHANNEL_OF = new Map(SOUNDS.map((s) => [s.key, s.channel]));
const SECONDS_OF = new Map(SOUNDS.map((s) => [s.key, s.seconds]));

/** Audio outside any scene: channels (music / game / ui), crossfaded themes, variants, heartbeat, pause ducking. */
export class AudioEngine {
  private voices: Voice[] = [];
  private theme: Theme | null = null;
  private heart: HeartState = 'none';
  private paused = false;
  private pauseFade = 1;
  private musicCut = false;
  /** Multiplier on the music (theme) voices: 0 right after `cutMusic`, back to 1 over MUSIC_RETURN_MS. */
  private cutFade = 1;
  private musicVol = 70;
  private sfxVol = 70;
  private lastVariant = new Map<Cue, string>();
  private off: (() => void) | null = null;

  constructor(
    private host: SoundHost = silentHost,
    private readonly rand: () => number = Math.random,
  ) {}

  setHost(host: SoundHost): void {
    this.host = host;
  }

  /** `register` subscribes a per-frame callback (dt in ms) and returns its unsubscribe. */
  attach(register: (cb: (dtMs: number) => void) => () => void): void {
    this.off?.();
    this.off = register((dt) => this.tick(dt));
  }

  setVolumes(v: { music: number; sfx: number }): void {
    this.musicVol = v.music;
    this.sfxVol = v.sfx;
    this.apply();
  }

  setTheme(theme: Theme | null): void {
    if (theme === this.theme) return;
    const replacing = this.voices.some((v) => v.group === 'theme' && v.target > 0);
    this.fadeOut('theme', theme === null ? STOP_MS : THEME_XFADE_MS);
    this.theme = theme;
    if (theme) this.startLoop('theme', theme, THEME_KEY[theme], replacing ? THEME_XFADE_MS : IN_MS, THEME_LOOP_XFADE_MS);
  }

  playCue(cue: Cue): void {
    const keys = CUE_KEYS[cue];
    const key = pickVariant(keys, this.lastVariant.get(cue) ?? null, this.rand);
    this.lastVariant.set(cue, key);
    const channel = CHANNEL_OF.get(key) ?? 'game';
    if (this.gain(channel) <= 0) return;
    const cues = this.voices.filter((v) => v.group === 'cue' && v.target > 0);
    if (cues.length >= MAX_CUES) {
      cues[0]!.target = 0;
      cues[0]!.fadeMs = STOP_MS;
    }
    this.spawn(key, 'cue', cue, false, 1, CUE_IN_MS, 0);
  }

  setHeart(state: HeartState): void {
    if (state === this.heart) return;
    const replacing = this.voices.some((v) => v.group === 'heart' && v.target > 0);
    this.fadeOut('heart', state === 'none' ? STOP_MS : HEART_XFADE_MS);
    this.heart = state;
    if (state !== 'none') {
      const key = LOOP_KEYS[state === 'slow' ? 'heartSlow' : 'heartFast'];
      this.startLoop('heart', state, key, replacing ? HEART_XFADE_MS : IN_MS, HEART_LOOP_XFADE_MS);
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  /** Silences the music at once (no fade); the theme keeps playing underneath. */
  cutMusic(): void {
    this.musicCut = true;
    this.cutFade = 0;
    this.apply();
  }

  /** Brings the music back after `cutMusic`, fading in over MUSIC_RETURN_MS. */
  restoreMusic(): void {
    this.musicCut = false;
  }

  dispose(): void {
    this.theme = null;
    this.heart = 'none';
    this.fadeOut('theme', STOP_MS);
    this.fadeOut('heart', STOP_MS);
    for (const v of this.voices) {
      v.target = 0;
      v.fadeMs = STOP_MS;
    }
  }

  tick(dtMs: number): void {
    this.pauseFade = stepFade(this.pauseFade, this.paused ? 0 : 1, dtMs, PAUSE_MS);
    this.cutFade = stepFade(this.cutFade, this.musicCut ? 0 : 1, dtMs, MUSIC_RETURN_MS);
    const dtSec = dtMs / 1000;
    for (let i = this.voices.length - 1; i >= 0; i--) {
      const v = this.voices[i]!;
      v.fade = stepFade(v.fade, v.target, dtMs, v.fadeMs);
      v.ageSec += dtSec;
      if (v.group !== 'cue' && v.target > 0 && !v.successor && v.ageSec >= v.durationSec - v.loopXfadeMs / 1000) {
        v.successor = true;
        this.spawn(v.key, v.group, v.tag, true, 1, v.loopXfadeMs, v.loopXfadeMs);
        v.target = 0;
        v.fadeMs = v.loopXfadeMs;
      }
      const ended = v.group === 'cue' && v.ageSec >= v.durationSec + 0.05;
      if ((v.target === 0 && v.fade <= 0) || ended) {
        safe(() => v.handle.stop());
        this.voices.splice(i, 1);
      }
    }
    this.apply();
  }

  // ---- internals ---------------------------------------------------------

  private startLoop(group: Group, tag: string, key: string, fadeMs: number, loopXfadeMs: number): void {
    this.spawn(key, group, tag, true, 1, fadeMs, loopXfadeMs);
  }

  private spawn(key: string, group: Group, tag: string, loop: boolean, target: number, fadeMs: number, loopXfadeMs: number): void {
    if (!this.host.has(key)) return;
    const channel = CHANNEL_OF.get(key) ?? 'game';
    try {
      const fade = fadeMs <= 0 ? target : 0;
      const handle = this.host.start(key, loop, 0);
      if (!handle) return;
      const dur = handle.durationSec > 0 ? handle.durationSec : (SECONDS_OF.get(key) ?? 1);
      const v: Voice = {
        key, group, tag, channel, handle, fade, target, fadeMs, ageSec: 0, durationSec: dur,
        loopXfadeMs, successor: false, lastVolume: -1,
      };
      this.voices.push(v);
      this.applyVoice(v);
    } catch {
      // audio is optional polish: a failing host is silence
    }
  }

  private fadeOut(group: Group, ms: number): void {
    for (const v of this.voices) {
      if (v.group !== group) continue;
      v.target = 0;
      v.fadeMs = ms;
    }
  }

  private gain(channel: Channel): number {
    return clampVolume(channel === 'music' ? this.musicVol : this.sfxVol);
  }

  private apply(): void {
    for (const v of this.voices) this.applyVoice(v);
  }

  private applyVoice(v: Voice): void {
    const duck = v.group === 'cue' ? 1 : v.group === 'theme' ? this.pauseFade * this.cutFade : this.pauseFade;
    const vol = this.gain(v.channel) * duck * v.fade;
    if (vol === v.lastVolume) return;
    v.lastVolume = vol;
    safe(() => v.handle.setVolume(vol));
  }
}

function safe(fn: () => void): void {
  try {
    fn();
  } catch {
    // ignore
  }
}

export const audio = new AudioEngine();
