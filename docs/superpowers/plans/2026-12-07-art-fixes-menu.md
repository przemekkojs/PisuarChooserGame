# Art pass 2 Implementation Plan (floor standing, animated menu, "Dobrze" banner)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Characters stand on the floor in front of the urinals, the main menu gets a dimmed live toilet, and the green "Dobrze" becomes an animated banner.

**Architecture:** A pure `standRect` fixes the figure geometry for every consumer. A pure `menuToilet` state machine (core `generateBoard`/`applyEvent`) drives a menu background built from `RigLayer` + `BoardFx` + plain images. A pooled `GoodBanner` replaces the flash and text for best picks.

**Tech Stack:** Phaser 3.80, TypeScript strict, Vitest (Phaser-free tests with fake scenes as in `apps/game/test/motion.test.ts`, `characterRig.test.ts`).

**Spec:** `docs/superpowers/specs/2026-12-07-art-fixes-menu-design.md` (builds on part 1, branch `feat/art-characters`; continue on that branch).

## Resume notes (read this first when coming back)

- **Status:** plan approved by the owner, **not started**. Nothing from this plan is implemented.
- **Branch:** `feat/art-characters` (unmerged to `main`; contains art pass 1, phone-tested at >= 80 FPS on 18 urinals). Continue on it; docs commit 67f4d53 is the tip. Working tree was clean. Unrelated user files `install.bat`, `install-debug.bat` may show up: leave them alone.
- **Next action:** pick an execution mode (owner earlier chose subagent-driven, "SDD"), then run `superpowers:subagent-driven-development` on this plan, Task 1 first. Create a new ledger via `sdd-workspace` for this plan (the old ledger `.superpowers/sdd/2026-12-07-art-board-characters/` belongs to art pass 1; leave it).
- **Where things live (so you need not explore):** scene code in `apps/game/src/scene/` (`GameScene.ts` board and events, `StartScene.ts` menu, `RigLayer.ts` live occupant rigs with `sync/rigAt/isLive`, `CharacterRig.ts` cut-out figure, `ReactionFx.ts` hero and brawl, `BoardFx.ts` drip/stink/flies, `layout.ts` slot rects, `motion.ts` the only tween path, `markerPool.ts` `SlotPool`). Pure rig data in `rigData.ts`, effect planning in `fxPlan.ts`. Core (`packages/core`) exports `generateBoard`, `levelParams`, `startDifficultyLevel`, `applyEvent`, `createRng`. Settings: `apps/game/src/settings.ts` (`getSettings().animationsDisabled`). Strings: `apps/game/src/strings.ts` (`game.good` exists).
- **Commands:** tests `npm test -w @pisuar/game`; typecheck `npm run typecheck -w @pisuar/game`; dev server `.claude/launch.json` "game-dev" port 5173 (`?perf` overlay, `?perf&lang=en_US`); the browser pane must be shown with `mcp__ccd_view__show_pane` pane "preview" or requestAnimationFrame stalls (subagents often could not see animations; the owner verifies on the phone). Perf APK: `npm run build:android:perf -w @pisuar/game`, then `gradlew.bat assembleDebug` from PowerShell in `apps/game/android` (the npm script fails to find `gradlew.bat` here); APK at `apps/game/android/app/build/outputs/apk/debug/app-debug.apk`.
- **Owner rules of thumb:** perf target is 60 FPS, no further optimisation wanted; all UI text in Polish and English; owner judges art on the phone. Known deferred items from art pass 1: full rebuild of rigs/particles on every board `Applied` event, hero rig not pooled, hero depth above overlays, test gaps (see its ledger if still present).
- **After this plan:** the tutorial (menu option, first-launch auto-show, swipe/arrows, exit anytime, idea + characters + example solutions, both languages) is the next project; sound files with an `.md` catalogue (art pass part 3) is still open.

## Global Constraints
- Perf budget >= 60 FPS on the Galaxy A57 at 18 urinals on Hard (part 1 measured >= 80); menu must not drop FPS; check with `?perf`.
- All motion via `motionTween`; "Disable animations": static menu board (no arrivals/leavings, no particles), banner static.
- Pool repeatedly created objects; no `Text` created mid-game or per menu event.
- `Math.random` only for cosmetics; `packages/core` unchanged; menu board must always be a valid core board.
- New text in both languages (none expected; `game.good` exists in `strings.ts`).
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus
1. Menu scene left and re-entered (after a run): timers and rigs from the previous visit are gone, no duplicate loops, no leaked tweens. (Task 3)
2. Menu events never produce an impossible board (arrive on occupied, leave of a pair member, mop on a wet floor) and occupancy stays within a watchable range over a long run. (Task 2)
3. Menu with "Disable animations": no timers firing, no particles. (Task 3)
4. Banner shown twice quickly, skipped, or next level mid-pop: hidden, tweens killed, no stuck banner. (Task 4)
5. Tiny (18 urinal) slots: stand rect keeps feet on the floor strip and head inside the board. (Task 1)

## File structure
- Modify `apps/game/src/scene/layout.ts` (add `floorStripH`, `standRect`), `RigLayer.ts`, `ReactionFx.ts`, `BoardFx.ts`, `GameScene.ts`.
- Create `apps/game/src/scene/menuToilet.ts` (pure simulation) and `apps/game/src/scene/menuBackdrop.ts` (Phaser part, class `MenuBackdrop`).
- Create `apps/game/src/scene/GoodBanner.ts`.
- Modify `apps/game/src/scene/StartScene.ts`.

---

### Task 1: Stand on the floor

**Files:**
- Modify: `apps/game/src/scene/layout.ts`, `apps/game/src/scene/RigLayer.ts`, `apps/game/src/scene/ReactionFx.ts`, `apps/game/src/scene/BoardFx.ts` (fly orbit), `apps/game/src/scene/GameScene.ts` (floor strip height uses the shared helper)
- Test: `apps/game/test/layout.test.ts` (extend)

**Interfaces:**
- Produces (`layout.ts`): `floorStripH(r: Rect): number` (= `Math.max(24, r.h * 0.12)`, the value `GameScene.drawSlotView` uses today) and `standRect(r: Rect): Rect` returning the box a figure is placed in: `w = r.w * 0.9`, `x = r.x + r.w * 0.05`, `h = r.h`, bottom edge = `r.y + r.h + floorStripH(r) * 0.5` (so `y = bottom - h`).

- [ ] **Step 1: Failing tests** in `layout.test.ts`: for `urinalRects(6, 1920, 1080)[0]` and `urinalRects(18, 1920, 1080)[0]`: `standRect(r).y + standRect(r).h` equals `r.y + r.h + floorStripH(r) / 2` and lies inside the floor strip (`> r.y + r.h` and `< r.y + r.h + floorStripH(r)`); `standRect(r).x >= r.x` and right edge `<= r.x + r.w`; the figure top `standRect(r).y >= 0` for both boards (Review Focus 5); `floorStripH` of a tiny rect is 24.
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- layout`. Expected: FAIL.
- [ ] **Step 3: Implement** the two functions; use `standRect(r)` where `RigLayer.sync` calls `rig.place(...)` (replacing the old 10%/80%/75% rect) and where `ReactionFx` places the hero (replacing its 10%-from-top area); use `floorStripH` in `GameScene.drawSlotView`. Move the brawl dust puffs and the glyph anchor in `ReactionFx` to stay on the figure (puffs around the figure's lower half, glyph just above the figure's head: `standRect(r).y - r.h * 0.02`); put `BoardFx` flies around the head: centre x = slot centre, y = `standRect(r).y + standRect(r).h * 0.2`.
- [ ] **Step 4: Run** `npm test -w @pisuar/game` and `npm run typecheck -w @pisuar/game`. Expected: PASS (update `rigLayer.test.ts` / `reactionFx.test.ts` expectations for the new rect where they assert the old numbers).
- [ ] **Step 5: Visual check** in the browser pane (show it via `mcp__ccd_view__show_pane` pane "preview", dev server `.claude/launch.json` "game-dev", `?perf`) at 6 and 18 urinals: feet on the floor strip, urinal hidden behind the person, hero standing at the picked free urinal. If heights or widths look off, tune the constants in `standRect` (keep the tests' invariants). **Commit** `feat(game): characters stand on the floor in front of the urinals`.

---

### Task 2: Menu toilet simulation (pure)

**Files:**
- Create: `apps/game/src/scene/menuToilet.ts`
- Test: `apps/game/test/menuToilet.test.ts`

**Interfaces:**
- Consumes: `@pisuar/core`: `createRng`, `generateBoard`, `levelParams`, `startDifficultyLevel`, `applyEvent`, `Board`, `Rng`, `ScheduledEvent`, `DynamicKind`.
- Produces: `interface MenuChange { kind: DynamicKind; index: number; board: Board }`; `interface MenuToilet { readonly board: Board; step(): MenuChange | null }`; `createMenuToilet(seed: number, size?: number): MenuToilet` (default `size = 8`; initial board from `generateBoard(levelParams(startDifficultyLevel('hard')), rng)` fitted to `size` slots; `step()` picks, with the rng, a kind among `arrive` (weight 5), `leave` (weight 5), `mop` (weight 1), a target slot legal for that kind (arrive: free slot; leave: plain/smelly occupant; mop: free clean slot), runs `applyEvent(board, ev, rng, difficultyLevel)` with a constructed `ScheduledEvent`, and returns the change or `null` when nothing was possible or the result was `null`); `const MENU_STEP_MIN_MS = 2000; const MENU_STEP_MAX_MS = 4000;` and `nextMenuDelayMs(rand: number): number` (linear map of `rand` in 0..1 onto that range). If `levelParams` cannot produce `size` slots, use the params' own slot count and document it in the code (the scene reads `board.length`).

- [ ] **Step 1: Failing tests:** `createMenuToilet(1)` board length >= 6 and every slot valid per core `isValidBoard`-equivalent behaviour (use only the public API: simulate 500 `step()`s for seeds 1..5 and assert every returned `board` has the same length as the initial one); occupancy of non-`gap`/non-`outOfOrder` slots stays between 15% and 85% of slots on average over 500 steps (Review Focus 2); `leave` changes never target a `child`, `parent`, `shy`, `splasher`, `gap` or `outOfOrder` (compare the previous board's occupant at `index`); `arrive` changes only target a previously free slot; the same seed gives the same sequence of `(kind,index)`; `nextMenuDelayMs(0) === 2000`, `nextMenuDelayMs(1) === 4000`.
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- menuToilet`. Expected: FAIL.
- [ ] **Step 3: Implement** to the signatures above (the tests' occupancy guard may force a retry rule: when occupancy would leave 15%..85%, bias the kind choice towards `arrive` or `leave` accordingly).
- [ ] **Step 4: Run** the focused test then the full suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat(game): pure menu toilet simulation`.

---

### Task 3: Animated menu backdrop

**Files:**
- Create: `apps/game/src/scene/menuBackdrop.ts`
- Modify: `apps/game/src/scene/StartScene.ts`, `apps/game/src/scene/RigLayer.ts` (single-slot update), `apps/game/test/rigLayer.test.ts` (extend)
- Test: `apps/game/test/menuBackdrop.test.ts` (fake scene)

**Interfaces:**
- Consumes: `createMenuToilet`, `nextMenuDelayMs` (Task 2); `RigLayer`, `rigTexturesReady`; `BoardFx`; `urinalRects`, `standRect`, `floorStripH` (Task 1); `motionTween`; `getSettings` (`../settings`); `containImage`, `stretchImage`, `hasTexture` (`placeholders.ts`).
- Produces: `RigLayer.setSlot(index: number, kind: OccupantKind | null, rect: Rect): void` (acquire or release exactly that slot's rig, new rig starts idle with a random phase; no effect on other slots); `class MenuBackdrop { constructor(scene: Phaser.Scene); start(): void; stop(): void }`. `start()` builds, behind everything else in `StartScene` (depth below the existing UI): `bg_wall`/`bg_floor` images, for each slot the floor strip image (`floor_wet`/`floor_pee`) or clean strip, the `urinal`/`urinal_oos` image (as `GameScene` does), the rigs via `RigLayer.sync`, `BoardFx.setBoard`, and a dimming rectangle (black, alpha 0.55) above them; the row is vertically shifted so it sits behind the buttons (builder tunes). With animations enabled it schedules `time.addEvent`/`delayedCall` using `nextMenuDelayMs(Math.random())`; each `MenuToilet.step()` result updates the floor image, the slot's rig via `setSlot` (arrive: alpha 0->1 and a small slide in via `motionTween`; leave: alpha 1->0 then released) and calls `BoardFx.setBoard` again (cheap, particles restart). With animations disabled: draws the static initial board, schedules nothing, `BoardFx.setBoard` spawns nothing (already true). `stop()` removes the timer, clears `RigLayer`/`BoardFx`, kills tweens. `StartScene` creates the backdrop right after the background rectangle (replacing the flat colour as needed) and calls `stop()` on `shutdown`.

- [ ] **Step 1: Failing tests.** `rigLayer.test.ts`: `setSlot(2,'plain',rect)` makes `rigAt(2)` non-null and leaves `rigAt(0)` untouched; `setSlot(2,null,rect)` releases it (`rigAt(2)` null, pool does not grow on the next `setSlot`). `menuBackdrop.test.ts` (fake scene, animations enabled): `start()` schedules exactly one pending timer; firing it applies a change and schedules the next; `stop()` removes the pending timer and a second `stop()` is safe; `start()` then `stop()` then `start()` leaves exactly one pending timer (Review Focus 1); animations disabled: `start()` schedules no timer (Review Focus 3).
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- rigLayer menuBackdrop`. Expected: FAIL.
- [ ] **Step 3: Implement** `RigLayer.setSlot`, `MenuBackdrop`, and the `StartScene` wiring (title, texts and buttons stay exactly as now, only drawn above the dimmed backdrop; buttons keep their tap handling and the settings gear stays on top).
- [ ] **Step 4: Run** the full suite and typecheck. Expected: PASS.
- [ ] **Step 5: Visual and perf check** in the browser pane (`?perf`): menu shows the dimmed toilet, people arrive and leave every 2-4 s, texts and buttons stay readable, tap on a button still starts a run, settings overlay still works, returning to the menu after a run starts a fresh backdrop (no doubled people). **Commit** `feat(game): animated toilet behind the main menu`.

---

### Task 4: "Dobrze" banner

**Files:**
- Create: `apps/game/src/scene/GoodBanner.ts`
- Modify: `apps/game/src/scene/GameScene.ts` (`PickedBest` handler, `syncFromState`/clear paths, `create`, `init`)
- Test: `apps/game/test/goodBanner.test.ts`

**Interfaces:**
- Consumes: `motionTween`, `makeText`, `outlinedRect`/`PALETTE`, `t('game.good')`, `Rect`.
- Produces: `class GoodBanner { constructor(scene: Phaser.Scene); show(anchor: { x: number; y: number }): void; hide(): void }`. Constructor preallocates (hidden, depth 520, above the hero at 500): one rounded white bubble `Graphics` with dark outline and a small tail, one `Text` ("Dobrze!" via `t('game.good')`, green `PALETTE.textGood`, refreshed with `setText` in `show` so the language is right), and 5 star shapes. `show` places the bubble above `anchor`, pops it (scale 0.3 -> 1.15 -> 1 with `Back.easeOut`), spins/fades the stars outward, then holds; `hide` kills tweens and hides everything; calling `show` twice restarts cleanly. With animations disabled the end state shows at once without stars moving.

- [ ] **Step 1: Failing tests** (fake scene as in `characterRig.test.ts`): `show` makes the bubble and text visible and sets the text to the Polish and English strings per `setLanguage`; two quick `show` calls leave exactly one visible banner; `hide` after `show` hides everything and kills tweens (Review Focus 4); animations disabled: no tweens are added and elements are visible after `show`.
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- goodBanner`. Expected: FAIL.
- [ ] **Step 3: Implement** `GoodBanner`; in `GameScene` construct it in `create`, call `show` from the `PickedBest` handler at the hero's head (`standRect(rect)` top centre) **instead of** the green `cameraFlash` and the `say(t('game.good'))` call, and `hide` wherever `reactionFx.clear()` is called (skip, next level, shutdown).
- [ ] **Step 4: Run** the full suite and typecheck. Expected: PASS.
- [ ] **Step 5: Visual check** in the browser pane: best pick shows the banner above the happy hero, a tap during the result skips and hides it, a worse pick shows no banner. **Commit** `feat(game): animated Dobrze banner`.

---

### Task 5: Verification and handoff

- [ ] **Step 1:** `npm test` at the repo root and `npm run typecheck -w @pisuar/game`. Expected: all green.
- [ ] **Step 2:** Add a short "Art pass 2" row to `docs/progress/perf-measurement.md` (menu backdrop adds up to 8 rigs plus BoardFx; measure on the phone: menu idle FPS, Hard 18 urinals).
- [ ] **Step 3:** Build the perf APK: `npm run build:android:perf -w @pisuar/game` then `gradlew.bat assembleDebug` from PowerShell in `apps/game/android` (the npm script cannot find `gradlew.bat` on this machine). Report the APK path. **Commit** docs `docs: art pass 2 notes`.
