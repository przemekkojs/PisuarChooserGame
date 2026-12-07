# Menu slim buttons and shared top bar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The animated menu toilet becomes visible: slim coloured semi-transparent difficulty buttons under a raised title, and one shared top bar (left control, optional centre label, coin + points right) in the menu and in the game.

**Architecture:** Pure layout module `topBarLayout.ts` (rects, depths) plus a Phaser `TopBar` class each scene builds (approach A). `StartScene` and `GameScene` move their gear/pause into the bar's left slot; points/level text moves into the bar.

**Tech Stack:** Phaser 3.80, TypeScript strict, Vitest (fake scenes as in `apps/game/test/goodBanner.test.ts`, `menuBackdrop.test.ts`).

**Spec:** `docs/superpowers/specs/2026-12-07-menu-topbar-design.md`. Branch `feat/art-characters` (continue on it).

## Global Constraints
- Game canvas 1920x1080 (`GAME_WIDTH`/`GAME_HEIGHT`); perf budget >= 60 FPS; no `Text` created per frame or per event (create in `create`, `setText` later).
- `packages/core` unchanged; no gameplay/scoring changes. Any new text in Polish and English (`strings.ts`).
- In game the left slot holds **only** the pause button (no settings in game). Timer stays big, just below the bar.
- Overlay depths today: pause 90, settings 95, summary 100, perf 1000. Bar depth 110 (above overlays, below perf).
- Commands: `npm test -w @pisuar/game` (focused `-- <name>`), `npm run typecheck -w @pisuar/game`; dev server `.claude/launch.json` "game-dev".
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` for subagent commits.

## Review Focus
1. Tap on the bar's left slot: menu opens settings, game pauses; tap elsewhere in the bar does nothing and never starts a run or picks a urinal. (Tasks 2, 3)
2. Pause overlay / summary open: bar still drawn on top and the pause button not double-handled (pause overlay owns taps while visible). (Task 3)
3. Balance changes (pick, skip cost, new run) update the bar's number in game; menu shows the current balance after returning from a run. (Tasks 2, 3)
4. Buttons stay inside the screen and do not overlap the bar or title at 1920x1080. (Task 2)
5. Large balances (e.g. 123456) fit right-aligned in the bar without overlapping the centre label. (Task 1)

## File structure
- Create `apps/game/src/scene/topBarLayout.ts` (pure), `apps/game/src/scene/TopBar.ts` (Phaser), tests `apps/game/test/topBarLayout.test.ts`, `apps/game/test/topBar.test.ts`.
- Modify `apps/game/src/scene/settingsLayout.ts` (`GEAR_RECT` moves to the left slot), `StartScene.ts`, `menuBackdrop.ts` (`ROW_SHIFT_Y`), `GameScene.ts`.
- Create `apps/game/src/scene/menuButtons.ts` (pure button layout/labels) + `apps/game/test/menuButtons.test.ts`.

---

### Task 1: Top bar

**Files:** Create `topBarLayout.ts`, `TopBar.ts`, `test/topBarLayout.test.ts`, `test/topBar.test.ts`.

**Interfaces:**
- Produces (`topBarLayout.ts`): `BAR_H = 120`, `BAR_ALPHA = 0.6`, `BAR_DEPTH = 110`, `LEFT_SLOT: Rect = { x: 16, y: 10, w: 100, h: 100 }`, `insideBar(y: number): boolean` (`y < BAR_H`).
- Produces (`TopBar.ts`): `class TopBar { constructor(scene: Phaser.Scene); setBalance(n: number): void; setCentre(text: string | null): void; readonly leftSlot: Rect }`. Constructor builds (depth `BAR_DEPTH`): full-width black rectangle alpha `BAR_ALPHA`, coin icon from shapes (gold circle, darker rim, small inner mark) and a right-aligned number text left of it at the right edge, a centred text (hidden until `setCentre`). The scene draws its own control into `leftSlot` (also at `BAR_DEPTH`).

- [ ] **Step 1: Failing tests.** `topBarLayout.test.ts`: `LEFT_SLOT` lies within `0..BAR_H` vertically and starts at x >= 0; `insideBar(BAR_H - 1)` true, `insideBar(BAR_H)` false. `topBar.test.ts` (fake scene): constructor creates exactly 2 `Text` objects; `setBalance(123456)` sets the number text to `'123456'` and its left edge stays right of `GAME_WIDTH / 2 + 300` (Review Focus 5, with the fake text width = chars * fontSize * 0.6); `setCentre('Poziom 3')` shows the centre text with that string; `setCentre(null)` hides it; every created object has depth `BAR_DEPTH`.
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- topBar`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** both files.
- [ ] **Step 4: Run** the full suite and typecheck. Expected: PASS.
- [ ] **Step 5: Commit** `feat(game): shared top bar`.

---

### Task 2: Menu: bar, slim coloured buttons, raised title

**Files:** Create `menuButtons.ts`, `test/menuButtons.test.ts`; modify `settingsLayout.ts`, `StartScene.ts`, `menuBackdrop.ts`; update `test/settingsLayout.test.ts` if it asserts the old gear position.

**Interfaces:**
- Consumes: `TopBar`, `LEFT_SLOT`, `BAR_H` (Task 1).
- Produces (`menuButtons.ts`): `MENU_TITLE_Y = 220`; `MENU_BUTTONS: { d: Difficulty; rect: Rect; fill: number }[]` — three rects `w 520, h 130`, `y = 340`, x at 100 / 700 / 1300; fills easy `0x3f9b4a` (green), medium `0xe0a030` (yellow-orange), hard `0xc23b3b` (red); `MENU_BUTTON_ALPHA = 0.8`; `menuButtonLabel(d: Difficulty, record: number): string` → `` `${difficultyLabel(d)} | ${record}` ``.
- `GEAR_RECT` becomes `LEFT_SLOT` (gear in the menu's left slot).

- [ ] **Step 1: Failing tests** `menuButtons.test.ts`: every button rect is inside 1920x1080, its top `> MENU_TITLE_Y + 60` and `> BAR_H` (Review Focus 4); the three rects don't overlap; fills are the three values above; `menuButtonLabel('easy', 10)` equals `'Łatwy | 10'` after `setLanguage('pl_PL')` and the English label `| 10` after `setLanguage('en_US')` (use the existing `difficultyLabel` strings). `settingsLayout.test.ts`: `GEAR_RECT` equals `LEFT_SLOT`.
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- menuButtons settingsLayout`. Expected: FAIL.
- [ ] **Step 3: Implement.** `StartScene`: build `TopBar` (`setBalance(session.getBalance())`, no centre), draw the gear into `LEFT_SLOT` at `BAR_DEPTH`; title at `MENU_TITLE_Y`; delete the `common.points` line and the `start.chooseDifficulty` line (keep the strings; `common.points` is still used by `pauseInfo.ts`); draw each button from `MENU_BUTTONS` with its fill at `MENU_BUTTON_ALPHA`, dark outline as today, one `Text` with `menuButtonLabel`; speckles: once in `create`, ~30 small darker dots per button (radius 3–7, fill black alpha 0.15, positions by `Math.random` inside the rect minus a 12 px margin) in the same `Graphics`. Tap handling uses the new rects; the gear tap uses `GEAR_RECT`. `menuBackdrop.ts`: retune `ROW_SHIFT_Y` so the urinal row sits below the buttons (start from row top ≈ 520) and check it in the browser.
- [ ] **Step 4: Run** the full suite and typecheck. Expected: PASS.
- [ ] **Step 5: Visual check** in the browser pane (`?perf`, show pane "preview"): bar on top with gear left and coin + points right, title and three coloured buttons, the toilet row and people mostly visible; gear opens settings; each button starts its run; returning from a run shows the updated balance. **Commit** `feat(game): slim coloured menu buttons under the top bar`.

---

### Task 3: Game: bar with pause, level and points; timer under the bar

**Files:** Modify `GameScene.ts` (HUD create, `PAUSE_RECT`, HUD refresh at the `hudText.setText` line, timer y); update tests that assert `PAUSE_RECT` if any.

**Interfaces:**
- Consumes: `TopBar`, `LEFT_SLOT`, `BAR_H` (Task 1); `levelLabel` (`format.ts`).
- Produces: `PAUSE_RECT = LEFT_SLOT`; `hudText` removed; the HUD refresh calls `topBar.setCentre(levelLabel(s.playerLevel))` and `topBar.setBalance(s.balance)`; timer text y = `BAR_H + 70` (big font unchanged).

- [ ] **Step 1: Failing test:** extract the HUD refresh into a pure `hudModel(s: Readonly<GameState>): { centre: string; balance: number }` in `apps/game/src/scene/format.ts`; test in `format.test.ts`: centre equals `levelLabel(s.playerLevel)`, balance equals `s.balance`.
- [ ] **Step 2: Run** `npm test -w @pisuar/game -- format`. Expected: FAIL.
- [ ] **Step 3: Implement** `hudModel` and the `GameScene` wiring: build `TopBar` in `create`; draw the pause button into `LEFT_SLOT` at `BAR_DEPTH`; delete `hudText`; timer y as above; pause tap still gated by `canPause` and by the pause overlay owning taps while visible (Review Focus 2); taps with `insideBar(y)` outside `PAUSE_RECT` are ignored (Review Focus 1).
- [ ] **Step 4: Run** the full suite and typecheck. Expected: PASS.
- [ ] **Step 5: Visual check** in the browser: bar with pause left, level centre, coin + points right; big timer just below the bar, not covering the door or urinals; pause works and the overlay sits under the bar; points update after a pick. **Commit** `feat(game): top bar in game with pause, level and points`.

---

### Task 4: Verification

- [ ] `npm test` at the repo root and `npm run typecheck -w @pisuar/game`: all green. Browser check of menu → run → summary → menu. Build the perf APK (`npm run build:android:perf -w @pisuar/game`, then `gradlew.bat assembleDebug` from PowerShell in `apps/game/android`) and report its path.
