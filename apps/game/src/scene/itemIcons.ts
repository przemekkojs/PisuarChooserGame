import type Phaser from 'phaser';
import type { ShopItemId } from '@pisuar/core';

/**
 * Placeholder power-up icons drawn from shapes (no art yet), centred on
 * (cx, cy) and about `size` px across. Shared by the shop and the in-game bar.
 */
const OUT = 0x0b0d12;

export function drawItemIcon(g: Phaser.GameObjects.Graphics, id: ShopItemId, cx: number, cy: number, size: number): void {
  const s = size / 100; // shapes tuned for a 100 px icon
  const lw = Math.max(3, 5 * s);
  g.lineStyle(lw, OUT, 1);
  switch (id) {
    case 'hint': {
      // Yellow arrow pointing down.
      g.fillStyle(0xf5c542, 1);
      const pts = [
        { x: cx - 16 * s, y: cy - 44 * s }, { x: cx + 16 * s, y: cy - 44 * s }, { x: cx + 16 * s, y: cy },
        { x: cx + 38 * s, y: cy }, { x: cx, y: cy + 44 * s }, { x: cx - 38 * s, y: cy }, { x: cx - 16 * s, y: cy },
      ];
      g.fillPoints(pts, true);
      g.strokePoints(pts, true);
      break;
    }
    case 'skip':
      // Two green chevrons.
      g.fillStyle(0x3f9b4a, 1);
      for (const dx of [-22, 14]) {
        const pts = [
          { x: cx + (dx - 18) * s, y: cy - 38 * s }, { x: cx + (dx + 26) * s, y: cy }, { x: cx + (dx - 18) * s, y: cy + 38 * s },
        ];
        g.fillPoints(pts, true);
        g.strokePoints(pts, true);
      }
      break;
    case 'pants': {
      // Blue trousers: waistband and two legs.
      g.fillStyle(0x2f6fb5, 1);
      const pts = [
        { x: cx - 34 * s, y: cy - 40 * s }, { x: cx + 34 * s, y: cy - 40 * s }, { x: cx + 38 * s, y: cy + 44 * s },
        { x: cx + 8 * s, y: cy + 44 * s }, { x: cx, y: cy - 6 * s }, { x: cx - 8 * s, y: cy + 44 * s },
        { x: cx - 38 * s, y: cy + 44 * s },
      ];
      g.fillPoints(pts, true);
      g.strokePoints(pts, true);
      g.fillStyle(0x1d4a7d, 1);
      g.fillRect(cx - 34 * s, cy - 40 * s, 68 * s, 12 * s);
      break;
    }
    case 'freeze1':
    case 'freeze2':
    case 'freeze3': {
      // One, two or three ice-blue hourglasses (Zamrożenie I / II / III).
      const n = id === 'freeze1' ? 1 : id === 'freeze2' ? 2 : 3;
      const k = n === 1 ? 1 : n === 2 ? 0.72 : 0.56;
      const pitch = n === 2 ? 46 : 34;
      for (let i = 0; i < n; i++) hourglass(g, cx + (i - (n - 1) / 2) * pitch * s, cy, s * k);
      break;
    }
    case 'plugs':
      plugs(g, cx, cy, s);
      break;
    case 'mop':
      mop(g, cx, cy, s);
      break;
    case 'cleaner':
      mop(g, cx - 14 * s, cy, s * 0.85);
      plugs(g, cx + 22 * s, cy + 20 * s, s * 0.6);
      break;
    case 'starter':
    case 'mysteryBox': {
      // Gift box with a ribbon.
      const body = id === 'starter' ? 0xd35400 : 0x8e44ad;
      g.fillStyle(body, 1);
      g.fillRect(cx - 38 * s, cy - 14 * s, 76 * s, 56 * s);
      g.strokeRect(cx - 38 * s, cy - 14 * s, 76 * s, 56 * s);
      g.fillRect(cx - 44 * s, cy - 32 * s, 88 * s, 20 * s);
      g.strokeRect(cx - 44 * s, cy - 32 * s, 88 * s, 20 * s);
      g.fillStyle(0xf5c542, 1);
      g.fillRect(cx - 8 * s, cy - 32 * s, 16 * s, 74 * s);
      g.fillCircle(cx - 14 * s, cy - 40 * s, 10 * s);
      g.fillCircle(cx + 14 * s, cy - 40 * s, 10 * s);
      g.strokeCircle(cx - 14 * s, cy - 40 * s, 10 * s);
      g.strokeCircle(cx + 14 * s, cy - 40 * s, 10 * s);
      break;
    }
  }
}

/** Hourglass ~56×92 px at s = 1: wooden caps, glass, ice-blue sand. */
function hourglass(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number): void {
  const lw = Math.max(2, 5 * s);
  g.lineStyle(lw, OUT, 1);
  const top = [{ x: cx - 22 * s, y: cy - 38 * s }, { x: cx + 22 * s, y: cy - 38 * s }, { x: cx, y: cy }];
  const bot = [{ x: cx, y: cy }, { x: cx + 22 * s, y: cy + 38 * s }, { x: cx - 22 * s, y: cy + 38 * s }];
  g.fillStyle(0xe8f7ff, 1);
  g.fillPoints(top, true);
  g.fillPoints(bot, true);
  // Sand: a little left on top, a heap below.
  g.fillStyle(0x4fc3f7, 1);
  g.fillTriangle(cx - 9 * s, cy - 14 * s, cx + 9 * s, cy - 14 * s, cx, cy);
  g.fillTriangle(cx, cy + 16 * s, cx + 18 * s, cy + 34 * s, cx - 18 * s, cy + 34 * s);
  g.strokePoints(top, true);
  g.strokePoints(bot, true);
  g.fillStyle(0x8a5a2b, 1);
  for (const y of [-46, 38]) {
    g.fillRect(cx - 28 * s, cy + y * s, 56 * s, 8 * s);
    g.strokeRect(cx - 28 * s, cy + y * s, 56 * s, 8 * s);
  }
}

/** Two pink nose plugs. */
function plugs(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number): void {
  g.fillStyle(0xf28cb1, 1);
  g.lineStyle(Math.max(3, 5 * s), OUT, 1);
  for (const dx of [-18, 18]) {
    g.fillRoundedRect(cx + (dx - 12) * s, cy - 26 * s, 24 * s, 52 * s, 10 * s);
    g.strokeRoundedRect(cx + (dx - 12) * s, cy - 26 * s, 24 * s, 52 * s, 10 * s);
  }
}

/** Brown stick with a grey mop head. */
function mop(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number): void {
  g.lineStyle(Math.max(3, 5 * s), OUT, 1);
  g.fillStyle(0x8a5a2b, 1);
  g.fillRect(cx - 5 * s, cy - 46 * s, 10 * s, 62 * s);
  g.strokeRect(cx - 5 * s, cy - 46 * s, 10 * s, 62 * s);
  g.fillStyle(0xc9d3dc, 1);
  const pts = [
    { x: cx - 10 * s, y: cy + 14 * s }, { x: cx + 10 * s, y: cy + 14 * s },
    { x: cx + 32 * s, y: cy + 46 * s }, { x: cx - 32 * s, y: cy + 46 * s },
  ];
  g.fillPoints(pts, true);
  g.strokePoints(pts, true);
}
