# Pomiar wydajności na telefonie — plan implementacji

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dodać nakładkę diagnostyczną (FPS, czas klatki, liczba obiektów, renderer, rozdzielczość) włączaną tylko w buildzie `perf`, żeby zmierzyć mulenie na telefonie na poziomie trudnym.

**Architecture:** Czysty moduł `perfStats.ts` (bez Phasera, testowany) liczy statystyki z okna ostatnich klatek i formatuje linie tekstu. Cienki `PerfOverlay` w `GameScene` zasila go `delta` z `update()` i odświeża jeden obiekt tekstowy co ~500 ms. Włączanie: tryb Vite `perf` (APK) lub `?perf` w URL (przeglądarka).

**Tech Stack:** TypeScript, Phaser 3.80, Vite 5 (`import.meta.env.MODE`), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-perf-measurement-design.md`

## Global Constraints
- Nakładka niewidoczna i nieaktywna w wydaniu (anty-cel specu): żadnego obiektu na scenie, gdy flaga wyłączona.
- Nakładka nie może zauważalnie spowalniać gry: jeden obiekt `Text`, `setText` co ~500 ms, nie co klatkę.
- Okno pomiaru: ostatnie ~2 s klatek.
- Logika Phaser-free w `apps/game/src` + testy w `apps/game/test` (jak `format.ts`/`pauseInfo.ts`).
- Decyzja budowniczego (zmiana względem specu): flaga to tryb builda `perf` (`vite build --mode perf`), bo URL w APK nie da się dopisać; `?perf` zostaje dla przeglądarki.

## Review Focus
- Zero klatek w oknie (start): `summarize` nie może dać NaN/Infinity ani wyjątku.
- Jedna gigantyczna klatka (stall, np. 3000 ms): wpływa na „najgorszą”, a FPS pozostaje skończony.
- Wyłączona flaga: `GameScene` nie tworzy żadnego obiektu nakładki.
- Ponowne wejście do `GameScene` (kolejny run): nakładka nie dubluje się i nie trzyma starych próbek.
- Zerowa `delta` (pierwsza klatka Phasera): ignorowana, nie psuje średniej.

---

### Task 1: Statystyki klatek (czysta logika)

**Files:**
- Create: `apps/game/src/perfStats.ts`
- Test: `apps/game/test/perfStats.test.ts`

**Interfaces:**
- Produces:
  - `const PERF_WINDOW_MS = 2000`
  - `class FrameStats { push(dtMs: number): void; reset(): void; summarize(): FrameSummary }`
  - `interface FrameSummary { frames: number; avgMs: number; worstMs: number; fps: number }`
  - `function perfLines(s: FrameSummary, info: PerfInfo): string[]`
  - `interface PerfInfo { renderer: 'WebGL' | 'Canvas'; objects: number; width: number; height: number; dpr: number }`
  - `function perfEnabled(mode: string, search: string): boolean` — true gdy `mode === 'perf'` lub `search` zawiera parametr `perf`.

- [ ] **Step 1: Write the failing tests** w `perfStats.test.ts`:
  - `summarize()` na pustym `FrameStats` → `{ frames: 0, avgMs: 0, worstMs: 0, fps: 0 }`.
  - push 16, 16, 16, 50 → `frames 4`, `avgMs 24.5`, `worstMs 50`, `fps` ≈ `1000/24.5` (toBeCloseTo).
  - push 3000 → `worstMs 3000`, `fps` skończone (`Number.isFinite`).
  - push `0` i ujemne wartości są ignorowane (`frames` bez zmian).
  - okno: po wepchnięciu klatek o łącznym czasie > `PERF_WINDOW_MS` najstarsze wypadają (np. 200 × 16 ms → `frames` ≤ 126 i suma ≤ ~2000 ms).
  - `reset()` czyści próbki.
  - `perfLines(...)` zwraca linie zawierające kolejno: FPS i avg/worst z jednym miejscem po przecinku, `renderer`, liczbę obiektów, `WxH` i `dpr` (asercje na `toContain` konkretnych fragmentów, np. `'FPS 40.8'`, `'WebGL'`, `'1920x1080'`).
  - `perfEnabled('perf', '')` → true; `perfEnabled('production', '?perf')` → true; `perfEnabled('production', '?perfect=1')` → false; `perfEnabled('production', '')` → false.

- [ ] **Step 2: Run** `npm test -w @pisuar/game -- perfStats` — Expected: FAIL (moduł nie istnieje).

- [ ] **Step 3: Implement** `apps/game/src/perfStats.ts` według sygnatur z Interfaces. `FrameStats` trzyma kolejkę próbek (ring lub tablica z przycinaniem od przodu) i sumę; `perfEnabled` parsuje `search` przez `new URLSearchParams(search).has('perf')`.

- [ ] **Step 4: Run** `npm test -w @pisuar/game -- perfStats` — Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add apps/game/src/perfStats.ts apps/game/test/perfStats.test.ts
git commit -m "feat(perf): frame stats and enable flag (pure logic)"
```

### Task 2: Nakładka w scenie, skrypty builda i instrukcja

**Files:**
- Create: `apps/game/src/scene/PerfOverlay.ts`
- Modify: `apps/game/src/scene/GameScene.ts` (`create()`, `update()`, `init()`)
- Modify: `apps/game/package.json` (skrypty)
- Create: `docs/progress/perf-measurement.md`

**Interfaces:**
- Consumes: `FrameStats`, `perfLines`, `perfEnabled`, `PerfInfo` z Task 1.
- Produces: `class PerfOverlay { constructor(scene: Phaser.Scene); frame(deltaMs: number): void; destroy(): void }`.

- [ ] **Step 1: Implement `PerfOverlay`** w `PerfOverlay.ts`: jeden `Text` (mały monospace, lewy-dolny róg nad `SKIP_RECT`-wolnym miejscem, `setDepth(1000)`, `setScrollFactor` niepotrzebne), `frame(delta)` woła `stats.push(delta)`; co ≥500 ms (liczone sumą delt, nie zegarem) woła `setText(perfLines(stats.summarize(), info).join('\n'))`. `info`: `scene.game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas'`, `scene.children.length` (liczba obiektów), `scene.scale.canvas.width/height`... użyj rozmiaru płótna z `scene.scale.displaySize` zapisanego jako `WxH`, `window.devicePixelRatio`. `destroy()` niszczy tekst.

- [ ] **Step 2: Wire into `GameScene`**: pole `private perf: PerfOverlay | null = null`; w `init()` ustaw `null`; w `create()` utwórz tylko gdy `perfEnabled(import.meta.env.MODE, window.location.search)`; w `update()` wywołaj `this.perf?.frame(delta)` jako pierwszą rzecz; podepnij `destroy()` pod `Phaser.Scenes.Events.SHUTDOWN` (obok istniejących `offHidden/offBack`), żeby kolejny run nie dublował nakładki.

- [ ] **Step 3: Add scripts** w `apps/game/package.json`:
  - `"build:android:perf": "vite build --mode perf && cap sync android"`
  - `"apk:perf": "npm run build:android:perf && cd android && gradlew.bat assembleDebug"`

- [ ] **Step 4: Write `docs/progress/perf-measurement.md`**: jak zbudować (`npm run apk:perf -w @pisuar/game`, wymagania jak w `android-build.md`), co odczytać z nakładki na trudnym od ~15 pisuarów (FPS, avg/worst, obiekty, renderer, dpr, rozdzielczość), jak alternatywnie podpiąć telefon do `chrome://inspect` i nagrać profil (Performance → Record), oraz że przekazujesz wyniki jako: model telefonu + liczby z nakładki na poz. z ~15 i ~18 pisuarami.

- [ ] **Step 5: Verify**
  - `npm run typecheck -w @pisuar/game` — Expected: bez błędów.
  - `npm test -w @pisuar/game` — Expected: wszystkie testy zielone (nowe + dotychczasowe).
  - `npm run build -w @pisuar/game` — Expected: build OK; w `dist/` brak nakładki aktywnej bez flagi (grep nie jest wymagany; sprawdź, że `perfEnabled('production', '')` jest false).
  - `npm run dev -w @pisuar/game`, otwórz `http://localhost:5173/?perf`, zagraj poziom: nakładka widoczna i odświeża się; bez `?perf` jej brak; wyjście do menu i ponowny start nie dubluje tekstu.

- [ ] **Step 6: Commit**
```bash
git add apps/game/src/scene/PerfOverlay.ts apps/game/src/scene/GameScene.ts apps/game/package.json docs/progress/perf-measurement.md
git commit -m "feat(perf): on-screen frame-time overlay behind perf build mode"
```

## Self-review
- Spec: nakładka z metrykami (Task 1–2), flaga tylko debug (Task 2 skrypty + `perfEnabled`), lekka implementacja (Global Constraints, Step 1), instrukcja `chrome://inspect` (Step 4). Wyniki i poprawki poza zakresem (osobny cykl).
- Typy spójne: `PerfInfo`/`FrameSummary`/`FrameStats` zdefiniowane w Task 1, użyte w Task 2.
