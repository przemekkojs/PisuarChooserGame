import Phaser from 'phaser';
import type { HostVoice, SoundHost } from './audioEngine';

/** Phaser's global sound manager as the engine's host. */
export function createPhaserHost(game: Phaser.Game): SoundHost {
  return {
    has: (key) => game.cache.audio.exists(key),
    start(key, loop, volume): HostVoice | null {
      const sound = game.sound.add(key, { loop, volume });
      sound.play();
      return {
        durationSec: sound.duration,
        setVolume: (v) => (sound as Phaser.Sound.WebAudioSound).setVolume(v),
        stop: () => {
          sound.stop();
          sound.destroy();
        },
      };
    },
  };
}

/** Per-frame callback source for the engine: the game's step event (survives scene changes). */
export function gameTicker(game: Phaser.Game): (cb: (dtMs: number) => void) => () => void {
  return (cb) => {
    const fn = (): void => cb(Math.min(game.loop.delta, 100));
    game.events.on(Phaser.Core.Events.POST_STEP, fn);
    return () => game.events.off(Phaser.Core.Events.POST_STEP, fn);
  };
}
