# Shop and Power-ups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Coins buy power-ups in a shop (menu price, +50% in-run); owned power-ups appear as a bar in the game, usable once each per board.

**Architecture:** Pure core modules: `economy.ts` (catalogue, prices, bundles), `inventory.ts`, `powerUps.ts` (hint pick, weight overrides, board transforms), plus new `Command`s / `GameEvent`s and a freeze-aware clock in `game.ts`. App: storage v3 with inventory, `ShopScene`, `PowerUpBar`, FX and sound placeholders. Ships after difficulty modes (storage v2).

**Tech Stack:** Phaser 3.80, TypeScript strict, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-shop-powerups-design.md`

## Global Constraints
- `SCORING`: `rewardBest 20`, `penaltyPerCost 6`, `maxPenalty 30`.
- Prices: hint 50, skip 250, pants 500, freeze1 50, freeze2 100, freeze3 200, plugs 200, mop 200, cleaner 300, starter bundle 700 (= skip+pants+freeze1+hint, worth 850, saves 150). In-run price = `Math.round(price * 1.5)`.
- Freeze seconds: 3 / 5 / 10; separate items, each once per board, may stack.
- Hint arrows: 2 on easy, 3 on medium/hard; ≥1 best.
- Each power-up at most once per board; any number of different ones per board.
- Plugs: smelly → counted as plain; pee floor weight → 0 (own slot and scent). Wet untouched. Cleaner = plugs + mop.
- Pants: peed summary; none owned → buy-on-spot at in-run price (500 → 750), disabled when short.
- Sounds ~0.5 s, silent placeholders + `soundCatalog.ts` entries: `shop_denied`, `shop_bought`, `pu_none`, `pu_used`, `pu_hint`, `pu_skip`, `pu_pants`, `pu_freeze`, `pu_freeze_end`, `pu_plugs`, `pu_mop`, `pu_cleaner`.
- Strings in `pl` and `en`; 60 FPS on 18 urinals (`?perf`).

## Review Focus
- App killed right after a purchase or a use: inventory and balance on relaunch match (save on every change).
- Using skip/pants/freeze while paused, during `DOOR_CLOSED`, or in `LEVEL_RESULT`: ignored, nothing consumed.
- Freeze active when a planned dynamic event's `applyAtMs` is reached: it is delayed, not lost and not applied early; telegraph timing is still respected after unfreeze.
- Hint on a board with exactly 2 free urinals on medium (3 wanted): shows 2, no crash.
- Mop when a mop event is pending: the event is cancelled (`Cancelled`), board stays consistent.

---

### Task 1: Economy constants and catalogue

**Files:**
- Create: `packages/core/src/economy.ts`
- Modify: `packages/core/src/config.ts` (`SCORING`, remove `PERK_BASE`), delete `packages/core/src/perks.ts`, `packages/core/src/index.ts`
- Test: `packages/core/test/economy.test.ts`, `packages/core/test/balance.test.ts` (perk references)

**Interfaces:**
- Produces:
  ```ts
  export type PowerUpId = 'hint'|'skip'|'pants'|'freeze1'|'freeze2'|'freeze3'|'plugs'|'mop'|'cleaner';
  export const POWER_UP_IDS: readonly PowerUpId[];
  export type ShopItemId = PowerUpId | 'starter' | 'mysteryBox';  // mysteryBox listed now, sold by the gifts plan
  export interface ShopItem { id: ShopItemId; price: number; contents: Partial<Record<PowerUpId, number>>; }
  export const SHOP: readonly ShopItem[];   // order = shop display order
  export const IN_RUN_MARKUP = 1.5;
  export function shopPrice(id: ShopItemId, inRun: boolean): number;
  export function bundleSaving(id: ShopItemId): number; // 0 for singles; starter → 150
  export const FREEZE_MS: Record<'freeze1'|'freeze2'|'freeze3', number>; // 3000/5000/10000
  ```
  `mysteryBox` (250) is excluded from `SHOP` until the gifts plan adds it.

- [ ] **Step 1:** Tests: every price from Global Constraints; `shopPrice('hint', true) === 75`, `shopPrice('pants', true) === 750`; `bundleSaving('starter') === 150`; `SCORING` values.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; fix compile errors from removing `PERK_BASE` by leaving `buyPerk` temporarily rejecting (replaced in Task 3). **Step 4:** core tests PASS. **Step 5:** Commit `feat(core): economy and shop catalogue`.

### Task 2: Inventory and power-up rules (pure)

**Files:**
- Create: `packages/core/src/inventory.ts`, `packages/core/src/powerUps.ts`
- Test: `packages/core/test/inventory.test.ts`, `packages/core/test/powerUps.test.ts`

**Interfaces:**
- Consumes: `PowerUpId`, `SHOP` (Task 1).
- Produces:
  ```ts
  export type Inventory = Record<PowerUpId, number>;
  export function emptyInventory(): Inventory;
  export function buyItem(inv: Inventory, balance: number, id: ShopItemId, inRun: boolean):
    { ok: true; inventory: Inventory; balance: number; price: number } | { ok: false; price: number };
  export function hintIndices(board: Board, mode: Difficulty, w?: CostWeights): number[]; // sorted, ≥1 best, length min(2|3, free)
  export function plugsWeights(w?: CostWeights): CostWeights; // smelly ≡ plain, floor.pee 0
  export function mopBoard(board: Board): Board;               // wet → clean
  ```

- [ ] **Step 1:** Tests: `buyItem` ok/denied, starter adds 4 items and costs 700; `hintIndices` contains a `bestIndices` member, has 2 on easy / 3 on hard, falls back to free count, deterministic for equal boards; `plugsWeights` makes a urinal next to a smelly person and on a pee floor tie with an equally spaced clean one; `mopBoard` leaves pee and occupants.
- [ ] **Step 2–5:** FAIL → implement (hint: best indices first, then free urinals by ascending cost, then ascending index) → PASS → commit `feat(core): inventory and power-up rules`.

### Task 3: Game commands, once-per-board, freeze clock

**Files:**
- Modify: `packages/core/src/game.ts`, `packages/core/src/index.ts`
- Test: `packages/core/test/game.test.ts`, `packages/core/test/events.test.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `GameOptions.inventory: Inventory`; `GameState.inventory`, `usedThisBoard: PowerUpId[]`, `frozenMs: number` (remaining), `hint: number[] | null`, `plugs: boolean`.
  - Commands: `{type:'usePowerUp'; id: PowerUpId}`, `{type:'buy'; id: ShopItemId}` (replaces `buyPerk`, valid in any phase; in-run when phase ≠ `START`), `skipLevel` now = `usePowerUp skip`.
  - Events: `PowerUpUsed {id}`, `PowerUpUnavailable {id; reason:'none'|'used'|'phase'}`, `Bought {id; price}`, `BuyDenied {id; price}`, `FreezeEnded`, `Continued` (pants).
  - Pants: valid only in `SUMMARY` && !endedByPlayer; consumes one; resumes like old continue. If none, UI sends `buy pants` then `usePowerUp pants`.
  - Scoring/reasons on a plugs board use `plugsWeights()`.
- [ ] **Step 1:** Tests: each id usable once per board (second → `used`), resets on new board; 0 owned → `none`; hint sets `state.hint`; skip moves to next board without score change; freeze2 → 5000 ms of ticks do not lower `timeLeftMs` nor apply pending events, then `FreezeEnded`; freeze1+freeze3 stacked → 13000 ms; mop clears wet and cancels a pending mop event; plugs changes `best` for a smelly-neighbour board; buy in-run charges 1.5×.
- [ ] **Step 2–5:** FAIL → implement → full core tests PASS → commit `feat(core): power-up commands and freeze clock`.

### Task 4: Storage v3 and session wiring

**Files:**
- Modify: `apps/game/src/storage.ts`, `apps/game/src/session.ts`
- Test: `apps/game/test/storage.test.ts`, `apps/game/test/session.test.ts`

**Interfaces:**
- Produces: `Saved.inventory: Inventory`; key `pisuar-chooser-save-v3`, v2 in `LEGACY_KEYS` (additive: records kept); session saves after every `Bought`, `PowerUpUsed`, `Continued`; `session.getInventory()`, `session.buy(id)` usable from the menu (no run).
- [ ] Steps: tests (v2 → v3 keeps balance+records, inventory zeros; negative/garbage counts → 0; save after a use) → FAIL → implement → PASS → commit `feat(game): persist inventory`.

### Task 5: Sounds and strings

**Files:**
- Modify: `apps/game/src/soundCatalog.ts` (+ `Cue` union, `CUE_KEYS`), `apps/game/src/strings.ts`, run `apps/game/scripts/generate-assets.mjs`
- Test: existing catalogue/asset tests

- [ ] Steps: add the 12 sounds (Global Constraints) with Polish event descriptions; add strings: item names, descriptions (bundle descriptions state "oszczędzasz 150 monet" / "you save 150 coins"), "Sklep"/"Shop", "Kup"/"Buy", "OK"; generate placeholder wavs; tests PASS; commit `feat(game): shop sounds and strings`.

### Task 6: ShopScene

**Files:**
- Create: `apps/game/src/scene/ShopScene.ts`, `apps/game/src/scene/shopLayout.ts`, `apps/game/src/scene/CoinRain.ts`
- Modify: `apps/game/src/main.ts` (register scene), `apps/game/src/scene/TopBar.ts` / `topBarLayout.ts` (shop icon next to pause/settings in menu and game), `apps/game/src/backAction.ts`
- Test: `apps/game/test/shopLayout.test.ts`

**Interfaces:**
- Consumes: `SHOP`, `shopPrice`, `bundleSaving`, `session.buy`.
- Produces: `shopLayout(count): { baskets: Rect[]; help: Rect[] }` (one urinal-basket per item, "?" at each basket's top-right); `ShopScene` started with `{ inRun: boolean }`, returns to caller (in-run: game stays paused; resumes on close).
- [ ] **Step 1:** Layout tests: rects inside 1920×1080, don't overlap, "?" rect inside its basket's top-right quarter, ≥ 96 px touch size.
- [ ] **Step 2–3:** FAIL → implement: row(s) of urinal-baskets drawn from `urinal.svg` tinted, power-up icon in each, price below (in-run price when `inRun`), "?" → popup (name, description, OK); tap basket → buy: success = `shop_bought` + `CoinRain` (≈12 coins falling, `motionTween`, skipped when animations off) and count badge update; denied = `shop_denied` + short shake of the price. Back/Android back closes the shop.
- [ ] **Step 4:** Tests PASS; preview: buy with and without coins, open from menu and in-run (prices +50%), screenshot.
- [ ] **Step 5:** Commit `feat(game): shop scene`.

### Task 7: In-game power-up bar and effects

**Files:**
- Create: `apps/game/src/scene/PowerUpBar.ts`, `apps/game/src/scene/powerUpBarLayout.ts`, `apps/game/src/scene/HintArrows.ts`, `apps/game/src/scene/FreezeFx.ts`
- Modify: `apps/game/src/scene/GameScene.ts` (remove `SKIP_RECT` button, route bar taps, react to new events), `apps/game/src/audioEngine.ts` (instant music cut + fade-in helper)
- Test: `apps/game/test/powerUpBarLayout.test.ts`, `apps/game/test/powerUpBarState.test.ts`

**Interfaces:**
- Consumes: Task 3 commands/events.
- Produces: `barIconState(inv, used, id): 'none' | 'used' | 'ready'` (pure); layout of 9 icons along the bottom edge.
- [ ] **Step 1:** Tests: icon state rules; layout fits, no overlap with board slots or the pause button.
- [ ] **Step 2–3:** FAIL → implement:
  - icons with count badge; `none` grey (tap → `pu_none`), `used` dark + faded (tap → `pu_used`), `ready` tap → `usePowerUp` + its sound + a ~300 ms pop.
  - `HintArrows`: yellow arrows bobbing (±12 px, 600 ms loop) over `state.hint`; after the pick, green on best, red on others.
  - `FreezeFx`: timer text blue, board pale overlay (alpha ~0.35), music volume to 0 instantly, fade-in ~600 ms on `FreezeEnded` (`pu_freeze_end`).
  - Plugs/mop/cleaner: short icon flash over the board; mop removes wet floors with a wipe; plugs hides stink FX for the board; result text shows a small plugs icon when plugs were active.
  - Peed summary: pants button uses inventory; none → "Kup spodnie (750)" via `buy` then `usePowerUp`.
- [ ] **Step 4:** Tests PASS; preview with `?perf` on hard (18 urinals) shows ≥ 60 FPS during freeze + hint; screenshots.
- [ ] **Step 5:** Commit `feat(game): power-up bar and effects`.

### Task 8: Tutorial and docs touch-up
- [ ] Add one tutorial slide (text only) about the shop and power-ups (`tutorialSlides.ts`, both languages); update `docs/progress/RESUME.md`; root `npm test && npm run typecheck` PASS; commit `docs: shop and power-ups`.
