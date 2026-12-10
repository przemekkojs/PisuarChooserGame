# Peed (game-over) screen cosmetics (design)

Date: 2026-12-10. Owner's words are marked "owner"; the rest is my call.

## Intent
The "Zsikałeś się" summary must sell the failure: today it reuses the hero rig with an unhappy face. Owner wants a dedicated look.

## Goals (owner)
- A separate hero model for the peed summary: **a wet stain on the trousers**.
- Under the hero, **the same yellow puddle** that is drawn under a "pee floor" urinal (`floor_pee.svg`).
- Keep the existing animation (shake / wetting); add a **stronger displeasure** in the facial expression.

## Non-goals / anti-goals
- No change for the "ended by player" summary (`summaryInfo.wet === false`): normal hero, no puddle.
- No gameplay change; no new sound (existing `peed_sting` / `music_peed` stay).
- Anti-goal: the new art must not look different in style from the cut-out rigs (art pass 2).

## Approaches
- **A. New rig textures `hero_peed_body.svg` + `hero_peed_head.svg` (chosen, my call).** The rig already composes head/body/arm; a peed variant swaps two textures, reuses the arm and all rig motion.
- B. Draw the stain as a Graphics overlay on the existing body: cheaper, but it would not follow the body's tween/squash and looks pasted on. Rejected.

## Design
- Assets: `hero_peed_body.svg` (hero body, dark wet stain at the crotch spreading down both legs, same palette/outline as `hero_body.svg`), `hero_peed_head.svg` (hero head; brows sharply down/inward, eyes squeezed, mouth an open grimace, small sweat drop). Registered in `assets.ts` and the rig texture table (`rigData.ts`).
- `CharacterRig` gets a skin/variant option (e.g. `'hero' | 'heroPeed'`) selecting textures; `SummaryOverlay` uses `heroPeed` when `summaryInfo(...).wet`.
- Puddle: an image of `floor_pee` scaled to the summary hero's foot width, placed under his feet at depth below the hero, inside `SUMMARY_HERO_RECT`. It fades/scales in during the existing wetting window (`SUMMARY_LOCK_MS`), via `motionTween`; static when animations are disabled.
- Tests: `summaryInfo` (or a new pure helper) returns which skin + whether a puddle is shown; assets test lists the new files.

## Left to the builder
Exact SVG drawing, puddle scale/offset, tween easing.

## Execution
Small: inline execution (no SDD).
