# iOS port (design)

Date: 2026-12-10. Owner has no Mac and no iPhone.

## Intent
Ship the same game on iOS (App Store). The game is Phaser + Capacitor; the web code is shared, so the work is the native shell, build pipeline and store setup.

## Hard constraint
Building, signing and running the iOS simulator need **Xcode, which runs only on macOS**. There is no iOS emulator for Windows. Apple Developer Program: 99 USD / year, needed for TestFlight and the App Store.

## Approaches (owner chooses in the plan's first task)
- **A. CI build on macOS (Codemagic free tier or GitHub Actions macOS runners) + TestFlight (recommended).** No Mac rental; each push builds a signed `.ipa` and uploads it to TestFlight; test on any iPhone (borrowed, a friend's) via the TestFlight app. Needs the Apple Developer account and signing via App Store Connect API key.
- B. **Cloud Mac rental** (MacinCloud, AWS EC2 Mac): full Xcode + simulator over remote desktop, pay per hour/month. Good for debugging native issues; slow and costly for routine use.
- C. **WebKit check only:** run the web build in Safari on a borrowed iPhone. Free, catches most rendering/audio issues, but does not test the native shell. Useful before A/B.

## Goals
- `apps/game/ios` Capacitor project committed; app id equal to Android's (`com.pisuar.chooser`, confirm before first upload).
- Audio unlock on first tap (iOS WebKit), safe areas (notch), back-gesture/lifecycle parity with `lifecycle.ts` / `backAction.ts`, native storage working (`nativeStorage.ts`).
- App icon and splash from `apps/game/icon`.
- Docs: `docs/progress/ios-build.md` like `android-build.md`.

## Non-goals
No iOS-only features, no in-app purchases yet (later micro-transactions will need StoreKit; noted).

## Execution
Native/inline (mostly manual setup and accounts); SDD not worth it.

## Owner decision (2026-12-10)
No Apple Developer account for now. **Scope of this plan: approach C plus preparation only.**
- Add the Capacitor iOS platform (`apps/game/ios`, generated on Windows with `npx cap add ios`; CocoaPods/Xcode steps are documented, not run).
- Fix iOS WebKit concerns in shared code: audio unlock on first tap, safe-area insets, `visibilitychange` lifecycle, storage fallback.
- Make the web build reachable from a borrowed iPhone's Safari (LAN dev server, or a static deploy the owner picks) and write a manual test checklist.
- `docs/progress/ios-build.md`: what is ready, and the later steps for A (Codemagic/GitHub Actions + TestFlight) and B (cloud Mac), with costs. Publishing is deferred until the owner has the account.
