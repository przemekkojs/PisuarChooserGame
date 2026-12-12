// Deterministic, idempotent generator of the PLACEHOLDER audio (silent WAV files).
// Images are hand-maintained SVG files in apps/game/public/assets (see assets/ASSETS.md).
// Run: node apps/game/scripts/generate-assets.mjs   (outputs are committed)
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const pub = fileURLToPath(new URL('../public/', import.meta.url));
mkdirSync(resolve(pub, 'audio'), { recursive: true });

// Own copy of key -> seconds (the .mjs cannot import the TS catalogue); test/assets.test.ts checks it matches.
const LENGTHS = {
  music_menu: 30, music_game: 30, music_peed: 30,
  relief_1: 1, relief_2: 1, relief_3: 1, displeasure_1: 1, displeasure_2: 1, displeasure_3: 1,
  creak_1: 1, creak_2: 1, creak_3: 1, peed_sting: 2, heart_slow: 3, heart_fast: 5,
  pop: 0.5, btn_green: 0.3, btn_yellow: 0.3, btn_red: 0.3, pick_occupied: 0.3, tick: 0.1,
  shop_denied: 0.5, shop_bought: 0.5, pu_none: 0.5, pu_used: 0.5, pu_hint: 0.5, pu_skip: 0.5,
  pu_pants: 0.5, pu_freeze: 0.5, pu_freeze_end: 0.5, pu_plugs: 0.5, pu_mop: 0.5, pu_cleaner: 0.5,
  gift_won: 0.5, gift_open: 0.5, gift_coins: 0.5, gift_powerup: 0.7,
};

// Silence of `seconds`: 16-bit PCM mono 8000 Hz (small files; the real sounds replace them).
function wav(seconds) {
  const rate = 8000;
  const samples = Math.round(rate * seconds);
  const dataLen = samples * 2;
  const b = Buffer.alloc(44 + dataLen);
  b.write('RIFF', 0, 'ascii'); b.writeUInt32LE(36 + dataLen, 4); b.write('WAVE', 8, 'ascii');
  b.write('fmt ', 12, 'ascii'); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36, 'ascii'); b.writeUInt32LE(dataLen, 40);
  return b;
}
const REAL = new Set(['music_menu']); // replaced by real .ogg files, no placeholder
for (const [k, seconds] of Object.entries(LENGTHS)) {
  if (REAL.has(k)) continue;
  writeFileSync(resolve(pub, 'audio', `${k}.wav`), wav(seconds));
}
console.log('assets generated');
