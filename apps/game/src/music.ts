/** Background music: one looping track, volume 0-100 from the settings. Never throws. */

export const MUSIC_KEY = 'music_loop';

/** 0-100 -> 0-1; out-of-range is clamped, NaN is silence. */
export function musicGain(volume: number): number {
  if (!Number.isFinite(volume)) return 0;
  return Math.min(100, Math.max(0, volume)) / 100;
}

export interface MusicSound {
  play(): unknown;
  stop(): unknown;
  setVolume(v: number): unknown;
}

/** The slice of Phaser.Scene the player needs (keeps it testable without Phaser). */
export interface MusicScene {
  cache: { audio: { exists(key: string): boolean } };
  sound: { add(key: string, config: { loop: boolean; volume: number }): MusicSound };
}

export class MusicPlayer {
  private volume = 70;
  private sound: MusicSound | null = null;

  /** Starts the loop once; the sound manager is game-global, so later scenes keep it playing. */
  attach(scene: MusicScene): void {
    if (this.sound) return;
    try {
      if (!scene.cache.audio.exists(MUSIC_KEY)) return;
      const sound = scene.sound.add(MUSIC_KEY, { loop: true, volume: musicGain(this.volume) });
      sound.play();
      this.sound = sound;
    } catch {
      // Audio is optional polish (locked context, no device, undecodable file).
    }
  }

  setVolume(v: number): void {
    this.volume = v;
    try {
      this.sound?.setVolume(musicGain(v));
    } catch {
      // ignore
    }
  }

  stop(): void {
    try {
      this.sound?.stop();
    } catch {
      // ignore
    }
    this.sound = null;
  }
}

export const music = new MusicPlayer();
