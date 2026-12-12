import { PART_NAMES, RIGS, RIG_KINDS, partTextureKey } from './scene/rigData';
import type { PartName, RigKind } from './scene/rigData';
import { SOUNDS } from './soundCatalog';

/** Phaser-free: the ONLY source of asset paths (relative, Vite base './'). */
export interface AssetManifest {
  images: Record<string, string>;
  sounds: Record<string, string>;
}

/** One entry per cut-out part texture (`${kind}_body|head|arm`); both arms share the `arm` texture. */
function rigPartEntries<T>(value: (key: string, part: PartName, kind: RigKind) => T): Record<string, T> {
  const out: Record<string, T> = {};
  for (const kind of RIG_KINDS) {
    for (const part of PART_NAMES) {
      const key = partTextureKey(kind, part);
      if (!(key in out)) out[key] = value(key, part, kind);
    }
  }
  return out;
}

/** Image sizes (SVG viewBox, px) used when rasterising; see assets/ASSETS.md. */
export const IMAGE_SIZES: Record<string, { w: number; h: number }> = {
  door: { w: 700, h: 1100 },
  hand: { w: 220, h: 220 },
  urinal: { w: 160, h: 280 },
  floor_wet: { w: 200, h: 60 },
  floor_pee: { w: 200, h: 60 },
  urinal_oos: { w: 160, h: 280 },
  person_late: { w: 160, h: 420 },
  cleaner: { w: 160, h: 420 },
  shadow: { w: 160, h: 280 },
  gift_box: { w: 160, h: 160 },
  bg_wall: { w: 1920, h: 1080 },
  bg_floor: { w: 1920, h: 380 },
  hero: { w: 220, h: 420 },
  hero_wet: { w: 220, h: 420 },
  ...rigPartEntries((_key, part, kind) => ({ w: RIGS[kind].parts[part].w, h: RIGS[kind].parts[part].h })),
};

/** Sounds already replaced by a real recording (default: the silent placeholder .wav). */
const REAL_AUDIO_EXT: Record<string, string> = { music_menu: 'ogg' };

export const ASSET_MANIFEST: AssetManifest = {
  images: {
    door: 'assets/door.svg',
    hand: 'assets/hand.svg',
    urinal: 'assets/urinal.svg',
    floor_wet: 'assets/floor_wet.svg',
    floor_pee: 'assets/floor_pee.svg',
    urinal_oos: 'assets/urinal_oos.svg',
    person_late: 'assets/person_late.svg',
    cleaner: 'assets/cleaner.svg',
    shadow: 'assets/shadow.svg',
    gift_box: 'assets/gift_box.svg',
    bg_wall: 'assets/bg_wall.svg',
    bg_floor: 'assets/bg_floor.svg',
    hero: 'assets/hero.svg',
    hero_wet: 'assets/hero_wet.svg',
    ...rigPartEntries((key) => `assets/${key}.svg`),
  },
  sounds: Object.fromEntries(SOUNDS.map((x) => [x.key, `audio/${x.key}.${REAL_AUDIO_EXT[x.key] ?? 'wav'}`])),
};
