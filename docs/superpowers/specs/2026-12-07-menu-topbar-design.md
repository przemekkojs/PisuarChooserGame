# Menu slim buttons and shared top bar (design)

Follow-up to art pass 2 (`2026-12-07-art-fixes-menu-design.md`, branch `feat/art-characters`). Short design; owner's words are marked, everything else is my call.

## Why
Owner: the big difficulty buttons completely cover the new animated toilet behind the menu, so it "looks pointless". The menu should show the backdrop, and the top of the app should be one consistent bar.

## Goals (owner)
1. Difficulty buttons semi-transparent.
2. A top bar visible everywhere in the app (black or semi-transparent): settings gear on the left in the menu, points on the right always, with a coin-style icon. During play: **pause only** on the left (owner), current level in the middle, the timer stays **big, just below the bar** (owner).
3. Button format `Łatwy | 10` (difficulty | record) instead of two lines; colours: easy green, medium yellow/orange, hard red; light texture, small speckles are enough.
4. Title "Pisuar Chooser" higher, slimmer buttons directly under it.

## Non-goals / anti-goals
- No settings access added in game (none today; owner chose pause-only on the left).
- No gameplay, core or scoring changes. No new strings beyond what the layout needs; any new text in Polish and English.
- Must not cost FPS (budget >= 60), must not block taps on the backdrop-less areas incorrectly, no `Text` created per frame/event.

## Approaches
- **A. A shared `TopBar` class each scene builds (chosen by owner).** Scene passes the left control (gear or pause) and an optional centre label; points on the right. Fits current code (gear and pause already live in their scenes), testable with fake scenes. Redrawn on scene switch, visually identical.
- B. A separate always-on-top Phaser scene: one bar for the whole app, but needs cross-scene input routing and state (pause, level, points) and risks tap leaks. Rejected.

## Design
- `TopBar` (new, `apps/game/src/scene/TopBar.ts`): full-width bar, height ~120 of 1080, black alpha ~0.6, depth above the scene's overlays (pause, settings, summary). Right: coin icon drawn from shapes + balance number (`setBalance(n)`). Left: a slot rect the scene uses for its own button (StartScene gear, GameScene pause; existing tap handling moves to that rect). Centre: optional text (`setCentre(text)`), used in game for the level label (`levelLabel(s.playerLevel)`).
- `StartScene`: title higher (just under the bar); remove "Punkty: X" line (points now in bar) and the "Wybierz trudność" line (my call: coloured buttons are self-explanatory); 3 buttons ~520x130 right under the title, text `${difficultyLabel} | ${record}`, fill colours green / yellow-orange / red at alpha ~0.8 with dark outline, speckle texture drawn once at create (a few dozen small darker dots per button, cosmetic `Math.random`). The menu backdrop row stays visible below/around them (re-tune `ROW_SHIFT_Y` so the urinals and people are mostly unobscured).
- `GameScene`: HUD right text `level | balance` replaced by the bar (balance right, level centre); pause button moves into the bar's left slot; timer stays big, positioned just below the bar.
- Overlays (pause, settings, summary) render under the bar; the bar stays readable on top of them.

## Left to the builder
Exact sizes, colours, alpha, speckle count, coin drawing, title y, `ROW_SHIFT_Y` retune (check in the browser at the phone aspect), whether the old `common.points` string remains used anywhere.
