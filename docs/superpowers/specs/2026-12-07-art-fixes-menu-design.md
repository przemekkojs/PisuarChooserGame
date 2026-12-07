# Art pass 2: standing on the floor, animated menu, "Dobrze" banner (design)

Follow-up to `2026-12-07-art-board-characters-design.md` (part 1, built on branch `feat/art-characters`, phone-tested: >= 80 FPS at 18 urinals). Short design for a small-to-medium change; the owner's words are marked, everything else is my call.

## Owner feedback (phone test)
1. Characters look like they stand *on* the urinals. They should be lower, more realistic, and stand **on the floor**.
2. The animated main menu is missing (it was part of the agreed art pass 2, not built yet).
3. (Agreed earlier, still open) the green "Dobrze" should be a nicer animated banner instead of the green flash + plain text.

## Goals
- **Floor standing:** every occupant rig and the hero have their feet on the floor strip below the urinal (bottom at the strip's vertical centre), in front of the urinal, about as tall as the slot rect. One shared pure function computes that rectangle so occupants, hero, brawl effects and the smelly person's flies agree. *call: height about the slot height, width 90% of the slot, so an adult hides the urinal behind them.*
- **Animated menu:** the 3 difficulty buttons stay. Behind them, under a dark dimming layer, a live toilet: urinals, floors, occupant rigs, drips/stink/flies from part 1. Every 2-4 s (random, cosmetic RNG) one change happens following the game rules: someone *arrives* (plain, rarely smelly), someone *leaves* (plain or smelly, floor gets wet, a pee floor stays), occasionally a *mop* wets a clean free floor. The board is a normal generated board (core `generateBoard`, `applyEvent`), so it can never show an impossible state. *call: 8 urinals, hard-level parameters so the cast is varied (parent+child, shy, splasher, smelly).*
- **"Dobrze" banner:** on a best pick, no green camera flash; a speech-bubble style banner (white rounded bubble, dark outline, green text, small stars) pops with overshoot above the hero, who already does the happy pose. Same banner holds for the result wait, hides on skip/next level. *call: pooled objects created in `create`, no Text created mid-game; "Dobrze!" strings exist in both languages already (`game.good`).*

## Non-goals / anti-goals
- No new gameplay and no core changes. No sound (part 3). No tutorial (next project).
- Menu must not cost FPS (budget >= 60 FPS; target stays 80+), must not make buttons unreadable, must not block taps.
- With "Disable animations" the menu shows one static board (no arrivals/leavings, no particles), the banner appears static and hides on the normal schedule.

## Constraints
Same as part 1: Phaser 3.80, all motion via `motionTween`, pooling, `Math.random` only for cosmetics, new text in both languages (none expected), perf checked with the overlay.

## Approaches
1. Floor standing: a shared pure `standRect(slotRect)` (chosen) vs scaling in each consumer; shared function avoids four places drifting apart.
2. Menu board: reuse `RigLayer` and `BoardFx` and draw urinals/floors as plain images (chosen) vs baking a second RenderTexture; with ~8 slots plain images are cheap, no bake needed, rigs must be live anyway.
3. Menu driver: a pure `menuToilet.ts` state machine over core `generateBoard`/`applyEvent` (chosen, unit-testable) vs ad-hoc scene code.

## Left to the builder
Exact stand rect numbers (tune by eye), menu vertical offset so the row sits behind the buttons, banner timings and star shapes, arrive/leave transition (fade/slide) details, `RigLayer` single-slot update API.
