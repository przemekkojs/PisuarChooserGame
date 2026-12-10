# Peed Screen Cosmetics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (recommended, small plan) or superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the peed summary, show a dedicated wet hero (stain on trousers, angrier face) standing in a yellow pee puddle.

**Architecture:** A new rig kind `heroPeed` reuses the hero rig layout/motion with two new textures (body, head); `summaryInfo` decides skin + puddle; `SummaryOverlay` swaps the rig and draws a `floor_pee` image under the feet.

**Tech Stack:** Phaser 3.80, TypeScript strict, Vitest, hand-written SVG assets.

**Spec:** `docs/superpowers/specs/2026-12-10-peed-screen-design.md`

## Global Constraints
- "Ended by player" summary unchanged: normal hero, no puddle.
- All motion through `motionTween`; "Disable animations" → static puddle and rig.
- New SVGs match the cut-out style of `hero_body.svg` / `hero_head.svg` (same palette, outline width).
- No new sounds.

## Review Focus
- Low-end texture load: `rigTexturesReady(scene, 'heroPeed')` false → fallback placeholder rectangle must still show (and no crash).
- Summary reopened after a pants-continue and second peeing: rig/puddle must not be created twice (reuse objects).
- Ended-by-player after a previous peed summary in the same session: puddle hidden, normal skin back.
- Animations disabled: puddle visible at full size immediately.
- Tutorial / game rigs never pick up `heroPeed` (it is not in random occupant pools).

---

### Task 1: Assets and rig kind

**Files:**
- Create: `apps/game/public/assets/hero_peed_body.svg`, `apps/game/public/assets/hero_peed_head.svg`
- Modify: `apps/game/src/scene/rigData.ts` (`RigKind`, `RIG_KINDS`, `RIGS`, pose/idle tables), `apps/game/src/assets.ts`
- Test: `apps/game/test/assets.test.ts`

**Interfaces:**
- Produces: `RigKind` includes `'heroPeed'`; `RIGS.heroPeed` = same layout as `hero`; texture keys `heroPeed_body`, `heroPeed_head`, `heroPeed_arm` (arm reuses `hero_arm.svg`).

- [ ] **Step 1:** Add to `assets.test.ts` an expectation that the asset list contains `hero_peed_body.svg` and `hero_peed_head.svg` and that every file in the list exists in `public/assets`.
- [ ] **Step 2:** Run `npm test -w apps/game -- assets` → FAIL.
- [ ] **Step 3:** Draw the SVGs: body = `hero_body.svg` with a dark-yellow (`#c9a227`-ish, ~60% opacity) stain from crotch down both legs; head = `hero_head.svg` with brows down/inward, squeezed eyes, open grimace, one sweat drop. Register in `assets.ts`; add `heroPeed` to `rigData.ts` copying hero's layout, poses and idle spec (arm part points to the hero arm file).
- [ ] **Step 4:** Run `npm test -w apps/game` → PASS; `npm run typecheck` → clean.
- [ ] **Step 5:** Commit `feat(game): peed hero rig assets`.

### Task 2: Summary uses the peed skin and puddle

**Files:**
- Modify: `apps/game/src/scene/summaryInfo.ts`, `apps/game/src/scene/SummaryOverlay.ts`
- Test: `apps/game/test/summaryInfo.test.ts`

**Interfaces:**
- Consumes: `RigKind 'heroPeed'` (Task 1).
- Produces: `summaryInfo(s)` returns `{ title: string; wet: boolean; skin: 'hero' | 'heroPeed'; puddle: boolean }`; `SUMMARY_PUDDLE_RECT: Rect` (centred under `SUMMARY_HERO_RECT` feet, width ≈ 0.9 × hero rect width).

- [ ] **Step 1:** Tests: peed state → `{ wet: true, skin: 'heroPeed', puddle: true }`; `endedByPlayer` → `{ wet: false, skin: 'hero', puddle: false }`; `SUMMARY_PUDDLE_RECT` bottom ≈ hero rect bottom and horizontally centred.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. In `SummaryOverlay` create both rigs once (hero, heroPeed; each guarded by `rigTexturesReady`) and a `floor_pee` image at `SUMMARY_PUDDLE_RECT`, depth below the rigs; `show()` toggles visibility per `summaryInfo`; puddle scales from 0.2 → 1 and fades in over `SUMMARY_LOCK_MS` via `motionTween` (static when animations off). Keep the existing `upset` pose + shake for both skins.
- [ ] **Step 4:** Run tests + typecheck → PASS. Check in the browser preview (`preview_start`): lose a run (peed) and end a run (menu) and screenshot both.
- [ ] **Step 5:** Commit `feat(game): peed summary hero with stain and puddle`.
