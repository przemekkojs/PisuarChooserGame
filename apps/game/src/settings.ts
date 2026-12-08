import type { StorageBackend } from './storage';

export const SETTINGS_KEY = 'pisuar-chooser-settings-v1';

export interface Settings {
  /** 0-100. */
  musicVolume: number;
  /** 0-100, effects (game + UI sounds). */
  sfxVolume: number;
  animationsDisabled: boolean;
  /** Set once the tutorial was finished or its skip confirmed. */
  tutorialSeen: boolean;
}

const DEFAULT_VOLUME = 70;

export function defaultSettings(reducedMotion: boolean): Settings {
  return { musicVolume: DEFAULT_VOLUME, sfxVolume: DEFAULT_VOLUME, animationsDisabled: reducedMotion, tutorialSeen: false };
}

function volume(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return DEFAULT_VOLUME;
  return Math.min(100, Math.max(0, Math.round(v)));
}

/** Never throws: anything unusable falls back to the defaults. */
export function coerceSettings(raw: unknown, reducedMotion: boolean): Settings {
  const d = defaultSettings(reducedMotion);
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return d;
  const o = raw as Record<string, unknown>;
  return {
    musicVolume: 'musicVolume' in o ? volume(o.musicVolume) : d.musicVolume,
    sfxVolume: 'sfxVolume' in o ? volume(o.sfxVolume) : d.sfxVolume,
    animationsDisabled: typeof o.animationsDisabled === 'boolean' ? o.animationsDisabled : d.animationsDisabled,
    tutorialSeen: o.tutorialSeen === true,
  };
}

export interface SettingsStore {
  load(): Promise<void>;
  get(): Readonly<Settings>;
  update(patch: Partial<Settings>): Promise<void>;
  subscribe(fn: (s: Readonly<Settings>) => void): () => void;
}

export function createSettingsStore(backend: StorageBackend, reducedMotion: boolean): SettingsStore {
  let current = defaultSettings(reducedMotion);
  const listeners = new Set<(s: Readonly<Settings>) => void>();
  return {
    async load() {
      try {
        const raw = await backend.get(SETTINGS_KEY);
        current = raw === null ? defaultSettings(reducedMotion) : coerceSettings(JSON.parse(raw), reducedMotion);
      } catch {
        current = defaultSettings(reducedMotion);
      }
    },
    get: () => current,
    async update(patch) {
      current = coerceSettings({ ...current, ...patch }, reducedMotion);
      for (const fn of [...listeners]) fn(current);
      try {
        await backend.set(SETTINGS_KEY, JSON.stringify(current));
      } catch {
        // persistence is best-effort; never break the game
      }
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

let installed: SettingsStore | null = null;

/** Boot installs the loaded store; until then the defaults are returned. */
export function installSettings(store: SettingsStore): void {
  installed = store;
}

export function getSettings(): Readonly<Settings> {
  return installed ? installed.get() : defaultSettings(false);
}

export function getSettingsStore(): SettingsStore | null {
  return installed;
}
