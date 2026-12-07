// Deterministic, idempotent generator of the PLACEHOLDER audio (silent WAV files).
// Images are hand-maintained SVG files in apps/game/public/assets (see assets/ASSETS.md).
// Run: node apps/game/scripts/generate-assets.mjs   (outputs are committed)
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const pub = fileURLToPath(new URL('../public/', import.meta.url));
mkdirSync(resolve(pub, 'audio'), { recursive: true });

// Silence of `seconds` (default 0.2 s): 16-bit PCM mono 22050 Hz.
function wav(seconds = 0.2) {
  const rate = 22050;
  const samples = Math.round(rate * seconds);
  const dataLen = samples * 2;
  const b = Buffer.alloc(44 + dataLen);
  b.write('RIFF', 0, 'ascii'); b.writeUInt32LE(36 + dataLen, 4); b.write('WAVE', 8, 'ascii');
  b.write('fmt ', 12, 'ascii'); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36, 'ascii'); b.writeUInt32LE(dataLen, 40);
  return b;
}
for (const k of ['door_open', 'pick_good', 'pick_bad', 'pick_occupied', 'timeout', 'perk', 'tick']) {
  writeFileSync(resolve(pub, 'audio', `${k}.wav`), wav());
}
// Placeholder looping music: 2 s of silence (the real track replaces the file).
writeFileSync(resolve(pub, 'audio', 'music_loop.wav'), wav(2));
console.log('assets generated');
