# Difficulty modes rework (design)

Date: 2026-12-10. Owner's words are marked "owner"; the rest is my call.

## Intent
Today difficulty only picks a start level (easy L1, medium L8, hard L15) on one shared progression, so the modes blur together. Owner wants modes clearly separated by board size and by which mechanics exist.

## Goals (owner)
| Mode | Urinals | Characters | Effects |
|---|---|---|---|
| Easy | min 3, max 6 | only smelly (plus plain people) | only wet and pee floor |
| Medium | min 6, max 12 | smelly and shy | all effects |
| Hard | min 12, max 18 | everything in the game | everything |

- Within a run, difficulty still **grows** (owner: "narastająco") from the mode's minimum up to its maximum.

## My calls (owner may correct)
- Once the urinal cap is reached, only the timer keeps shrinking (down to `minTimeMs`), plus the existing slow growth of special counts.
- "Effects" for medium = wet, pee, out-of-order and dynamic events **mop** and **leave**; no `arrive`, no child+parent pair, no splasher (those are characters). Easy: no dynamic events, no out-of-order.
- Hard: all characters, all effects, all dynamic events, unlocked from its first board (at least medium-level density), then growing.
- Records per mode are **reset** on first launch of this version (old values are no longer comparable); a one-line note in the changelog / RESUME.
- The tutorial and its puzzle boards are unaffected (hand-made boards).

## Non-goals / anti-goals
- No change to scoring, cost rules or the generator's placement logic.
- Anti-goal: a board where the best urinal cannot exist (generator fallback must still always succeed), or difficulty that drops between consecutive boards within one mode.

## Approaches
- **A. Mode-aware `levelParams(level, mode)` with a per-mode table in `config.ts` (chosen).** Each mode has `{ minUrinals, maxUrinals, allowed kinds, allowed effects, allowed dynamic kinds, unlock levels }`; the existing growth formulas run inside each mode's limits; the run's `difficultyLevel` starts at 1 in every mode. Keeps generator and game untouched apart from passing the mode.
- B. Three separate hand-tuned level tables. Easy to read, but 3x the tuning and loses the shared growth formulas. Rejected.
- C. Keep one progression and filter kinds post-hoc in the generator. Breaks budgets (people/effect counts would no longer add up). Rejected.

## Design
- `config.ts`: `MODES: Record<Difficulty, ModeSpec>`; remove `startLevels` (or keep as all 1).
- `difficulty.ts`: `levelParams(level, mode)`; urinals = `clamp(min + floor((level-1)/urinalEvery), min, max)`; specials and effects zeroed when not allowed by the mode; `dynamic` filtered by mode.
- `game.ts` passes `s.difficulty` into `levelParams`; `startDifficultyLevel` returns 1.
- `storage.ts`: version bump → records reset; balance kept.
- Tests: rewrite `difficulty.test.ts` per mode (bounds, allowed kinds never appear, monotone non-decreasing difficulty, timer floor); `balance.test.ts` runs per mode; `scripts/simulate.ts` / `stats.ts` accept a mode. Update `docs/progress/balance-notes.md`.

## Left to the builder
Exact per-mode unlock levels and growth steps, tuned with `simulate.ts` so each mode's first board is winnable and pHit stays monotone.

## Execution
SDD (several independent, test-heavy core tasks).

## Builder-check answers (my calls)
- **Hard allow-lists per mode** (tests assert nothing else ever appears):
  - Easy: plain, smelly; floors wet, pee. No pair, no shy, no splasher, no out-of-order, no dynamic events.
  - Medium: plain, smelly, shy; floors wet, pee; out-of-order; dynamic mop, leave. No pair, no splasher, no arrive.
  - Hard: everything (plain, smelly, shy, splasher, pair, out-of-order, wet, pee, mop, leave, arrive).
- **Hard density:** one formula with a per-mode internal level offset: internal level = run level + `MODES[mode].levelOffset` (easy 0, medium ~8, hard ~16, tuned with `simulate.ts`), then urinals are clamped to the mode's min/max. No per-kind special cases.
- **Ship order:** peed screen, then difficulty modes, then shop, then gifts. Each storage migration is additive (version N → N+1 keeps every existing field); only the difficulty-modes migration resets records.
