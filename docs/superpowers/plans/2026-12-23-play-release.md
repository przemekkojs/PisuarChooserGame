# Play Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pisuar Chooser builds as a signed AAB that meets Play requirements, has no child character, and ships with store materials.

**Architecture:** Change the application id first, so the Capacitor 6 build can serve as the upgrade baseline. Then migrate Capacitor, add release signing, replace the child/parent pair, and write the store files.

**Tech Stack:** Capacitor 9, Gradle/AGP, Phaser 3, TypeScript, Vitest, Vite.

**Spec:** `docs/superpowers/specs/2026-12-23-play-release-design.md`

## Global Constraints

- Capacitor 9: Node 24+, Android Studio 2026.1.4+, minSdk 26, compileSdk/targetSdk 37. Guides: `https://capacitorjs.com/docs/updating/7-0`, `/8-0`, `/9-0` — read each before its step.
- Application id: `io.github.przemekkojs.pisuarchooser`. Name: `Pisuar Chooser`. `versionName "1.0"`, `versionCode 1`.
- No key, password or `keystore.properties` in git.
- Pair mechanics unchanged: layout, weights (A=2, B=1), penalties, spawn odds, RNG call order.
- No purchases, ads, analytics, server; no balance changes; iOS untouched.
- Gradle needs `JAVA_HOME=C:\Program Files\Android\Android Studio\jbr` (system Java is 8).
- Gates for every task: `npm test` and `npm run typecheck` from the repo root pass.
- Phone checks need a device on `adb devices`. If there is none, report the check as not done.
- Commits end with the attribution line of the executing session.

## Review Focus

- Update over an older build: coins, inventory, records, settings and tutorial flag survive (Task 2, step 4).
- R8 release build: saving, back button and pause on minimise still work, not only in debug (Task 3, step 5).
- `npm run aab` without a key file: fails with a clear message instead of producing an unsigned bundle (Task 3, step 3).
- Buddy pair generated in either order: heads always tilt toward each other (Task 4, `buddyFacing` test).
- Android 15+ edge-to-edge and cutouts: top bar and side urinals stay fully visible and tappable in landscape (Task 2, step 4).

---

### Task 1: Application id and Capacitor 6 baseline

**Files:** Modify `apps/game/capacitor.config.ts`, `apps/game/android/app/build.gradle` (`namespace`, `applicationId`), `apps/game/android/app/src/main/res/values/strings.xml` (`package_name`, `custom_url_scheme`). Move `MainActivity.java` to `apps/game/android/app/src/main/java/io/github/przemekkojs/pisuarchooser/`.

**Produces:** `.superpowers/baseline-cap6.apk` (git-ignored), used by Task 2.

- [ ] **Step 1:** Set the new id in all files above, update the `package` line, and remove the placeholder comment in `capacitor.config.ts`.
- [ ] **Step 2:** Run `npm run apk -w @pisuar/game`. Expected: `BUILD SUCCESSFUL`.
- [ ] **Step 3:** `git grep -n "com\.pisuar" -- apps` prints nothing.
- [ ] **Step 4:** Copy `apps/game/android/app/build/outputs/apk/debug/app-debug.apk` to `.superpowers/baseline-cap6.apk`. If a phone is connected, install it, finish one run and note coins, record and settings.
- [ ] **Step 5:** Commit `feat(android): final application id`.

### Task 2: Capacitor 6 → 9

**Files:** Modify `apps/game/package.json`, `package-lock.json`, `apps/game/android/**` (gradle files, wrapper, manifest, styles as the guides require).

**Consumes:** the baseline APK from Task 1.

- [ ] **Step 1:** For each major 7, 8, 9 in turn, in `apps/game`: install `@capacitor/cli@N`, run `npx cap migrate`, set `@capacitor/core`, `android`, `app`, `preferences` to `^N`, run `npx cap sync android`, apply the guide's remaining manual changes.
- [ ] **Step 2:** After each major run `npm run apk -w @pisuar/game` and the gates, then commit `chore(android): capacitor N`. Expected: `BUILD SUCCESSFUL`, tests pass.
- [ ] **Step 3:** Confirm `variables.gradle` has `minSdkVersion = 26`, `compileSdkVersion = 37`, `targetSdkVersion = 37`.
- [ ] **Step 4:** On the phone, `adb install -r` the new debug APK over the baseline. Check: progress and settings unchanged; splash, landscape fullscreen, nothing hidden under cutouts or system bars; back button; pause after minimising; sound. Fix failures before continuing and commit fixes.

### Task 3: Signed release bundle

**Files:** Modify `apps/game/android/app/build.gradle`, `apps/game/package.json`, `.gitignore`. Create `apps/game/android/keystore.properties.example`.

**Produces:** `npm run aab -w @pisuar/game` → `apps/game/android/app/build/outputs/bundle/release/app-release.aab`.

- [ ] **Step 1:** Add `keystore.properties` to the root `.gitignore`. The example file holds the keys `storeFile`, `storePassword`, `keyAlias`, `keyPassword` with empty values.
- [ ] **Step 2:** In `build.gradle`, read `rootProject.file('keystore.properties')` and define `signingConfigs.release` only when it exists. Set `minifyEnabled true` with `proguard-android-optimize.txt`. Add script `"aab": "npm run build:android && cd android && gradlew.bat bundleRelease"`.
- [ ] **Step 3:** Make any release packaging task throw `Brak apps/game/android/keystore.properties (wzór: keystore.properties.example)` when the file is absent (check in `gradle.taskGraph.whenReady`, so debug builds are unaffected). Run `npm run aab` without the file: expected failure with that message; `npm run apk`: succeeds.
- [ ] **Step 4:** Generate a **throwaway** test keystore with `keytool` outside the repo, point a temporary `keystore.properties` at it, run `npm run aab`. Expected: the AAB exists and `jarsigner -verify` reports `jar verified`.
- [ ] **Step 5:** Run `gradlew.bat assembleRelease`, install on the phone (uninstall the debug build first; signatures differ) and repeat the checks of Task 2 step 4, including save and reload. Fix R8 problems in `proguard-rules.pro`.
- [ ] **Step 6:** Delete the temporary properties file and keystore. `git status` shows no secret. Commit `build(android): signed release bundle`.

### Task 4: Two chatting adults instead of child and parent

**Files:**
- Core: `packages/core/src/{types,config,generator,reason,events,difficulty}.ts`, `packages/core/test/{helpers,game.test,generator.test,reason.test}.ts`
- Game: `apps/game/src/scene/{rigData,RigLayer,CharacterRig,reactionView,placeholders,tutorialSlides}.ts`, `apps/game/src/strings.ts`, matching tests in `apps/game/test/`
- Assets: rename `apps/game/public/assets/{child,parent}_{arm,body,head}.svg` to `{buddyA,buddyB}_…`; `assets/ASSETS.md`

**Interfaces (produces):**
- Occupant and rig kinds `'buddyA'` (was `child`) and `'buddyB'` (was `parent`); test tokens stay `C` and `P`.
- `buddyFacing(board: Board, index: number): -1 | 0 | 1` in `rigData.ts`: `1` if the other buddy is 1 or 2 slots to the right, `-1` if to the left, else `0`.
- `idleExtra(kind: RigKind, facing: -1 | 0 | 1 = 0): IdleExtra[]`; for buddies one head tilt of amplitude `14 * facing` (empty when `0`).
- `CharacterRig.startIdle(phaseMs: number, facing: -1 | 0 | 1 = 0): void`; `RigLayer.sync` passes `buddyFacing`.

- [ ] **Step 1:** Rename the kinds across code and tests (mechanical; no behaviour change), including `git mv` of the six SVGs and their `clipPath` ids.
- [ ] **Step 2:** Write failing tests in `rigData.test.ts`:

```ts
it('buddies lean toward each other in either order', () => {
  const b = (...k: string[]) => k.map((x) => ({ floor: 'clean', occupant: x ? { kind: x } : null })) as unknown as Board;
  for (const [l, r] of [['buddyA', 'buddyB'], ['buddyB', 'buddyA']] as const) {
    const board = b(l, 'gap', r);
    expect(buddyFacing(board, 0)).toBe(1);
    expect(buddyFacing(board, 2)).toBe(-1);
  }
  expect(buddyFacing(b('buddyB', 'buddyA'), 0)).toBe(1); // tutorial: adjacent
  expect(buddyFacing(b('plain', '', ''), 0)).toBe(0);
  expect(idleExtra('buddyA', 1)[0]!.amplitude).toBe(14);
  expect(idleExtra('buddyA', -1)[0]!.amplitude).toBe(-14);
});
it('buddies are adult sized', () => {
  expect(RIGS.buddyA).toEqual(RIGS.plain);
  expect(RIGS.buddyB).toEqual(RIGS.plain);
});
```

  Update the existing `idleExtra` test to pass `facing = 1` for buddies. Run `npm test`: the new tests fail.
- [ ] **Step 3:** Implement the interfaces; `buddyA` uses `adult()` and the default `idleSpec`; placeholder height is the same as other adults.
- [ ] **Step 4:** Strings (both buddies share the reason text). PL: `tutorial.reason.buddyA/B` = `Nie przeszkadzaj w rozmowie.`, `tutorial.buddies.title` = `Kumple`, `tutorial.buddies.text` = `Nie wchodź między gadających kumpli.` EN: `Don't interrupt their chat.`, `Buddies`, `Don't squeeze in between chatting buddies.` Slide id `family` → `buddies`.
- [ ] **Step 5:** Redraw `buddyA_{body,head,arm}` at adult size (120×300, 110×110, 40×150) following the style sheet in `assets/ASSETS.md`: pink `#e84393` T-shirt, adult face with short beard, open talking mouth; no cap, star or blush. In `buddyB_*` keep the look, open the mouth as if talking. Update both `ASSETS.md` tables.
- [ ] **Step 6:** Gates pass. `git grep -niwE "child|parent" -- apps/game/src apps/game/public packages/core assets` shows only unrelated uses (`parent:` in `main.ts`), and `git grep -ni "dzieck\|rodzic" -- apps packages assets` prints nothing.
- [ ] **Step 7:** `npm run dev -w @pisuar/game`: view the tutorial buddies slide and a level with the pair; heads lean together, figures look adult. Screenshot for the owner.
- [ ] **Step 8:** Commit `feat(game): replace child and parent with two buddies`.

### Task 5: Store materials and owner guide

**Files:** Create `docs/store/{listing-pl,listing-en,console-forms,owner-guide}.md`, `docs/store/graphics/`, `docs/privacy/index.html`, `apps/game/scripts/generate-feature-graphic.mjs`.

- [ ] **Step 1:** Verify the data claim: `git grep -nE "fetch\(|XMLHttpRequest|WebSocket|https?://" -- apps/game/src apps/game/index.html` shows no network use; list the permissions of the merged release manifest. If anything sends data, stop and report.
- [ ] **Step 2:** `docs/privacy/index.html`, PL and EN: no data collected or sent; progress stored on the device; Android's own backup may copy it to the user's Google account; contact `{{CONTACT_EMAIL}}` (the owner fills it in; do not insert any address).
- [ ] **Step 3:** Listings: title `Pisuar Chooser` (≤30 characters), short description (≤80), full description (≤4000). `console-forms.md`: data safety = nothing collected or shared; content questionnaire answered honestly (toilet humour, no violence or sex); audience 13+; no ads; no purchases; policy URL `https://przemekkojs.github.io/PisuarChooserGame/privacy/`.
- [ ] **Step 4:** Feature graphic exactly 1024×500, rendered with headless Edge the way `generate-icon.mjs` does it, from game assets. Four landscape 1920×1080 screenshots (menu, board with buddies, shop, buddies tutorial slide) from the phone (`adb exec-out screencap -p`) or the browser build. Check sizes by reading the PNG headers.
- [ ] **Step 5:** `owner-guide.md` in Polish, in order: create the account (25 USD, identity and device verification); fill the contact e-mail; enable GitHub Pages (branch `main`, folder `/docs`); create the upload key (`keytool -genkeypair -v -keystore <path outside repo> -alias upload -keyalg RSA -keysize 2048 -validity 10000`), back it up, fill `keystore.properties`; `npm run aab`; create the app, enable Play App Signing, upload to closed testing; invite more than 12 testers, 14 days; apply for production; raise `versionCode` on every upload.
- [ ] **Step 6:** Update `install.bat`/`install-debug.bat` only if their output paths changed. Commit `docs(store): listing, privacy policy and release guide`.
