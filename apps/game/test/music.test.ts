import { describe, expect, it, vi } from 'vitest';
import { MusicPlayer, musicGain, type MusicScene } from '../src/music';

describe('musicGain', () => {
  it.each([
    [0, 0],
    [100, 1],
    [70, 0.7],
    [150, 1],
    [-3, 0],
    [Number.NaN, 0],
  ])('%s -> %s', (v, g) => expect(musicGain(v)).toBeCloseTo(g));
});

function fakeScene(exists = true) {
  const sound = { play: vi.fn(), stop: vi.fn(), setVolume: vi.fn() };
  const add = vi.fn(() => sound);
  const scene: MusicScene = { cache: { audio: { exists: () => exists } }, sound: { add } };
  return { scene, sound, add };
}

describe('MusicPlayer', () => {
  it('starts a single looping track and ignores a second attach', () => {
    const p = new MusicPlayer();
    const a = fakeScene();
    const b = fakeScene();
    p.attach(a.scene);
    p.attach(b.scene);
    expect(a.add).toHaveBeenCalledTimes(1);
    expect(a.add).toHaveBeenCalledWith('music_loop', { loop: true, volume: 0.7 });
    expect(a.sound.play).toHaveBeenCalledTimes(1);
    expect(b.add).not.toHaveBeenCalled();
  });

  it('applies volume live, 0 included', () => {
    const p = new MusicPlayer();
    const a = fakeScene();
    p.attach(a.scene);
    p.setVolume(40);
    expect(a.sound.setVolume).toHaveBeenLastCalledWith(0.4);
    p.setVolume(0);
    expect(a.sound.setVolume).toHaveBeenLastCalledWith(0);
  });

  it('remembers the volume set before attach', () => {
    const p = new MusicPlayer();
    p.setVolume(20);
    const a = fakeScene();
    p.attach(a.scene);
    expect(a.add).toHaveBeenCalledWith('music_loop', { loop: true, volume: 0.2 });
  });

  it('does nothing when the file is missing', () => {
    const p = new MusicPlayer();
    const a = fakeScene(false);
    expect(() => p.attach(a.scene)).not.toThrow();
    expect(a.add).not.toHaveBeenCalled();
  });

  it('survives a throwing sound manager', () => {
    const p = new MusicPlayer();
    const scene: MusicScene = {
      cache: { audio: { exists: () => true } },
      sound: { add: () => { throw new Error('locked'); } },
    };
    expect(() => p.attach(scene)).not.toThrow();
    expect(() => p.setVolume(10)).not.toThrow();
  });

  it('stop stops the track and allows a later attach', () => {
    const p = new MusicPlayer();
    const a = fakeScene();
    p.attach(a.scene);
    p.stop();
    expect(a.sound.stop).toHaveBeenCalled();
    const b = fakeScene();
    p.attach(b.scene);
    expect(b.add).toHaveBeenCalledTimes(1);
  });
});
