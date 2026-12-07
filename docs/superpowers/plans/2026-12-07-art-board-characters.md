# Art pass 1: cut-out characters and urinal effects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace single-sprite occupants and the hero with South-Park-style cut-out rigs (body, head, two arms), add drip / stink / fly effects, and restyle all board art.

**Architecture:** Pure data modules (`rigData.ts`, `fxPlan.ts`) hold part layout, poses and emitter planning; Phaser classes (`CharacterRig`, `RigLayer`, `BoardFx`) consume them. Occupants leave the baked `boardTex` and become live rigs in a layer above it; the hero is a rig driven by the existing `ReactionFx`. All motion goes through `motionTween`.

**Tech Stack:** Phaser 3.80, TypeScript strict, Vitest (Phaser-free unit tests with fake scenes, see `apps/game/test/motion.test.ts`), SVG assets.

**Spec:** `docs/superpowers/specs/2026-12-07-art-board-characters-design.md`

## Global Constraints
- Perf budget: >= 60 FPS on Galaxy A57 at 18 urinals on Hard (today ~118-120); check with `?perf` in the browser pane (pane must be shown via show_pane preview) and `npm run apk:perf -w @pisuar/game`.
- All animations via `motionTween` (`apps/game/src/scene/motion.ts`); with "Disable animations": static pose, no particles.
- Repeatedly created objects are pooled (`SlotPool` in `markerPool.ts`); never create `Text` mid-game.
- Cosmetic randomness uses `Math.random` only, never the core RNG; `packages/core` is not changed.
- Every image key must be in `ASSET_MANIFEST`, `IMAGE_SIZES` (size = SVG viewBox) and documented in `assets/ASSETS.md` (tests enforce it). Do not run `generate-assets.mjs` for images after Task 2 (it rewrites CRLF noise; WAV only).
- Characters stay readable at ~35 px slot width; colours stay distinct per kind: plain purple, smelly green, child pink, parent teal, shy blue-grey, splasher light blue, hero orange.
- Cartoon style: thick dark outline `#0b0d12`, flat fills, simple dot-eyed faces, hands with simple fingers, South Park / Family Guy feel.
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus
1. One-urinal board and edge slots: stink drift has no neighbour on that side; no crash, no particle outside the board. (Task 1 test, Task 6)
2. Board rebuilt while particles/rigs are live (arrive/leave event, next level): everything released, nothing leaks, pools never exhausted. (Tasks 4, 6)
3. Skipped or interrupted hero reaction (tap during result, next level mid-pose): hero and touched occupant rigs return to idle, tint cleared. (Task 5)
4. "Disable animations" on: static idle pose, zero particles/flies, reactions still convey info (end pose, glyphs). (Tasks 3, 5, 6)
5. Texture missing (failed load): game falls back to placeholder shapes instead of crashing. (Task 4)

## File structure
- Create `apps/game/src/scene/rigData.ts`: kinds, part specs, poses, idle spec (pure).
- Create `apps/game/src/scene/fxPlan.ts`: emitter planning, stink drift, caps (pure).
- Create `apps/game/src/scene/CharacterRig.ts`: one rig (Phaser container of 4 images).
- Create `apps/game/src/scene/RigLayer.ts`: pooled rigs for the occupied slots.
- Create `apps/game/src/scene/BoardFx.ts`: pooled drip / stink / fly particles.
- Modify `apps/game/src/scene/GameScene.ts`, `ReactionFx.ts`, `placeholders.ts` (remove `occupantTextureKey`), `apps/game/src/assets.ts`, `assets/ASSETS.md`, `apps/game/test/assets.test.ts`, `apps/game/scripts/generate-assets.mjs` (drop image generation).
- Create/replace SVGs in `apps/game/public/assets/` (Task 2).

---

### Task 1: Pure rig and effect data

**Files:**
- Create: `apps/game/src/scene/rigData.ts`, `apps/game/src/scene/fxPlan.ts`
- Test: `apps/game/test/rigData.test.ts`, `apps/game/test/fxPlan.test.ts`

**Interfaces:**
- Produces (`rigData.ts`):
  - `type RigKind = 'hero'|'plain'|'smelly'|'child'|'parent'|'shy'|'splasher'`; `const RIG_KINDS: readonly RigKind[]` (all 7).
  - `type PartName = 'body'|'head'|'armL'|'armR'`; `const PART_NAMES: readonly PartName[]`.
  - `interface PartSpec { w:number; h:number; x:number; y:number; originX:number; originY:number }` (texture size px; pivot position inside the figure box in px; origin = pivot as 0..1 of the part texture).
  - `interface RigSpec { w:number; h:number; parts: Record<PartName, PartSpec> }` (figure box px); `const RIGS: Record<RigKind, RigSpec>`.
  - `partTextureKey(kind: RigKind, part: PartName): string` → `${kind}_body`, `${kind}_head`, `${kind}_arm` (both arms share `_arm`; `armR` is drawn mirrored).
  - `rigKindOf(kind: OccupantKind): RigKind | null` (`gap`, `outOfOrder` → null; `hero` is never an occupant).
  - `type Pose = 'idle'|'happy'|'slip'|'sick'|'stare'|'brawl'`; `interface PartPose { angle:number; dy:number }`; `poseFor(kind: RigKind, pose: Pose): Record<PartName, PartPose>` (degrees, px relative to idle layout).
  - `interface IdleSpec { periodMs:number; bodyDy:number; headAngle:number; armAngle:number }`; `idleSpec(kind: RigKind): IdleSpec`.
  - `idlePhase(slotIndex: number, rand: number): number` (ms offset in `[0, periodMs)` style range 0..2000, cosmetic).
- Produces (`fxPlan.ts`): `type EmitterKind = 'drip'|'stink'|'flies'`; `interface Emitter { kind: EmitterKind; slot: number }`; `planEmitters(board: Board): Emitter[]`; `stinkDrift(slot: number, count: number, rand: number): { toSlot: number | null; dx: number }`; `const MAX_PARTICLES = 40`.

Default layout numbers (adult figure box 160x420; builder may tune but keep the art and `RIGS` in sync): body 120x300 with origin (0.5,1) at (80,420); head 110x110 origin (0.5,0.9) at (80,150); arm 40x150 origin (0.5,0.08) at (28,160) for `armL` and (132,160) for `armR`. Child box 160x420 with all parts scaled to 0.55 and bottom aligned; hero box 220x420 same layout scaled to 1.1 horizontally.

- [ ] **Step 1: Write failing tests.** `rigData.test.ts`: every kind in `RIG_KINDS` has all four `PART_NAMES` with positive sizes and `originX/Y` within 0..1; `partTextureKey('plain','armR')==='plain_arm'`; `rigKindOf('gap')===null`, `rigKindOf('outOfOrder')===null`, `rigKindOf('shy')==='shy'`; for each kind/pose `poseFor` returns all four parts with finite numbers; `poseFor(k,'idle')` has angle 0 and dy 0 for all parts; `idlePhase(3, 0.5)` is in `[0,2000)`. `fxPlan.test.ts`: board `[wet clean, pee, smelly occupant on clean]` gives emitters `drip@0`, `stink@1`, `flies@2` and `stink@2` (smelly person emits stink too); empty/clean board gives `[]`; `stinkDrift(0, 1, 0.9)` → `{toSlot:null, dx:0}` (single urinal, review focus 1); `stinkDrift(0, 3, 0.1)` never targets slot -1 (left edge falls back to the right neighbour or null); `stinkDrift(1, 3, 0.1).toSlot` is 0 or 2; `MAX_PARTICLES` is 40.
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- rigData fxPlan`. Expected: FAIL (modules not found).
- [ ] **Step 3: Implement both modules** to the signatures above. `poseFor` values (degrees): happy = both arms -150 (up), head 0, body dy -4; slip = arms ±70, head 12, body 0; sick = armL 40 (hand to stomach), armR 0, head 18; stare = head -12, arms 0; brawl = armL -110, armR 110, head 0. `stinkDrift` picks left or right neighbour by `rand < 0.5` and falls back to the existing side at an edge; `dx` = ±0.5 slot widths expressed as `±0.5` (unit: slots).
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(game): rig layout/poses and effect planning data`.

---

### Task 2: Restyled art (graphics subagent) and manifest

**Files:**
- Create: `apps/game/public/assets/{hero,plain,smelly,child,parent,shy,splasher}_{body,head,arm}.svg` (21 files)
- Replace (same names, new style): `urinal.svg`, `urinal_oos.svg`, `floor_wet.svg`, `floor_pee.svg`, `bg_wall.svg`, `bg_floor.svg`, `cleaner.svg`, `person_late.svg`, `hero.svg`, `hero_wet.svg` (full figures for the summary screen, same pose and frame as the rig's idle)
- Delete: `person.svg`, `person_smelly.svg`, `person_child.svg`, `person_parent.svg`, `person_shy.svg`, `person_splasher.svg`
- Modify: `apps/game/src/assets.ts`, `assets/ASSETS.md`, `apps/game/test/assets.test.ts`, `apps/game/scripts/generate-assets.mjs`

**Interfaces:**
- Consumes: `RIGS`, `PART_NAMES`, `partTextureKey` from Task 1 (SVG viewBox of each part = `RIGS[kind].parts[part].w/h`; origin/pivot positions as defined there).
- Produces: image keys `${kind}_body`, `${kind}_head`, `${kind}_arm` for all 7 kinds in `ASSET_MANIFEST.images`; `IMAGE_SIZES` entries from `RIGS` sizes; the old `person*` keys removed.

This task may be delegated to the dedicated graphics subagent: give it the style bullets from Global Constraints, the sizes/pivots, per-kind traits (plain: neutral tee; smelly: green, scruffy, wavy smell lines are NOT drawn (particles do that); child: small, pink cap; parent: teal, tie; shy: blue-grey, hands near face in the idle art; splasher: light blue, wet cuffs; hero: orange tee, dark trousers; cleaner: green overall, mop, bucket; late: orange, hurried), and that head SVGs carry the face (dot eyes, brows, mouth) and arms hang straight down with the hand at the bottom.

- [ ] **Step 1: Update `assets.test.ts` first**: the required-keys list becomes the old list minus the six `person*` keys (keep `person_late`, `cleaner`, `hero`, `hero_wet`) plus the 21 part keys; add a test that every `${kind}_${part}` key from `RIG_KINDS`/`partTextureKey` exists in the manifest and its `IMAGE_SIZES` equals `RIGS[kind].parts[part]` (arm key checked against `armL`). Run `npm test -w @pisuar/game -- assets`. Expected: FAIL.
- [ ] **Step 2: Produce the SVGs** (subagent) with valid XML (no duplicate attributes on one tag), `viewBox="0 0 W H"` matching sizes, transparent backgrounds except `bg_*`.
- [ ] **Step 3: Update `assets.ts`** (`ASSET_MANIFEST.images`, `IMAGE_SIZES`; generate part entries by looping `RIG_KINDS`/`PART_NAMES`), remove `person*` entries; document every new key in `assets/ASSETS.md` plus a new "Rig layout and style sheet" section (sizes, pivots, per-kind traits); strip image generation from `generate-assets.mjs` (keep WAV).
- [ ] **Step 3b:** leave `occupantTextureKey` compiling for now; Task 4 deletes it.
- [ ] **Step 4: Run** `npm test -w @pisuar/game` and `npm run typecheck -w @pisuar/game`. Expected: PASS.
- [ ] **Step 5: Visual check** in the browser pane: open each part SVG once (or a throwaway page) to confirm it renders; then **commit** `art: cut-out character parts and restyled board art`.

---

### Task 3: CharacterRig

**Files:**
- Create: `apps/game/src/scene/CharacterRig.ts`
- Test: `apps/game/test/characterRig.test.ts`

**Interfaces:**
- Consumes: `RIGS`, `partTextureKey`, `poseFor`, `idleSpec`, `Pose`, `RigKind`, `PartName` (Task 1); `motionTween` (`motion.ts`); `Rect` (`layout.ts`).
- Produces: `class CharacterRig { constructor(scene: Phaser.Scene, kind: RigKind); readonly kind: RigKind; readonly container: Phaser.GameObjects.Container; place(rect: Rect, anchorBottom?: boolean): void; setPose(pose: Pose): void; startIdle(phaseMs: number): void; stop(): void; setTint(color: number | null): void; setVisible(v: boolean): void; destroy(): void }`. `place` scales the figure box to fit `rect` width x height proportionally, bottom-aligned inside rect. `setPose` kills the rig's tweens, tweens each part's `angle`/`y` to `poseFor` values (`duration` 180 ms; `happy` and `brawl` loop with `yoyo`/`repeat`, `slip` and `sick` settle at the end pose); `startIdle` = looping yoyo breathing (`bodyDy`) plus head sway and slight arm swing from `idleSpec`, started after `phaseMs`; `stop` kills tweens and restores the idle layout (angles 0), clears tint.

- [ ] **Step 1: Failing tests** (fake scene as in `motion.test.ts`, with `add.container/image` stubs recording calls): construction creates 4 images with texture keys `plain_body`, `plain_head`, `plain_arm`, `plain_arm` and `armR` has `flipX`; `place` bottom-aligns (container y + scaled height == rect bottom); with animations disabled `startIdle` creates no tweens and parts stay at angle 0 (review focus 4); with animations enabled `startIdle` adds tweens on the parts; `setPose('happy')` with animations disabled leaves loop poses at the idle layout; `stop()` after `setTint(0x86c05a)` clears the tint (review focus 3).
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- characterRig`. Expected: FAIL.
- [ ] **Step 3: Implement `CharacterRig`** per the interface; part images created with `scene.add.image` using origins/positions from `RIGS[kind]`.
- [ ] **Step 4: Run** the test then the full app suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat(game): CharacterRig with idle and reaction poses`.

---

### Task 4: Live occupants (RigLayer) replace baked persons

**Files:**
- Create: `apps/game/src/scene/RigLayer.ts`
- Modify: `apps/game/src/scene/GameScene.ts` (`create`, `buildBoard`, `drawSlotView`, `setBoardVisible`, `init` resets), `apps/game/src/scene/placeholders.ts` (delete `occupantTextureKey`)
- Test: `apps/game/test/rigLayer.test.ts`

**Interfaces:**
- Consumes: `CharacterRig`, `rigKindOf`, `idlePhase`, `partTextureKey`, `RIG_KINDS`.
- Produces: `class RigLayer { constructor(scene: Phaser.Scene); readonly container: Phaser.GameObjects.Container; sync(board: Board, rects: Rect[]): void; rigAt(index: number): CharacterRig | null; clear(): void }` and `export function rigTexturesReady(scene: Phaser.Scene, kind: RigKind): boolean` (all part keys present). `sync` releases every live rig, then for each occupied slot with a `rigKindOf` kind acquires a pooled rig (created lazily, reused afterwards), places it at the slot (`x + 10%, w 80%, h 75%` as the old person image) and starts idle with `idlePhase(i, Math.random())`.

- [ ] **Step 1: Failing tests** with injected fake rig factory (constructor takes optional `makeRig`): syncing a board with 2 occupants gives `rigAt` non-null for those slots and null for free/gap/outOfOrder slots; syncing again with a different board releases old rigs and reuses them (pool does not grow: factory call count stays 2 after a second 2-occupant sync, review focus 2); `clear()` releases all.
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- rigLayer`. Expected: FAIL.
- [ ] **Step 3: Implement `RigLayer`.** In `GameScene`: create `rigLayer` after `boardTex` and before `markerLayer`; `buildBoard` calls `this.rigLayer.sync(board, this.rects)` after baking; `drawSlotView`'s `art` check uses `rigTexturesReady` for the occupant's kind instead of `personKey`, and the baked board no longer draws the person when `art` is true (placeholder path unchanged, review focus 5); `setBoardVisible` also toggles the rig layer; `reactionFx.clear()` call sites unchanged. Remove `occupantTextureKey`.
- [ ] **Step 4: Run** `npm test -w @pisuar/game` and typecheck. Expected: PASS. Then in the browser pane (`?perf`, 18 urinals): occupants appear, sway out of sync, FPS stays above 100; check a level with arrive/mop events.
- [ ] **Step 5: Commit** `feat(game): live occupant rigs above the baked board`.

---

### Task 5: Hero rig and reactions

**Files:**
- Modify: `apps/game/src/scene/ReactionFx.ts`, `apps/game/src/scene/GameScene.ts` (call sites of `playOccupied`, pass rig)
- Test: `apps/game/test/reactionFx.test.ts` (new; fake scene, fake rigs)

**Interfaces:**
- Consumes: `CharacterRig`, `Pose`; `HeroReaction`/`OccupiedReaction` from `reactionView.ts` (unchanged).
- Produces: `ReactionFx.playHero(reaction: HeroReaction, rect: Rect): void` (unchanged signature) and `playOccupied(reaction: OccupiedReaction, rect: Rect, foe: CharacterRig | null): void` (was a texture key). Mapping: hero rig placed at `rect` depth 500; `happy→'happy'`, `slip→'slip'`, `sick→'sick'` (+ `setTint(0x86c05a)`), `stare→'stare'`; occupied `brawl` → hero `'brawl'` and `foe.setPose('brawl')`; `stare` → hero `'stare'`. Glyphs and dust puffs stay as today. `clear()` stops/destroys the hero rig and calls `foe.stop(); foe.startIdle(...)`-equivalent reset (`stop()` then `setPose('idle')`) on every touched occupant rig, clears tints.

- [ ] **Step 1: Failing tests:** `playHero('happy', rect)` creates a hero rig and sets pose `happy`; `playHero('sick', …)` tints; `clear()` after `playOccupied('brawl', rect, foe)` calls `stop()` on the foe and destroys the hero rig (review focus 3); calling `clear()` twice is safe; with a `null` foe brawl still plays.
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- reactionFx`. Expected: FAIL.
- [ ] **Step 3: Rewrite `ReactionFx`** hero creation to use `CharacterRig('hero')` (fallback rectangle when `rigTexturesReady` is false, as the old code did); `GameScene` passes `this.rigLayer.rigAt(ev.index)` as `foe`.
- [ ] **Step 4: Run** the full suite and typecheck. Expected: PASS. Browser check: all four hero reactions, brawl on an occupied urinal, tap-to-skip mid-reaction leaves no stuck hero or tint.
- [ ] **Step 5: Commit** `feat(game): hero cut-out reactions`.

---

### Task 6: Drip, stink and flies (BoardFx)

**Files:**
- Create: `apps/game/src/scene/BoardFx.ts`
- Modify: `apps/game/src/scene/GameScene.ts` (create, buildBoard, setBoardVisible, init reset)
- Test: `apps/game/test/boardFx.test.ts`

**Interfaces:**
- Consumes: `planEmitters`, `stinkDrift`, `MAX_PARTICLES` (Task 1); `motionTween`, `getSettings` (`settings.ts`), `SlotPool`.
- Produces: `class BoardFx { constructor(scene: Phaser.Scene); setBoard(board: Board, rects: Rect[]): void; clear(): void; setVisible(v: boolean): void }`. Preallocates `MAX_PARTICLES` small ellipses/circles (depth above rig layer, below markers) in a `SlotPool`; `setBoard` calls `clear()` then, unless `getSettings().animationsDisabled`, starts one looping `scene.time.addEvent` per emitter that acquires a particle (skip when the pool is empty), positions it, tweens it via `motionTween` and releases it in `onComplete`. Drip: falls from the urinal bottom to the floor strip with a tiny ripple (scale + fade). Stink: wavy rise with alpha fade; each puff drifts by `stinkDrift` (`dx` slots, converted to px using the rect pitch) toward the neighbour. Flies: 2 particles per smelly slot looping an elliptical path around the head (yoyo/repeat -1, not part of the pool budget but capped at 2 per smelly slot and 8 total).

- [ ] **Step 1: Failing tests** (fake scene recording `time.addEvent` and `tweens.add`): with animations disabled `setBoard` on a wet+pee+smelly board creates no events and no tweens (review focus 4); enabled: one event per planned emitter; `clear()` removes all events and returns all particles to the pool so a second `setBoard` can acquire `MAX_PARTICLES` again (review focus 2); on a one-slot pee board no particle tween targets an x outside the slot rect +- one rect width (review focus 1).
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- boardFx`. Expected: FAIL.
- [ ] **Step 3: Implement `BoardFx`** and wire it into `GameScene` (`buildBoard` → `this.boardFx.setBoard(board, this.rects)`; hide with the board).
- [ ] **Step 4: Run** the full suite and typecheck. Expected: PASS. Browser check on 18 urinals with `?perf`: FPS still >= 100; stink visibly reaches neighbours; flies circle the smelly head.
- [ ] **Step 5: Commit** `feat(game): drip, stink and fly effects`.

---

### Task 7: Docs and budget check

**Files:**
- Modify: `assets/ASSETS.md` (rig section final), `docs/progress/perf-measurement.md` (add art-pass result row)

- [ ] **Step 1:** Run `npm test` at the repo root and `npm run typecheck -w @pisuar/game`. Expected: all green.
- [ ] **Step 2:** In the browser pane (shown via show_pane preview) run Hard at 18 urinals with `?perf` and again with "Disable animations"; note FPS in `docs/progress/perf-measurement.md`.
- [ ] **Step 3:** Build the perf APK (`npm run apk:perf -w @pisuar/game`) and ask the owner to check FPS on the A57 and review the look. If FPS < 60, apply the owner-approved fallback: at >= 12 urinals skip flies and arm animation for `plain`, `child`, `parent` rigs (one constant in `rigData.ts`, test added first).
- [ ] **Step 4: Commit** `docs: art pass 1 budget notes`.
