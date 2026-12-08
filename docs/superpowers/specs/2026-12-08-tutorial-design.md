# Tutorial (design)

Date: 2026-12-08. Branch `feat/art-characters` (art pass 2, top bar, styled overlays already built and owner-approved). Owner's words are marked "owner"; everything else is my call and says so.

## Intent and why
New players do not know the etiquette the game scores: which urinal is "best" and why. The tutorial teaches the rule, the board, every urinal state, every disturbing character, and then lets the player practise on a few hand-made puzzles before the first real run. It must look and feel like the game (same board, same animated characters), not like a manual.

## Goals (owner)
1. Explain the rule: pick the best possible urinal.
2. Explain the board: a row of urinals you tap.
3. Explain urinal states: out of order, wet floor, pee floor, smell, etc.
4. Explain the disturbing characters.
5. A few boards with the solution, as **puzzles**: the player taps a urinal, gets told whether it was best and why, then sees the solution.
- Navigation: left/right **triangle buttons** styled like the gear / pause buttons, plus **swipe** gestures.
- **Skippable**, with a **confirmation**.
- Main menu: a new **"?" button right next to the gear** on the left of the top bar (`[⚙] [?]`); it starts the tutorial again, any number of times, and it can be left again.
- Shown automatically on first launch (from the earlier backlog note), in Polish and English.

## Non-goals / anti-goals
- No gameplay or core rule changes; puzzles are judged by core's own `bestIndices` / `pickReason`, never by tutorial-specific rules.
- No timer, no points or records change, no sound (sound files are a later project).
- Anti-goals: a swipe must never pick a urinal; a tap on an arrow must never pick a urinal; the tutorial must not drop FPS below the 60 FPS budget; the player must never get stuck (every slide can move on).

## Constraints
Phaser 3.80, TypeScript strict, `packages/core` unchanged, all motion via `motionTween`, "Disable animations" respected (static rigs, no particles, no slide transition), pooled/created-once objects, all text in `strings.ts` for `pl` and `en`, 1920x1080 canvas, perf checked with `?perf`.

## Approaches
- **A. Separate `TutorialScene` (chosen by owner).** Slides described as data in one pure module; the scene renders boards with the same pieces as the game (urinal/floor images, `RigLayer`, `BoardFx`, `standRect`) and judges puzzles with core. Starts from the menu's "?" and on first launch before the menu.
- B. An overlay inside `StartScene` like the settings window: less wiring, but two live boards at once (menu backdrop + tutorial) risk FPS, and swipe/puzzle input would tangle with the menu's taps. Rejected.

## Design
**Flow.** First launch: Preload → Tutorial → Start. Later: Start → "?" → Tutorial → Start. Finishing or confirming "skip" stores a `tutorialSeen` flag (persisted like settings, via the existing storage backend) and goes to `StartScene`.

**Screen (my call).** The shared `TopBar` stays (balance on the right); its left slot holds a **"Pomiń / Skip"** button. Below it: slide title, the slide's board (urinals, floors, animated rigs, drips/stink/flies) in the middle, a short text under the board, progress dots at the bottom, and the two triangle buttons at the left and right edges at mid-height. On the last slide the right triangle becomes a green **"Graj! / Play!"** button that ends the tutorial.

```
[Pomiń]                                   🪙 120
              Tytuł slajdu
 [◀]   🚽 🧍 🚽 🚽 🧍 🚽 (live board)     [▶]
        krótki tekst objaśnienia
               ● ● ○ ○ ○ ○
```

**Slides (content, my call on the exact split and wording; owner's order):**
1. Rule: "Wybierz najlepszy wolny pisuar" — a short board with the hero highlighted at the best one.
2. Board: a row of urinals, tap a free one; time runs in the real game.
3. Urinal states, one slide each or grouped by two: out of order (`outOfOrder`), blocked slot (`gap`), wet floor (`wet`), pee floor (`pee`) and how its smell reaches neighbours.
4. Characters, one per slide or two per slide: `plain` (keep a gap), `smelly` (flies, stay far), `parent` + `child` (never next to a child), `shy`, `splasher`.
5. Puzzles: 4 hand-made boards of 5–6 urinals, easy to harder, each `bestIndices` unique or with all best answers accepted.

**Puzzle behaviour (my call).** Tapping a free urinal: if it is among `bestIndices`, the hero walks/appears there with the happy reaction and the "Dobrze!" banner; otherwise the hero shows the reaction for `pickReason` and a short reason line, then the best urinal(s) get highlighted. Either way the right arrow is available; "Spróbuj ponownie / Try again" resets the puzzle. Tapping an occupied or blocked slot shows the occupied reaction and its reason, no penalty.

**Input (my call).** A horizontal drag longer than ~120 px and mostly horizontal is a swipe (left = next, right = previous) and is never a tap; taps are recognised on pointer up only when the pointer moved less than ~20 px. Arrows and "Pomiń" are checked before the board.

**Skip confirmation (my call).** A small styled overlay (wall background like pause/settings): "Pominąć samouczek?" with green "Tak, pomiń" and red "Nie". Back button on Android: first opens the confirmation, second (on it) closes it.

**Menu "?" button.** Drawn in the top bar right of the gear, same size and style, a "?" glyph; tap starts `TutorialScene`. The bar's left area becomes two slots.

## Decisions from the builder check (my calls)
- **Length:** about 14 slides: rule, board, 4 state slides, 4–5 character slides, 4 puzzles. Short texts keep it quick; skip is always there.
- **Puzzle answers:** every index in `bestIndices` counts as correct. Boards are designed so a wrong pick's `pickReason` is a clear lesson. The builder authors the boards; the owner reviews them on the phone.
- **Boards are real core `Board` values** (hand-written `Slot[]`), rendered the way the menu backdrop does (`urinalRects`, floor/urinal images, `RigLayer.sync`, `BoardFx.setBoard`) — no running game session needed.
- **`tutorialSeen`** is set only on finishing or a confirmed skip; leaving mid-way (app killed) shows it again next launch. Replays via "?" do not touch it.
- **Language:** the existing device-language detection (`pl*` → Polish, else English) applies; no extra choice screen.
- **Android back:** with no confirmation open it opens the skip confirmation, both on first launch and on replay.

## Left to the builder
Exact slide count and texts (both languages; keep each text to 1–2 short lines), puzzle boards, sizes and positions, swipe thresholds, slide transition (short slide/fade, none when animations are disabled), how the hero appears at a picked urinal (reuse `ReactionFx`), progress-dot style, where `tutorialSeen` lives (settings store field or a separate key).
