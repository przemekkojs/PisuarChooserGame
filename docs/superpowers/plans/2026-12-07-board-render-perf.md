# Wydajność renderu planszy — plan implementacji

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stabilne ok. 60 FPS na Galaxy A57 na poziomie Trudnym, także podczas zapowiedzi zdarzeń dynamicznych.

**Architecture:** Statyczna plansza jest raz po każdej przebudowie wypiekana do jednej `RenderTexture`; markery zapowiedzi biorą gotowe obiekty `Text` z puli zamiast tworzyć nowe.

**Tech Stack:** TypeScript, Phaser 3.80 (WebGL), Vitest, licznik `perf` z poprzedniego planu.

**Spec:** `docs/superpowers/specs/2026-12-07-board-render-perf-design.md`

## Global Constraints
- Wygląd planszy bez zmian; zdarzenia dynamiczne dalej przebudowują planszę.
- Plansza ukryta za zamkniętymi drzwiami (`DOOR_CLOSED`) i na pauzie (anty-cheat z `mechanics-v2`).
- Brak zmian w `packages/core`. Poza zakresem: rozdzielczość renderu, atlas, pula innych obiektów.
- Brak `new Text`/`add.text` w ścieżce zapowiedzi (`addMarker`) w trakcie gry.

## Review Focus
- Pauza i wznowienie: wypieczona plansza znika na pauzie i wraca po wznowieniu; za drzwiami niewidoczna.
- `Applied` (sprzątacz/spóźniony/wychodzący): po przebudowie w teksturze nie zostaje „duch” starej planszy.
- Zmiana liczby pisuarów między poziomami (3↔18): `RenderTexture` czyszczona i rysowana w pełnym rozmiarze, bez resztek.
- Dwa markery naraz tego samego rodzaju (od poz. 30): oba mają własny `Text`, usunięcie jednego nie rusza drugiego.
- Ponowne wejście do `GameScene` (nowy run): brak wycieku/dublowania `RenderTexture` i markerów, pola zresetowane w `init()`.
- Plansza zapasowa/placeholdery bez tekstur (`hasTexture` false): wypiekanie działa też z `drawSlot`.

---

### Task 1: Wypiekanie planszy do RenderTexture

**Files:**
- Modify: `apps/game/src/scene/GameScene.ts` (`create()`, `init()`, `buildBoard`, `setBoardVisible`)

**Interfaces:**
- Produces: pole `private boardTex: Phaser.GameObjects.RenderTexture | null` w `GameScene`; `buildBoard(board: Board): void` bez zmiany sygnatury.

- [ ] **Step 1: Baseline.** `npm run dev -w @pisuar/game`, otwórz `http://localhost:5173/?perf`, zagraj Trudny do planszy z wieloma pisuarami; zapisz z nakładki `obj` (liczba obiektów sceny).

- [ ] **Step 2: Implement.** W `create()` po utworzeniu kontenera `board` utwórz `boardTex = this.add.renderTexture(0, 0, width, height).setOrigin(0, 0)` na głębokości planszy (nad tłem, pod `markerLayer`/`highlights`) i ukryj kontener `board`. W `buildBoard`: zbuduj dzieci w `board` jak dotąd, `boardTex.clear()`, `boardTex.draw(this.board)` (jeśli draw ukrytego kontenera nic nie rysuje — chwilowo `board.setVisible(true)` na czas `draw`, potem `false`), następnie zniszcz dzieci: `this.board.removeAll(true)`. `setBoardVisible(v)` przełącza `boardTex.setVisible(v)` i `markerLayer.setVisible(v)`. W `init()` ustaw `boardTex = null`; kontener i tekstura giną z sceną (nie trzeba ręcznego destroy poza resetem pola).

- [ ] **Step 3: Verify.** `npm run typecheck -w @pisuar/game` i `npm test -w @pisuar/game` — Expected: czysto, 150+ testów zielonych. W przeglądarce z `?perf`: plansza wygląda identycznie jak przed zmianą; `obj` wyraźnie mniejsze niż w Step 1; pauza chowa planszę, wznowienie ją pokazuje; za drzwiami plansza niewidoczna; dla poziomu ze zdarzeniem dynamicznym (`Applied`) plansza zmienia się bez „ducha”.

- [ ] **Step 4: Commit**
```bash
git add apps/game/src/scene/GameScene.ts
git commit -m "perf(game): bake the static board into one RenderTexture"
```

### Task 2: Pula markerów zapowiedzi

**Files:**
- Modify: `apps/game/src/scene/GameScene.ts` (`create()`, `init()`, `addMarker`, `removeMarker`, `clearMarkers`)
- Create: `apps/game/src/scene/markerPool.ts`
- Test: `apps/game/test/markerPool.test.ts`

**Interfaces:**
- Produces (`markerPool.ts`, Phaser-free): `class SlotPool<T> { constructor(items: T[]); acquire(): T | undefined; release(item: T): void }` — wydaje wolny element, `undefined` gdy brak, `release` oddaje; podwójny `release` tego samego elementu nie duplikuje go.
- Consumes: `shadowFor(kind: DynamicKind): { glyph: string; tint: number }` z `eventView.ts`.

- [ ] **Step 1: Write failing tests** `markerPool.test.ts`: (a) `acquire` zwraca kolejne elementy, potem `undefined` gdy wyczerpane; (b) po `release(x)` `acquire` znów go wydaje; (c) podwójny `release(x)` nie pozwala wydać `x` dwa razy z rzędu; (d) pusta pula → `acquire()` `undefined`.

- [ ] **Step 2: Run** `npm test -w @pisuar/game -- markerPool` — Expected: FAIL (moduł nie istnieje).

- [ ] **Step 3: Implement `SlotPool<T>`** w `markerPool.ts`.

- [ ] **Step 4: Run** `npm test -w @pisuar/game -- markerPool` — Expected: PASS.

- [ ] **Step 5: Wire into GameScene.** W `create()` zbuduj per rodzaj (`mop`, `arrive`, `leave`) pulę 2 `Text` (ukryte, dodane do `markerLayer`, tekst i kolor z `shadowFor`, stała wielkość czcionki np. 100 px). `addMarker`: weź `Text` z puli swojego rodzaju (brak → pomiń glyph, cień nadal działa), ustaw pozycję i `setScale(Math.max(40, r.w * 1.1) / 100)`, pokaż; zapisz go z markerem, by `removeMarker`/`clearMarkers` go ukrywały i zwracały do puli (`release`) zamiast `destroy()`. Cień (`stretchImage`) i tween alfa zostają jak dziś. W `init()` zresetuj pule.

- [ ] **Step 6: Verify.** `npm run typecheck -w @pisuar/game`, `npm test -w @pisuar/game` — Expected: zielone. W przeglądarce (`?perf`) zapowiedź (cień z glifem) pojawia się i znika; po `Cancelled`/wyborze pisuaru glif znika, kolejna zapowiedź działa; w konsoli brak błędów (`read_console_messages`).

- [ ] **Step 7: Commit**
```bash
git add apps/game/src/scene/markerPool.ts apps/game/test/markerPool.test.ts apps/game/src/scene/GameScene.ts
git commit -m "perf(game): reuse pooled marker glyphs instead of creating Text per telegraph"
```

### Task 3: Pomiar na telefonie
- [ ] **Step 1:** `npm run apk:perf -w @pisuar/game`, zainstaluj APK; gracz mierzy FPS na Trudnym przy 14–18 pisuarach i podczas zapowiedzi i przekazuje wyniki. Expected: stabilne ok. 60 FPS lub lepiej. Jeśli nie, osobny cykl (poza tym planem).

## Self-review
- Spec: wypiekanie (Task 1), pula markerów (Task 2), pomiar (Task 3). Review Focus pokryty weryfikacjami w Task 1 Step 3 / Task 2 Step 6 oraz testem puli (duplikaty `release`, wyczerpanie).
- Typy: `SlotPool<T>` zdefiniowane w Task 2 i użyte tylko tam; `boardTex` tylko w Task 1.
