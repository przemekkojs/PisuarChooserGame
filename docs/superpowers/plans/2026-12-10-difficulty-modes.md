# Difficulty Modes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Easy / medium / hard become separate modes with their own urinal ranges and allowed characters/effects, each growing within its range during a run.

**Architecture:** `config.ts` gets `MODES: Record<Difficulty, ModeSpec>`; `levelParams(level, mode)` computes internal level = level + `levelOffset`, runs the existing formulas, clamps urinals to the mode's range and zeroes everything the mode does not allow. `game.ts` passes the mode; every run starts at level 1. Storage bumps to v2 and resets records.

**Tech Stack:** TypeScript strict, Vitest, `tsx` sim scripts.

**Spec:** `docs/superpowers/specs/2026-12-10-difficulty-modes-design.md`

## Global Constraints
- Easy: urinals 3–6; plain, smelly; floors wet, pee; nothing else (no pair, shy, splasher, out-of-order, dynamic events).
- Medium: urinals 6–12; plain, smelly, shy; wet, pee, out-of-order; dynamic mop, leave.
- Hard: urinals 12–18; everything.
- Difficulty grows within a run; after the urinal cap only time keeps shrinking (to `minTimeMs` 3000).
- Generator fallback must always produce a board with a best urinal.
- Storage: balance kept, records reset once (v1 → v2).

## Review Focus
- Very long runs (level 500+) in every mode: still within allow-lists and urinal max, timer at 3000 ms.
- Medium level 1: shy/out-of-order counts must fit (`people + outOfOrder <= urinals - 2`).
- Hard level 1 with pair + splasher on 12 urinals: generator never hits the fallback more than rarely (sim check).
- Saved v1 data with high balance: balance survives migration, records are 0.
- Pants-continue keeps the same mode (no mode reset mid-run).

---

### Task 1: Mode table and mode-aware `levelParams`

**Files:**
- Modify: `packages/core/src/config.ts`, `packages/core/src/difficulty.ts`, `packages/core/src/index.ts`
- Test: `packages/core/test/difficulty.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface ModeSpec {
    minUrinals: number; maxUrinals: number; levelOffset: number;
    specials: readonly ('smelly' | 'shy' | 'splasher')[];
    pair: boolean; outOfOrder: boolean;
    floors: readonly ('wet' | 'pee')[];
    dynamic: readonly DynamicKind[];
  }
  export const MODES: Record<Difficulty, ModeSpec>;
  export function levelParams(level: number, mode: Difficulty): LevelParams;
  ```
  Initial offsets: easy 0, medium 8, hard 16 (tuned in Task 3).

- [ ] **Step 1:** Rewrite `difficulty.test.ts`: for each mode and level in 1..300: `urinals` within `[min,max]`, and the counts for disallowed kinds are 0 (e.g. easy: `shy === splasher === pairs === outOfOrder === 0`, `dynamic` is `[]`; medium: `splasher === pairs === 0`, `dynamic ⊆ ['mop','leave']`). `levelParams(1,'easy').urinals === 3`, `levelParams(1,'medium').urinals === 6`, `levelParams(1,'hard').urinals === 12`; `levelParams(1000, m).timeMs === 3000` for all modes.
- [ ] **Step 2:** `npm test -w packages/core -- difficulty` → FAIL.
- [ ] **Step 3:** Implement. Urinals = `clamp(min + floor((level-1)/urinalEvery), min, max)`; all growth formulas use `internal = level + levelOffset`; timer uses `level` (so each mode starts at 15 s); a disallowed special's wanted count is 0 before `splitSpecials`; effects budget for a disallowed floor is 0; `dynamic` filtered by the mode list and unlock levels. `startDifficultyLevel` returns 1 for every mode (drop `LEVELS.startLevels`).
- [ ] **Step 4:** Run → PASS; `npm run typecheck`.
- [ ] **Step 5:** Commit `feat(core): per-mode difficulty table`.

### Task 2: Game passes the mode

**Files:**
- Modify: `packages/core/src/game.ts` (`newBoard`), `packages/core/scripts/simulate.ts`, `packages/core/scripts/stats.ts`
- Test: `packages/core/test/game.test.ts`

**Interfaces:**
- Consumes: `levelParams(level, mode)` (Task 1).

- [ ] **Step 1:** Test: `startGame` with `hard` → first `LevelStarted` board length ≥ 12; with `easy` over 50 solved boards → never > 6 urinals and never any `shy`/`splasher`/`parent`/`child`/`outOfOrder` occupant, never a `Telegraphed` event.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** `newBoard` calls `levelParams(difficultyLevel, s.difficulty)`; scripts take `--mode easy|medium|hard` (default all three).
- [ ] **Step 4:** Run full core tests → PASS.
- [ ] **Step 5:** Commit `feat(core): game uses mode-aware level params`.

### Task 3: Balance per mode

**Files:**
- Modify: `packages/core/test/balance.test.ts`, `packages/core/src/config.ts` (offsets / unlock tweaks only), `docs/progress/balance-notes.md`

- [ ] **Step 1:** Make every invariant in `balance.test.ts` loop over the three modes (non-increasing time, non-decreasing difficulty / pHit within a mode, fallback rate under the existing threshold).
- [ ] **Step 2:** Run → note failures.
- [ ] **Step 3:** Tune `levelOffset` and per-mode growth with `npm run sim -w packages/core -- --mode <m>` until green; record the numbers and per-mode first-board pHit in `balance-notes.md`.
- [ ] **Step 4:** Run full core tests → PASS.
- [ ] **Step 5:** Commit `chore(core): tune per-mode balance`.

### Task 4: Storage v2 resets records

**Files:**
- Modify: `apps/game/src/storage.ts`
- Test: `apps/game/test/storage.test.ts` (create if absent)

**Interfaces:**
- Produces: `STORAGE_KEY = 'pisuar-chooser-save-v2'`, `LEGACY_KEYS = ['pisuar-chooser-save-v1']`; `load()` reads v2, else migrates the newest legacy key. Later plans add fields by bumping again and adding the previous key to `LEGACY_KEYS`.

- [ ] **Step 1:** Tests with an in-memory backend: v1 `{balance: 900, records:{easy:40,...}}` → load gives `{balance: 900, records: all 0}`; v2 present → used as is; garbage → defaults.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the migration (records zeroed only when coming from v1); `save` writes v2 only.
- [ ] **Step 4:** Run app tests + typecheck → PASS.
- [ ] **Step 5:** Commit `feat(game): storage v2, reset records for new modes`.

### Task 5: Menu copy and docs

**Files:**
- Modify: `apps/game/src/strings.ts` (mode descriptions if the menu shows any), `docs/progress/RESUME.md`

- [ ] **Step 1:** If the start menu or tutorial mentions start levels or mode contents, update the `pl`/`en` strings to the new ranges; add a RESUME note "records reset in v2".
- [ ] **Step 2:** `npm test && npm run typecheck` at root → PASS; play one board of each mode in the preview and screenshot.
- [ ] **Step 3:** Commit `docs: difficulty modes notes`.
