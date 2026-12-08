import { describe, expect, it } from 'vitest';
import {
  coerceSettings,
  createSettingsStore,
  defaultSettings,
  getSettings,
  installSettings,
  SETTINGS_KEY,
} from '../src/settings';
import { STORAGE_KEY, type StorageBackend } from '../src/storage';

function memoryBackend(initial: Record<string, string> = {}): StorageBackend & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    get: async (k) => data[k] ?? null,
    set: async (k, v) => {
      data[k] = v;
    },
  };
}

describe('defaults and coerce', () => {
  it('defaults to volume 70 and the reduced-motion preference', () => {
    expect(defaultSettings(false)).toEqual({ musicVolume: 70, sfxVolume: 70, animationsDisabled: false, tutorialSeen: false });
    expect(defaultSettings(true)).toEqual({ musicVolume: 70, sfxVolume: 70, animationsDisabled: true, tutorialSeen: false });
  });

  it.each([null, 'abc', 42, [], undefined])('garbage %j -> defaults', (raw) => {
    expect(coerceSettings(raw, false)).toEqual(defaultSettings(false));
  });

  it('clamps and rounds the volume', () => {
    expect(coerceSettings({ musicVolume: 101 }, false).musicVolume).toBe(100);
    expect(coerceSettings({ musicVolume: -5 }, false).musicVolume).toBe(0);
    expect(coerceSettings({ musicVolume: 33.7 }, false).musicVolume).toBe(34);
    expect(coerceSettings({ musicVolume: Number.NaN }, false).musicVolume).toBe(70);
    expect(coerceSettings({ musicVolume: 'x' }, false).musicVolume).toBe(70);
  });

  it('ignores a non-boolean animationsDisabled', () => {
    expect(coerceSettings({ animationsDisabled: 'yes' }, true).animationsDisabled).toBe(true);
    expect(coerceSettings({ animationsDisabled: false }, true).animationsDisabled).toBe(false);
  });
});

describe('settings store', () => {
  it('loads defaults from an empty backend', async () => {
    const s = createSettingsStore(memoryBackend(), false);
    await s.load();
    expect(s.get()).toEqual(defaultSettings(false));
  });

  it('restores saved settings', async () => {
    const b = memoryBackend({ [SETTINGS_KEY]: JSON.stringify({ musicVolume: 20, animationsDisabled: true }) });
    const s = createSettingsStore(b, false);
    await s.load();
    expect(s.get()).toEqual({ musicVolume: 20, sfxVolume: 70, animationsDisabled: true, tutorialSeen: false });
  });

  it('survives corrupted JSON', async () => {
    const s = createSettingsStore(memoryBackend({ [SETTINGS_KEY]: '{not json' }), true);
    await s.load();
    expect(s.get()).toEqual(defaultSettings(true));
  });

  it('update persists, notifies and can be unsubscribed', async () => {
    const b = memoryBackend();
    const s = createSettingsStore(b, false);
    await s.load();
    const seen: number[] = [];
    const off = s.subscribe((x) => seen.push(x.musicVolume));
    await s.update({ musicVolume: 20 });
    expect(seen).toEqual([20]);
    expect(JSON.parse(b.data[SETTINGS_KEY]!)).toEqual({ musicVolume: 20, sfxVolume: 70, animationsDisabled: false, tutorialSeen: false });
    off();
    await s.update({ musicVolume: 30 });
    expect(seen).toEqual([20]);
  });

  it('clamps an out-of-range update', async () => {
    const s = createSettingsStore(memoryBackend(), false);
    await s.load();
    await s.update({ musicVolume: 500 });
    expect(s.get().musicVolume).toBe(100);
  });

  it('never touches the save key (balance/records)', async () => {
    const b = memoryBackend({ [STORAGE_KEY]: '{"balance":5}' });
    const s = createSettingsStore(b, false);
    await s.load();
    await s.update({ animationsDisabled: true });
    expect(b.data[STORAGE_KEY]).toBe('{"balance":5}');
  });
});

describe('installed store', () => {
  it('getSettings returns defaults until installed, then the store value', async () => {
    expect(getSettings().musicVolume).toBe(70);
    const s = createSettingsStore(memoryBackend(), false);
    await s.load();
    await s.update({ musicVolume: 10 });
    installSettings(s);
    expect(getSettings().musicVolume).toBe(10);
  });
});

describe('tutorialSeen', () => {
  it('only a real boolean counts', () => {
    expect(coerceSettings({ tutorialSeen: 'yes' }, false).tutorialSeen).toBe(false);
    expect(coerceSettings({ tutorialSeen: true }, false).tutorialSeen).toBe(true);
    expect(coerceSettings({ musicVolume: 30, animationsDisabled: true }, false)).toEqual({
      musicVolume: 30,
      sfxVolume: 70,
      animationsDisabled: true,
      tutorialSeen: false,
    });
  });

  it('update persists under SETTINGS_KEY only', async () => {
    const b = memoryBackend({ [STORAGE_KEY]: 'save' });
    const s = createSettingsStore(b, false);
    await s.load();
    await s.update({ tutorialSeen: true });
    expect(b.data[STORAGE_KEY]).toBe('save');
    expect(JSON.parse(b.data[SETTINGS_KEY]!).tutorialSeen).toBe(true);
  });
});

describe('sfxVolume', () => {
  it('clamps and ignores garbage', () => {
    expect(coerceSettings({ sfxVolume: 150 }, false).sfxVolume).toBe(100);
    expect(coerceSettings({ sfxVolume: -5 }, false).sfxVolume).toBe(0);
    expect(coerceSettings({ sfxVolume: 'x' }, false).sfxVolume).toBe(70);
    expect(coerceSettings({ sfxVolume: Number.NaN }, false).sfxVolume).toBe(70);
    expect(coerceSettings({}, false).sfxVolume).toBe(70);
  });
  it('update persists under SETTINGS_KEY only', async () => {
    const b = memoryBackend({ [STORAGE_KEY]: 'save' });
    const s = createSettingsStore(b, false);
    await s.load();
    await s.update({ sfxVolume: 20 });
    expect(b.data[STORAGE_KEY]).toBe('save');
    expect(JSON.parse(b.data[SETTINGS_KEY]!).sfxVolume).toBe(20);
  });
});
