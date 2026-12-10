# Gifts / mystery boxes (design)

Date: 2026-12-10. Depends on the shop/power-up inventory (`2026-12-10-shop-powerups-design.md`). Owner's words are marked "owner"; the rest is my call.

## Intent
A small surprise that rewards long runs and feeds the economy (owner: coins or, rarely, free power-ups).

## Goals (owner)
- One gift every **10 solved boards** in a run (skipped boards do not count).
- In-game only: a **mystery box icon with the count** of gifts won this run; an animation when one is won.
- Unpacked **after the run ends** (peed or ended by player), when returning to the main menu.
- Prizes: **100, 200, 300, 400 or 500 coins**, or (rarely) a **free power-up**.
- The mystery box can be **bought in the shop for 250** coins, same prize table (owner accepts it can be a loss).

## My calls (owner may correct)
- Odds: 100: 35%, 200: 25%, 300: 15%, 400: 8%, 500: 4%, power-up: 13% (random among hint, freeze1-3, plugs, mop, cleaner; never pants or skip). Expected value ≈ 195 coins, below the 250 price.
- Counter is per run; a pants-continue keeps the count; boards solved = scored picks, whether best or not (only skips excluded).
- Unopened gifts are saved immediately when won (app kill must not lose them) and unpacked on the next menu entry.
- Unpack screen: boxes open one by one with a short lid-pop and reward reveal; a tap skips to the total. Bought boxes open the same way right in the shop.
- Sounds (silent placeholders): `gift_won`, `gift_open`, `gift_coins`, `gift_powerup` (~0.5–1 s).

## Non-goals / anti-goals
- No paid-only boxes, no streak/daily systems.
- Anti-goal: the prize decided by UI code; the roll must be a pure, seeded core function so it can be tested.

## Approaches
- **A. Core `gifts.ts` (counter + roll) + storage of pending gifts + `GiftUnpackOverlay` in `StartScene` (chosen).** Small, tested, reuses the shop's inventory.
- B. Unpack inside the summary overlay. Owner asked for the menu; also overloads the summary. Rejected.

## Left to the builder
Box icon art, animation timing, unpack layout.

## Execution
SDD (core roll, storage, in-game icon, unpack overlay, shop entry).

## Builder-check answers (my calls)
- A board where the player peed does not count (it was not solved), even if pants continue the run. The counter is per run and is **not** reset by pants.
- Boards where hint, freeze, plugs, mop or cleaner were used count as long as the player made a pick that scored without peeing.
- Storage: additive bump after the shop's.
