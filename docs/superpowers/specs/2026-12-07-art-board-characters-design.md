# Art pass 1: cut-out characters, urinal effects (design)

Part 1 of 3 of the art pass (2: "Dobrze" happy figure + animated menu toilet; 3: silent sound files + `.md` catalogue; then the tutorial). Parts 2-3 are separate specs and reuse the characters made here.

## Intent and why
The game's art is placeholder (flat blobs, no arms). The owner wants a more final look: cartoon, between **South Park and Family Guy**: simple enough not to tire the eyes, expressive enough that it is obvious what is what, with a trace of realism. Characters get **arms** and look more natural. The visuals must also *teach the rules*: wet floors drip, pee smells and the smell drifts to neighbouring urinals (visibly "not worth it"), the smelly person has flies.

## Goals
- Every character (hero, plain, smelly, child, parent, shy, splasher, plus cleaner and late arrival) is a **cut-out rig**: body, head, two arms as separate SVGs inside one Phaser container.
- Light idle animation for every occupant (breathing, head sway); richer ones for characters with a trait (shy covers face with hands, smelly waves a hand before the nose, splasher fidgets, parent and child look at each other).
- Hero reactions (happy, slip, sick, stare, brawl) move the hero's real limbs instead of tweening one image; same event API as today (`ReactionFx.playHero/playOccupied`).
- Urinal on a wet floor drips (drop falls, small ripple). Pee-floor emits rising stink particles that also drift sideways to neighbouring urinals. The smelly person has flies orbiting the head plus a few stink particles.
- New art for urinal, floors, wall/floor background in the same style (still SVG), same keys where a sprite already exists.
- A "graphics" subagent writes the SVGs; the generator script is replaced by hand-maintained SVG source files (see Approaches).

## Non-goals / anti-goals
- No sprite sheets, no frame-by-frame art, no Spine/skeletal runtime.
- No new gameplay, no core (`packages/core`) changes.
- Failure = FPS below the budget (below), unreadable characters at 18 urinals, or animation that cannot be turned off.
- Sound files are part 3, not here. "Dobrze" figure and menu toilet are part 2.

## Constraints
- Phaser 3.80, SVG assets rasterised at load via `IMAGE_SIZES`; keys stay documented in `assets/ASSETS.md` (a test enforces this) and listed in `ASSET_MANIFEST`.
- **Performance budget:** perf overlay must keep >= 60 FPS on the Galaxy A57 at 18 urinals on Hard (today ~118-120); target stays 100+. Measure with `?perf` / `npm run apk:perf -w @pisuar/game`.
- All motion goes through `scene/motion.ts` (`motionTween`); with "Disable animations" characters hold a static pose, particles are not spawned. Pooling for anything created repeatedly (see `markerPool.ts` `SlotPool`), no Text creation mid-game.
- Characters must read at ~35 px slot width (18 urinals): bold silhouettes, few small details.
- New user-visible text in both languages (none expected here).
- Core stays Phaser-free and deterministic; animation randomness must not touch the game RNG.

## Approaches considered
1. **Single sprite per character with tweens** (today). Cheapest but no independent arms; rejected: does not meet the request.
2. **Cut-out rig per character (chosen).** South-Park-style paper cut-out: parts are separate SVGs animated by tweens. Cost about 4 display objects per occupant; fine for 18 slots, to be verified with the overlay.
3. **Sprite sheets.** Most "animated" look but dozens of frames per character, hard for an SVG-writing subagent, large files, inconsistent; rejected.

## Design (what the owner decided plus my calls, marked *call*)
- **Occupants leave the baked board.** Today persons are baked into `boardTex`. The board keeps baking urinals, floors, backgrounds only; occupants become live rigs in a new layer above it. They occlude the urinal anyway, so layering is unchanged. *call*
- **Rig module** `scene/CharacterRig.ts`: `createRig(scene, kind, rect)` returns a container with named parts; a pose API (`idle`, and the hero reaction poses) driven via `motionTween`. Rigs are pooled per kind (acquire/release) so slot changes do not allocate. *call*
- **Asset layout:** per character `<key>_body.svg`, `<key>_head.svg`, `<key>_arm.svg` (one arm mirrored for the other side); common pivot points defined once in a table (`rigData.ts`: part offsets and pivots per kind) so SVGs and code agree. *call*
- **Effects** `scene/BoardFx.ts`: pooled drip, stink and fly particles (small Arc/Image objects, depth above board, below markers). Stink spawns on pee floors, drifts up and +-sideways towards neighbouring slots; spawn rates are low and capped (global cap constant). Flies are 2-3 tiny sprites on an elliptical tween around the smelly head. *call*
- **Idle desync:** each rig starts with a random phase/offset from a cosmetic `Math.random` (not core RNG) so a row of people does not sway in unison. *call*
- **Hero:** same rig system, pose set: `happy` (arms up, hop), `slip` (arms flail, tilt), `sick` (hand to stomach, green tint, sway), `stare`, `brawl` (flailing arms with dust). Existing `reactionView.ts` decisions and tap-to-skip rules stay untouched.
- **Style sheet** (new section in `assets/ASSETS.md`): thick dark outline stays (consistent with South Park), but with proportions, hands, simple faces (dot eyes, brows, mouth as the expression carrier), cloth folds as 1-2 shapes. Colours per trait kept distinct from each other (`person` purple, `smelly` green, `child` pink, `parent` teal, `shy` blue-grey, `splasher` light blue, hero orange).
- **Graphics subagent** produces all SVGs from the style sheet; hand-edited SVGs replace `generate-assets.mjs` for visual assets (script keeps only WAV generation). *call*

## Testing / verification
- Unit tests: rig data completeness (every kind has body/head/arm keys and pivots), pooling (acquire/release, no leak), particle cap, animations-disabled spawns no particles and applies the static pose, assets test passes (files exist, valid SVG, documented).
- Visual check in the built-in browser pane at 6 and 18 urinals, `?perf` for FPS; the user checks FPS on the phone.

## Left to the builder
Exact SVG artwork, pivot values, particle counts and timings (subject to the budget), file naming within the layout above, how the live-rig layer integrates with `GameScene` rebuild/clear and the telegraph glow, and the order of tasks.

## Decisions after the builder check
Owner decided:
- **Degrade fallback allowed:** only if phone measurement shows < 60 FPS, at >= 12 urinals turn off flies and arm animation for background characters (plain, child, parent); hero and trait characters (smelly, shy, splasher) stay fully animated. Not built up front.
- **Art acceptance:** the graphics subagent delivers all art as a normal task; the owner reviews the look in the browser pane before the phone test. Art corrections afterwards are small separate changes (rig code and pivots do not change).

My calls (check these):
- Cleaner and late arrival get new art but stay one-shot flash sprites (no rig).
- The hero is a rig in its own layer above the board, not in a slot; poses may overrun the slot rect; a skipped reaction resets it to the idle pose.
- The telegraph glow stays on the marker layer; BoardFx reads floor state from the existing board view model (no core change).
