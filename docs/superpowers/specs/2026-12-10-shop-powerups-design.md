# Shop and power-ups (design)

Date: 2026-12-10. Owner's words are marked "owner"; the rest is my call.

## Intent
Give coins a purpose: power-ups bought with coins that help the player during a run. Prices must make them "reachable but not easy" (owner), because coins will later also be sold as micro-transactions; buying coins should be a shortcut, not a necessity.

## Economy (agreed in conversation)
- Keep the owner's round prices. Raise earnings instead: `SCORING.rewardBest` 10 → **20**, `penaltyPerCost` 3 → **6**, `maxPenalty` 15 → **30**.
- Shop in the menu: normal price. Shop opened during a run: **+50%** (rounded to whole coins).
- Old `PERK_BASE` doubling prices are removed; skip and continue become inventory items.
- All prices and the in-run markup live in one config table.

## Power-ups (owner, with my calls marked)
| Id | Name | Icon | Price | Effect |
|---|---|---|---|---|
| hint | Podpowiedź | ? | 50 | Bobbing yellow arrows over **2** (easy) / **3** (medium, hard) urinals; at least one is a best urinal, the rest are the next-lowest-cost free urinals (my call). After the pick, arrows turn green (best) / red (not best), whatever the player picked. |
| skip | Pominięcie | arrow | 250 | Replaces today's skip: next board, no score change. |
| pants | Nowe spodnie | trousers | 500 | Replaces today's "continue" after peeing. |
| freeze1 | Zamrożenie I | 1 hourglass | 50 | Freezes time 3 s. |
| freeze2 | Zamrożenie II | 2 hourglasses | 100 | 5 s. |
| freeze3 | Zamrożenie III | 3 hourglasses | 200 | 10 s. |
| plugs | Zatyczki | nose with plugs | 200 | For this board: smell and pee-floor penalties are ignored, so urinals next to smelly / on pee floor count as good. |
| mop | Mop | mop | 200 | Removes all wet floors from the board (and cancels a planned mop event, my call). |
| cleaner | Sprzątacz | plugs + mop | 300 | Plugs + Mop together. |
| starter | Koszyk Starter (bundle) | basket | 700 | 1 skip, 1 pants, 1 freeze1, 1 hint (worth 850, "you save 150"). Bundle descriptions must state the saving. |

**Freeze (owner):** no new arrivals or dynamic events and the clock stops; the timer turns blue, the board gets a pale/desaturated overlay, music cuts sharply and fades back in at the end. Player may still pick during a freeze (my call). Freeze I/II/III are separate items, each usable once per board, so they stack (max 18 s, my call).

**Rules (owner):** any number of different power-ups per board, but each power-up **once per board**. Stacking is allowed but at a loss (e.g. hint then skip: the hint is spent). Pants: used on the peed summary; if the player has none, the summary offers buying one on the spot at the in-run price (+50%), button disabled when coins are short (owner agreed).

## Shop screen (owner)
- New icon in the top bar **next to the pause / settings button**, always available (menu and in-game). In-game, opening the shop pauses the run (my call, same as pause).
- Separate screen styled as **a row of urinal-baskets with power-ups lying in them**. Under each: price. In the top-right corner of each: a small **"?"** opening a popup with the description and a single **OK** button.
- Bundles shown in the same row (or a second row) with the saving in their description.
- Buy without enough coins: "denied" sound (~0.5 s). Buy with enough: "bought" sound (~0.5 s) + falling-coins animation.

## In-game bar (owner)
- Buttons with icons, each with a small circle showing the owned count.
- Count = 0: grey icon; tap → "none" sound (~0.5 s, shared by all icons).
- Already used this board: darker and faded; tap → "used" sound (~0.5 s, shared, different from "none").
- Using a power-up: short animation + its own sound (~0.5 s).
- Placement (my call): a row along the bottom edge, left of the existing skip area (the old skip button is removed; skip becomes a bar icon).

## Sounds (new placeholders, silent files + catalogue entries in `soundCatalog.ts`)
`shop_denied`, `shop_bought`, `pu_none`, `pu_used`, `pu_hint`, `pu_skip`, `pu_pants`, `pu_freeze`, `pu_freeze_end`, `pu_plugs`, `pu_mop`, `pu_cleaner` (each ~0.5 s, `ui` or `game` channel).

## Non-goals / anti-goals
- No real-money purchases yet (but keep the shop's data model ready for a coin-pack row later).
- No ads, no timers on purchases.
- Anti-goals: a power-up changing what core considers "best" in a way the result screen does not explain; losing inventory on app kill (inventory saved immediately on every change); FPS below 60 on 18 urinals.

## Approaches
- **A. Logic in `packages/core` + new `ShopScene` and an in-game power-up bar (chosen).** Core: `inventory`, `powerUps.ts` (catalogue, prices, once-per-board rules, hint selection, freeze clock, plugs/mop board transforms), new commands `usePowerUp` / `buy`. App: `storage` saves inventory, `ShopScene` (Phaser), `PowerUpBar`, FX. Matches how the game is built today (pure, tested core; Phaser scenes).
- B. Shop as a DOM/HTML overlay above the canvas: easier text layout, but the whole game is canvas-drawn, so it would look foreign and need separate input/back-button handling. Rejected.

## Design notes for the builder
- Plugs: implement as a per-board cost-weight override (smelly penalty and pee floor weight → 0) passed to `bestIndices` / scoring / `pickReason`, so result screens explain picks consistently.
- Freeze: game clock in core accumulates only unfrozen time; dynamic events use the same clock.
- Hint selection: pure function of board + mode → indices; deterministic.
- Storage: schema version bump; `inventory: Record<PowerUpId, number>`; migration keeps balance.
- Strings in `pl` and `en`.

## Left to the builder
Icon art, exact layout of the shop row, animation details, overlay colours.

## Execution
SDD: core economy, core power-up rules, storage, shop scene, in-game bar, FX/sounds are separable tasks.

## Builder-check answers (my calls)
- **Skip and continue migration:** buying on the spot with doubling prices is removed. Skip can only be used if one is owned (count 0 → "none" sound; the player can open the in-game shop at +50%). Pants are the one exception: the peed summary offers buying one on the spot (owner). Shipped after the difficulty-modes migration; additive storage bump.
- **Plugs scope:** "smell" = the smelly person's neighbour penalty and the floor-scent decay of pee floors. Pee floor weight becomes 0 and smelly persons count as plain. Wet floors are unaffected, because Mop handles those. Cleaner = both.
- **Result screen with plugs active:** reasons are computed with the same overridden weights, and a small plugs icon shows next to the result text so the player sees why smell didn't count.
