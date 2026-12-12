import { describe, expect, it } from 'vitest';
import { AudioEngine, MUSIC_RETURN_MS, STOP_MS, THEME_XFADE_MS, PAUSE_MS, type HostVoice, type SoundHost } from '../src/audioEngine';

interface FakeVoice extends HostVoice {
  key: string;
  loop: boolean;
  volume: number;
  stopped: boolean;
}
function fakeHost(opts: { has?: boolean; throws?: boolean; nullVoice?: boolean; durationSec?: number } = {}) {
  const voices: FakeVoice[] = [];
  const host: SoundHost = {
    has: () => opts.has ?? true,
    start(key, loop, volume) {
      if (opts.throws) throw new Error('boom');
      if (opts.nullVoice) return null;
      const v: FakeVoice = {
        key, loop, volume, stopped: false,
        durationSec: opts.durationSec ?? 30,
        setVolume(x) { v.volume = x; },
        stop() { v.stopped = true; },
      };
      voices.push(v);
      return v;
    },
  };
  const live = () => voices.filter((v) => !v.stopped);
  return { host, voices, live };
}
const run = (e: AudioEngine, ms: number, step = 20) => {
  for (let t = 0; t < ms; t += step) e.tick(step);
};

describe('themes', () => {
  it('same theme twice starts one voice', () => {
    const f = fakeHost();
    const e = new AudioEngine(f.host);
    e.setTheme('menu');
    e.setTheme('menu');
    run(e, 200);
    expect(f.voices).toHaveLength(1);
  });

  it('crossfades to another theme and stops the old voice only after its fade', () => {
    const f = fakeHost();
    const e = new AudioEngine(f.host);
    e.setTheme('menu');
    run(e, 200);
    e.setTheme('game');
    run(e, 400);
    expect(f.voices[0]!.stopped).toBe(false);
    run(e, THEME_XFADE_MS);
    expect(f.voices[0]!.stopped).toBe(true);
    expect(f.voices[1]!.volume).toBeCloseTo(0.7);
  });

  it('A -> B -> A mid crossfade leaves exactly one live voice, never louder than the setting', () => {
    const f = fakeHost();
    const e = new AudioEngine(f.host);
    e.setTheme('menu');
    run(e, 200);
    e.setTheme('game');
    run(e, 300);
    e.setTheme('menu');
    for (let t = 0; t < 3000; t += 20) {
      e.tick(20);
      for (const v of f.live()) expect(v.volume).toBeLessThanOrEqual(0.7 + 1e-9);
    }
    expect(f.live()).toHaveLength(1);
    expect(f.live()[0]!.key).toBe('music_menu');
  });

  it('loops with an overlapping second voice and stops the first after the crossfade', () => {
    const f = fakeHost({ durationSec: 30 });
    const e = new AudioEngine(f.host);
    e.setTheme('menu');
    run(e, 28900);
    expect(f.voices).toHaveLength(1);
    run(e, 300);
    expect(f.voices).toHaveLength(2);
    expect(f.voices[1]!.key).toBe('music_menu');
    run(e, 1200);
    expect(f.voices[0]!.stopped).toBe(true);
  });

  it('null fades the music out without a hard cut', () => {
    const f = fakeHost();
    const e = new AudioEngine(f.host);
    e.setTheme('menu');
    run(e, 200);
    e.setTheme(null);
    e.tick(STOP_MS / 2);
    expect(f.voices[0]!.stopped).toBe(false);
    run(e, STOP_MS);
    expect(f.voices[0]!.stopped).toBe(true);
  });
});

describe('cues and volumes', () => {
  it('never plays the same variant twice in a row', () => {
    const f = fakeHost();
    const e = new AudioEngine(f.host, () => 0);
    for (let i = 0; i < 6; i++) e.playCue('relief');
    for (let i = 1; i < f.voices.length; i++) expect(f.voices[i]!.key).not.toBe(f.voices[i - 1]!.key);
  });

  it('channel volumes apply and garbage is clamped', () => {
    const f = fakeHost();
    const e = new AudioEngine(f.host);
    e.setTheme('menu');
    e.setVolumes({ music: 0, sfx: 100 });
    e.playCue('pop');
    run(e, 200);
    expect(f.voices[0]!.volume).toBe(0);
    expect(f.voices[1]!.volume).toBeCloseTo(1);
    for (const bad of [Number.NaN, -5, 150]) {
      expect(() => {
        e.setVolumes({ music: bad, sfx: bad });
        run(e, 40);
      }).not.toThrow();
    }
    e.setVolumes({ music: 70, sfx: 0 });
    const n = f.voices.length;
    e.playCue('pop');
    expect(f.voices).toHaveLength(n);
  });

  it('a failing host is silence', () => {
    for (const opts of [{ has: false }, { throws: true }, { nullVoice: true }]) {
      const e = new AudioEngine(fakeHost(opts).host);
      expect(() => {
        e.setTheme('menu');
        e.playCue('relief');
        e.setHeart('slow');
        e.setPaused(true);
        run(e, 500);
        e.dispose();
        run(e, 500);
      }).not.toThrow();
    }
  });
});

describe('pause and heart', () => {
  it('pause ducks music and heart loops but not ui cues; resume restores', () => {
    const f = fakeHost();
    const e = new AudioEngine(f.host);
    e.setTheme('game');
    e.setHeart('slow');
    run(e, 400);
    e.setPaused(true);
    run(e, PAUSE_MS + 20);
    expect(f.voices.map((v) => v.volume)).toEqual([0, 0]);
    e.playCue('pop');
    e.tick(10);
    expect(f.voices[2]!.volume).toBeGreaterThan(0);
    run(e, 100);
    expect(f.voices[2]!.volume).toBeCloseTo(0.7);
    e.setPaused(false);
    run(e, PAUSE_MS + 20);
    expect(f.voices[0]!.volume).toBeCloseTo(0.7);
  });

  it('pausing without a theme, twice, is harmless', () => {
    const e = new AudioEngine(fakeHost().host);
    expect(() => {
      e.setPaused(true);
      e.setPaused(true);
      run(e, 400);
    }).not.toThrow();
  });

  it('heart crossfades slow -> fast and none fades out', () => {
    const f = fakeHost();
    const e = new AudioEngine(f.host);
    e.setHeart('slow');
    run(e, 200);
    e.setHeart('fast');
    run(e, 500);
    expect(f.voices[0]!.stopped).toBe(true);
    expect(f.voices[1]!.key).toBe('heart_fast');
    e.setHeart('none');
    e.tick(STOP_MS / 2);
    expect(f.voices[1]!.stopped).toBe(false);
    run(e, STOP_MS);
    expect(f.live()).toHaveLength(0);
  });

  it('dispose fades everything and stops it', () => {
    const f = fakeHost();
    const e = new AudioEngine(f.host);
    e.setTheme('menu');
    e.setHeart('fast');
    run(e, 200);
    e.dispose();
    e.tick(10);
    expect(f.live().length).toBeGreaterThan(0);
    run(e, 300);
    expect(f.live()).toHaveLength(0);
  });
});

describe('freeze music cut', () => {
  it('cuts the music at once (no fade), leaves cues alone, and fades back in over MUSIC_RETURN_MS', () => {
    expect(MUSIC_RETURN_MS).toBe(600);
    const f = fakeHost();
    const e = new AudioEngine(f.host);
    e.setTheme('game');
    run(e, 200);
    const music = f.voices[0]!;
    expect(music.volume).toBeCloseTo(0.7);
    e.cutMusic();
    expect(music.volume).toBe(0);
    expect(music.stopped).toBe(false);
    e.playCue('pop');
    run(e, 100);
    expect(music.volume).toBe(0);
    expect(f.voices[1]!.volume).toBeGreaterThan(0);
    e.restoreMusic();
    run(e, MUSIC_RETURN_MS / 2);
    expect(music.volume).toBeGreaterThan(0.2);
    expect(music.volume).toBeLessThan(0.5);
    run(e, MUSIC_RETURN_MS / 2 + 20);
    expect(music.volume).toBeCloseTo(0.7);
  });

  it('a theme started while cut stays silent until restored; restore without a cut is harmless', () => {
    const f = fakeHost();
    const e = new AudioEngine(f.host);
    e.restoreMusic();
    e.cutMusic();
    e.setTheme('menu');
    run(e, 300);
    expect(f.voices[0]!.volume).toBe(0);
    e.restoreMusic();
    run(e, MUSIC_RETURN_MS + 40);
    expect(f.voices[0]!.volume).toBeCloseTo(0.7);
  });
});
