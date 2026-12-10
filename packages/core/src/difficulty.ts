import { LEVELS } from './config';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type DynamicKind = 'mop' | 'arrive' | 'leave';

/** All dynamic kinds, in unlock order. */
const DYNAMIC_KINDS: readonly DynamicKind[] = ['mop', 'leave', 'arrive'];

export interface LevelParams {
  urinals: number;
  timeMs: number;
  /** All people combined (including child and parent). */
  people: number;
  /** Subsets of `people`. */
  smelly: number;
  shy: number;
  splasher: number;
  /** 1 = child+parent pair (+gap), counts as 2 people. */
  pairs: 0 | 1;
  /** Extra obstacles, outside `people`. */
  outOfOrder: number;
  /** Total floor-effect budget (including wet from splashers). */
  wet: number;
  pee: number;
  /** Unlocked dynamic event kinds. */
  dynamic: DynamicKind[];
  dynamicMax: 1 | 2;
}

export interface ModeSpec {
  minUrinals: number;
  maxUrinals: number;
  /** Added to the run level for every growth formula except the timer. */
  levelOffset: number;
  specials: readonly ('smelly' | 'shy' | 'splasher')[];
  pair: boolean;
  outOfOrder: boolean;
  floors: readonly ('wet' | 'pee')[];
  dynamic: readonly DynamicKind[];
  /** True: every allowed dynamic kind is unlocked from run level 1 (no level gating). */
  dynamicFromStart?: boolean;
  /**
   * Opening warm-up: free urinals are capped at startFree + floor((runLevel - 1) / freeEvery);
   * the urinals above the cap get extra (plain-budget) people. Keeps the first board
   * winnable by a random pick (2 free = 50%) in dense modes, then free slots grow
   * each freeEvery boards until the mode's natural density takes over.
   */
  warmup?: { startFree: number; freeEvery: number };
}

/** Per-mode allow-lists and ranges (spec: difficulty modes, builder-check answers). */
export const MODES: Record<Difficulty, ModeSpec> = {
  easy: {
    minUrinals: 3, maxUrinals: 6, levelOffset: 0,
    specials: ['smelly'], pair: false, outOfOrder: false,
    floors: ['wet', 'pee'], dynamic: [],
  },
  medium: {
    minUrinals: 6, maxUrinals: 12, levelOffset: 8,
    specials: ['smelly', 'shy'], pair: false, outOfOrder: true,
    floors: ['wet', 'pee'], dynamic: ['mop', 'leave'],
    warmup: { startFree: 2, freeEvery: 2 },
  },
  hard: {
    minUrinals: 12, maxUrinals: 18, levelOffset: 16,
    specials: ['smelly', 'shy', 'splasher'], pair: true, outOfOrder: true,
    floors: ['wet', 'pee'], dynamic: ['mop', 'leave', 'arrive'], dynamicFromStart: true,
    warmup: { startFree: 2, freeEvery: 2 },
  },
};

/** Every mode starts its run at level 1; the mode's density comes from MODES. */
export function startDifficultyLevel(_d: Difficulty): number {
  return 1;
}

function growth(level: number, start: number, every: number): number {
  return level < start ? 0 : 1 + Math.floor((level - start) / every);
}

type SpecialKind = 'smelly' | 'shy' | 'splasher';
const SPECIAL_KINDS: readonly SpecialKind[] = ['smelly', 'shy', 'splasher'];

/**
 * Splits `cap` special persons among the wanted counts, one per kind per round
 * (round-robin). The starting kind rotates with the level, so when the cap is
 * smaller than the number of unlocked kinds each of them still shows up on
 * some levels instead of the first one always winning. Deterministic.
 */
function splitSpecials(level: number, cap: number, wanted: Record<SpecialKind, number>): Record<SpecialKind, number> {
  const out: Record<SpecialKind, number> = { smelly: 0, shy: 0, splasher: 0 };
  const kinds = SPECIAL_KINDS.filter((k) => wanted[k] > 0);
  // Offset +1: the newest kind leads on its unlock level (shy at L12, splasher at L16).
  const order = kinds.map((_, i) => kinds[(i + level + 1) % kinds.length]!);
  let left = cap;
  while (left > 0 && order.some((k) => out[k] < wanted[k])) {
    for (const k of order) {
      if (left === 0) break;
      if (out[k] < wanted[k]) {
        out[k]++;
        left--;
      }
    }
  }
  return out;
}

export function levelParams(difficultyLevel: number, mode: Difficulty): LevelParams {
  const runLevel = Number.isFinite(difficultyLevel) ? Math.max(1, Math.floor(difficultyLevel)) : 1;
  const spec = MODES[mode];
  /** Internal level drives every growth formula; the timer uses the run level. */
  const level = runLevel + spec.levelOffset;
  const urinals = Math.min(
    spec.maxUrinals,
    Math.max(spec.minUrinals, spec.minUrinals + Math.floor((runLevel - 1) / LEVELS.urinalEvery)),
  );
  const basePeople = Math.min(urinals - 2, Math.max(1, Math.round(urinals * LEVELS.peopleShare)));
  const outOfOrder = spec.outOfOrder
    ? Math.max(0, Math.min(urinals - 2 - basePeople, growth(level, LEVELS.unlock.outOfOrder, LEVELS.outOfOrderEvery)))
    : 0;
  // Pair = child + gap + parent (3 slots, 2 people); at least 4 slots stay free (2 is the hard minimum; 4 keeps pHit low enough for balance).
  // Looser budgets (2-3 free) raise pHit and break the balance test's non-decreasing difficulty at L9/L11.
  // Judged on the natural density (before the warm-up fill below).
  const pairs: 0 | 1 =
    spec.pair && level >= LEVELS.unlock.pair && urinals >= 5 && basePeople >= 3 && urinals - basePeople - 1 - outOfOrder >= 4
      ? 1
      : 0;
  // Warm-up: fill urinals above the free cap with extra people (free never drops below 2).
  const naturalFree = urinals - basePeople - outOfOrder - pairs;
  const maxFree = spec.warmup
    ? Math.max(2, spec.warmup.startFree + Math.floor((runLevel - 1) / spec.warmup.freeEvery))
    : naturalFree;
  const people = basePeople + Math.max(0, naturalFree - maxFree);
  // Person subsets share one cap: pair members are never special, and with
  // 2+ people at least one plain person always remains (spec 6).
  const specialCap = Math.max(0, people >= 2 ? people - 1 - 2 * pairs : people);
  const effectCap = Math.floor(people * LEVELS.effectShareOfPeople);
  const allow = (k: SpecialKind, n: number) => (spec.specials.includes(k) ? n : 0);
  const { smelly, shy, splasher } = splitSpecials(level, specialCap, {
    smelly: allow('smelly', growth(level, LEVELS.smellyStart, LEVELS.smellyEvery)),
    shy: allow('shy', growth(level, LEVELS.unlock.shy, LEVELS.shyEvery)),
    // A splasher wets both neighbours, so it needs two wet floors from the budget
    // (splasher is only allowed in modes that also allow wet).
    splasher: allow(
      'splasher',
      Math.min(Math.floor(effectCap / 2), growth(level, LEVELS.unlock.splasher, LEVELS.splasherEvery)),
    ),
  });
  const wetAllowed = spec.floors.includes('wet');
  const peeAllowed = spec.floors.includes('pee');
  // Wet floors for splashers are reserved first; pee takes the rest but leaves
  // one slot for a random wet floor once wet is unlocked and the budget allows.
  const wetMin = 2 * splasher;
  const free = effectCap - wetMin;
  const pee = peeAllowed
    ? Math.max(
        0,
        Math.min(
          free - (wetAllowed && free >= 2 && level >= LEVELS.wetStart ? 1 : 0),
          growth(level, LEVELS.peeStart, LEVELS.peeEvery),
        ),
      )
    : 0;
  const wet = wetAllowed
    ? Math.min(effectCap - pee, Math.max(wetMin, growth(level, LEVELS.wetStart, LEVELS.wetEvery)))
    : 0;
  const raw = LEVELS.baseTimeMs - LEVELS.timeStepMs * (runLevel - 1);
  const timeMs = Math.max(LEVELS.minTimeMs, Math.round(raw / 100) * 100);
  return {
    urinals,
    timeMs,
    people,
    smelly,
    shy,
    splasher,
    pairs,
    outOfOrder,
    wet,
    pee,
    dynamic: DYNAMIC_KINDS.filter((k) => spec.dynamic.includes(k) && (spec.dynamicFromStart || level >= LEVELS.dynamic.unlock[k])),
    dynamicMax: level >= LEVELS.dynamic.secondEventLevel ? 2 : 1,
  };
}
