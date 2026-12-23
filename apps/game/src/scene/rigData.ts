import type { OccupantKind, Board } from '@pisuar/core';

export type RigKind = 'hero' | 'heroPeed' | 'plain' | 'smelly' | 'buddyA' | 'buddyB' | 'shy' | 'splasher';
export const RIG_KINDS: readonly RigKind[] = ['hero', 'heroPeed', 'plain', 'smelly', 'buddyA', 'buddyB', 'shy', 'splasher'];

export type PartName = 'body' | 'head' | 'armL' | 'armR';
export const PART_NAMES: readonly PartName[] = ['body', 'head', 'armL', 'armR'];

/** Texture size (px), pivot position inside the figure box (px), origin = pivot as 0..1 of the texture. */
export interface PartSpec { w: number; h: number; x: number; y: number; originX: number; originY: number }
export interface RigSpec { w: number; h: number; parts: Record<PartName, PartSpec> }

const ADULT_W = 160;
const BOX_H = 420;

function layout(dx: number, scale: number): Record<PartName, PartSpec> {
  const cx = ADULT_W / 2;
  const sx = (x: number): number => cx + (x - cx) * scale + dx;
  const sy = (y: number): number => BOX_H - (BOX_H - y) * scale;
  const part = (w: number, h: number, x: number, y: number, originX: number, originY: number): PartSpec => ({
    w: w * scale, h: h * scale, x: sx(x), y: sy(y), originX, originY,
  });
  return {
    body: part(120, 300, 80, 420, 0.5, 1),
    head: part(110, 110, 80, 150, 0.5, 0.9),
    armL: part(40, 150, 28, 160, 0.5, 0.08),
    armR: part(40, 150, 132, 160, 0.5, 0.08),
  };
}

const adult = (): RigSpec => ({ w: ADULT_W, h: BOX_H, parts: layout(0, 1) });

export const RIGS: Record<RigKind, RigSpec> = {
  hero: { w: 220, h: BOX_H, parts: layout(30, 1) },
  heroPeed: { w: 220, h: BOX_H, parts: layout(30, 1) },
  plain: adult(),
  smelly: adult(),
  buddyB: adult(),
  shy: adult(),
  splasher: adult(),
  buddyA: adult(),
};

export function partTextureKey(kind: RigKind, part: PartName): string {
  return part === 'armL' || part === 'armR' ? `${kind}_arm` : `${kind}_${part}`;
}

export function rigKindOf(kind: OccupantKind): RigKind | null {
  return kind === 'gap' || kind === 'outOfOrder' ? null : kind;
}

export type Pose = 'idle' | 'happy' | 'slip' | 'sick' | 'stare' | 'brawl' | 'needy' | 'upset';
export interface PartPose { angle: number; dy: number }

const pp = (angle = 0, dy = 0): PartPose => ({ angle, dy });

/**
 * Arm angles are OUTWARD-POSITIVE for both arms (degrees); CharacterRig applies
 * `angle` to armL and `-angle` to armR (the flipX copy, since flipX does not mirror rotation).
 */
export function poseFor(_kind: RigKind, pose: Pose): Record<PartName, PartPose> {
  switch (pose) {
    case 'happy': return { body: pp(0, -4), head: pp(), armL: pp(150), armR: pp(150) };
    case 'slip': return { body: pp(), head: pp(12), armL: pp(70), armR: pp(70) };
    case 'sick': return { body: pp(), head: pp(18), armL: pp(-40), armR: pp() };
    case 'stare': return { body: pp(), head: pp(-12), armL: pp(), armR: pp() };
    case 'brawl': return { body: pp(), head: pp(), armL: pp(110), armR: pp(110) };
    // Desperately needs to go: hands pulled in front, head tilted, slight crouch.
    // Deeply unhappy: head hung, arms held stiffly out from the body (shakes when looped).
    case 'upset': return { body: pp(0, 6), head: pp(16), armL: pp(28), armR: pp(28) };
    case 'needy': return { body: pp(0, 4), head: pp(-10), armL: pp(-35), armR: pp(-35) };
    default: return { body: pp(), head: pp(), armL: pp(), armR: pp() };
  }
}

export interface IdleSpec { periodMs: number; bodyDy: number; headAngle: number; armAngle: number }

export function idleSpec(kind: RigKind): IdleSpec {
  switch (kind) {
    case 'smelly': return { periodMs: 2200, bodyDy: -2, headAngle: 2, armAngle: 3 };
    case 'shy': return { periodMs: 2400, bodyDy: -1, headAngle: 4, armAngle: 2 };
    case 'splasher': return { periodMs: 1600, bodyDy: -3, headAngle: 3, armAngle: 5 };
    default: return { periodMs: 2000, bodyDy: -2, headAngle: 2, armAngle: 3 };
  }
}

/**
 * Extra looping part motion on top of the shared breathing, per kind. The part tweens from its rest value to
 * `amplitude` (angle in degrees, outward-positive for arms like poses; dy in px) and back over `periodMs`.
 */
export interface IdleExtra { part: PartName; property: 'angle' | 'dy'; amplitude: number; periodMs: number }

export type Facing = -1 | 0 | 1;

/** Which way a buddy's partner stands (1 = to the right), within two slots; 0 = no partner. */
export function buddyFacing(board: Board, index: number): Facing {
  const kind = board[index]?.occupant?.kind;
  if (kind !== 'buddyA' && kind !== 'buddyB') return 0;
  const other = kind === 'buddyA' ? 'buddyB' : 'buddyA';
  for (const d of [1, 2]) {
    if (board[index + d]?.occupant?.kind === other) return 1;
    if (board[index - d]?.occupant?.kind === other) return -1;
  }
  return 0;
}

export function idleExtra(kind: RigKind, facing: Facing = 0): IdleExtra[] {
  switch (kind) {
    // Shy: both arms held up toward the face, trembling.
    case 'shy': return [
      { part: 'armL', property: 'angle', amplitude: -55, periodMs: 260 },
      { part: 'armR', property: 'angle', amplitude: -55, periodMs: 260 },
    ];
    // Smelly: right arm waves in front of the nose.
    case 'smelly': return [{ part: 'armR', property: 'angle', amplitude: -50, periodMs: 450 }];
    // Splasher: fidgeting left arm.
    case 'splasher': return [{ part: 'armL', property: 'angle', amplitude: 14, periodMs: 300 }];
    // Buddies lean their heads toward each other (constant tilt + small nod).
    case 'buddyA':
    case 'buddyB': return facing ? [{ part: 'head', property: 'angle', amplitude: 14 * facing, periodMs: 1800 }] : [];
    default: return [];
  }
}

/** Cosmetic per-slot idle offset in ms, 0..2000. */
export function idlePhase(slotIndex: number, rand: number): number {
  const v = (slotIndex * 370 + rand * 2000) % 2000;
  return v < 0 ? v + 2000 : v;
}
