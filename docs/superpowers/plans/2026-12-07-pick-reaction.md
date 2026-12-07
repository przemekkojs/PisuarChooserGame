# Reakcja bohatera po wyborze i pominięcie czekania — plan implementacji

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bohater pojawia się przy wybranym pisuarze i reaguje według przyczyny wyniku; tap pomija czekanie na kolejny poziom według zasad opcji 2.

**Architecture:** Rdzeń (`packages/core`) liczy przyczynę (`pickReason`) i dokłada `index`/`reason`/`occupant` do zdarzeń wyboru. Czyste moduły w `apps/game` (`resultSkip.ts`, `reactionView.ts`) decydują o pominięciu i mapują przyczynę na reakcję; `GameScene` renderuje placeholderowe reakcje i obsługuje tap.

**Tech Stack:** TypeScript, Phaser 3.80, Vitest (rdzeń: `packages/core/test`, gra: `apps/game/test`).

**Spec:** `docs/superpowers/specs/2026-12-07-pick-reaction-design.md`

## Global Constraints
- Reguły gry, koszty, punkty i kary bez zmian (rdzeń zmienia tylko dodatkowe pola zdarzeń).
- `MIN_REACTION_MS = 500` (zakres 400–700 ms), `SKIP_GUARD_MS = 150`; podświetlenie najlepszych pisuarów `RESULT_SHOW_MS` (1000 ms) bez zmian.
- Znaki w reakcjach tylko ASCII/kształty (bez `⊘` itp.); bez `new Text` w trakcie gry (glify z puli `SlotPool`), bez długożyjących `Graphics`.
- Przejście do następnego poziomu tylko jedną ścieżką (timer albo tap, nie oba).
- Cała logika decyzji i mapowania w czystych, testowanych modułach.

## Review Focus
- Podwójny tap tuż po wyborze (<150 ms) nie pomija wyniku.
- Zły wybór: tap w oknie `MIN_REACTION_MS` jest ignorowany, po oknie pomija; dobry wybór pomija po 150 ms.
- Timer i tap nie dispatchują `nextLevel` dwa razy (drugi dispatch byłby no-opem rdzenia, ale animacje/timery nie mogą zostać osierocone).
- `pickReason`: czysta podłoga bez sąsiadów → `null`; remisy rozstrzygane deterministycznie; indeks poza zakresem/zajęty slot → `null`.
- Tap w zajęty pisuar w trakcie zapowiedzi zdarzenia dynamicznego (`Applied` w trakcie animacji bójki): reakcja nie zostawia osieroconych obiektów, plansza dalej poprawna.
- Reakcja nie przeżywa przejścia poziomu (`syncFromState`), pauzy ani wyjścia do menu.
- FPS na telefonie podczas reakcji (licznik `perf`).

---

### Task 1: `pickReason` w rdzeniu

**Files:**
- Create: `packages/core/src/reason.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/test/reason.test.ts`

**Interfaces:**
- Produces: `type PickReason = 'floorPee' | 'floorWet' | 'smelly' | 'child' | 'parent' | 'shy' | 'splasher' | 'plain'` oraz `function pickReason(board: Board, index: number, w?: CostWeights): PickReason | null`.

- [ ] **Step 1: Write failing tests** w `reason.test.ts` (plansze budowane jak w `test/helpers.ts`; przeczytaj go najpierw):
  - `[smelly][wolny clean]`, index 1 → `'smelly'`.
  - `[wolny pee]` z `[plain]` po prawej (cost 3 + 1) → `'floorPee'`.
  - `[child][wolny][wolny]`, index 1 → `'child'`.
  - `[wolny wet][wolny clean]` bez lokatorów, index 0 → `'floorWet'`.
  - `[wolny clean][wolny clean]` bez lokatorów → `null`.
  - remis wkładów (np. `[plain][wolny clean][plain]`, index 1) → `'plain'` (deterministycznie, ten sam wynik przy 10 wywołaniach).
  - index zajęty (`[plain][wolny]`, index 0) i poza zakresem (`-1`, `99`) → `null`.
  - podłoga pod sąsiadem: `[plain+pee][wolny clean]`, index 1 → `'floorPee'` (zapach podłogi 3·0,5⁰ = 3 > waga plain 1).

- [ ] **Step 2: Run** `npm test -w @pisuar/core -- reason` — Expected: FAIL (brak modułu).

- [ ] **Step 3: Implement** `pickReason` w `reason.ts`: dla wolnego pisuaru sumuj wkłady z `urinalCost` w kubełki — własna podłoga i zapach podłóg sąsiadów do `floorPee`/`floorWet` (wg rodzaju podłogi; `clean` pomijaj), wkład lokatora do jego `kind`; zwróć kubełek z największą sumą > 0, remisy wg kolejności listy typu `PickReason`; `null` przy braku wkładu, zajętym slocie lub złym indeksie. Wkłady liczone tymi samymi wzorami co `urinalCost` (waga·decayBase^(odległość−1), podłoga·`floorScentDecay`^(odległość−1)). Eksport z `index.ts`.

- [ ] **Step 4: Run** `npm test -w @pisuar/core -- reason` — Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add packages/core/src/reason.ts packages/core/src/index.ts packages/core/test/reason.test.ts
git commit -m "feat(core): pickReason - dominant cost contributor of a pick"
```

### Task 2: Zdarzenia wyboru niosą `index`, `reason`, `occupant`

**Files:**
- Modify: `packages/core/src/game.ts` (typ `GameEvent`, `pick`)
- Modify: existing tests asserting these events (`game.test.ts`, `events.test.ts`, `gameCancelled.test.ts`, inne po `grep -rn "PickedBest\|PickedWorse\|PickedOccupied"`)
- Test: `packages/core/test/game.test.ts`

**Interfaces:**
- Consumes: `pickReason`, `PickReason` z Task 1.
- Produces: `{ type: 'PickedBest'; index: number; best: number[] }`, `{ type: 'PickedWorse'; index: number; best: number[]; lost: number; reason: PickReason | null }`, `{ type: 'PickedOccupied'; index: number; penaltyMs: number; occupant: OccupantKind }`.

- [ ] **Step 1: Write failing tests** w `game.test.ts`: dla zdeterminowanej planszy (jak w istniejących testach) `PickedBest` zawiera `index` wybranego; `PickedWorse` zawiera `index` i `reason` równe `pickReason(board, index)` (np. `'smelly'` gdy obok stoi śmierdziel); `PickedOccupied` zawiera `occupant` (`'plain'`, a dla pułapki `'gap'`).

- [ ] **Step 2: Run** `npm test -w @pisuar/core` — Expected: nowe testy FAIL; istniejące asercje na dokładne obiekty zdarzeń mogą też paść po zmianie typu — to oczekiwane.

- [ ] **Step 3: Implement** zmianę typu `GameEvent` i `pick()` w `game.ts` (reason liczony z `s.board` w chwili tapnięcia); zaktualizuj istniejące testy, by oczekiwały nowych pól (liczba testów nie maleje).

- [ ] **Step 4: Run** `npm test -w @pisuar/core` i `npm run typecheck -w @pisuar/game` — Expected: wszystkie zielone; typecheck gry pokaże miejsca zależne od typów zdarzeń (jeśli są — popraw minimalnie).

- [ ] **Step 5: Commit**
```bash
git add packages/core
git commit -m "feat(core): pick events carry index, reason and occupant"
```

### Task 3: Czyste moduły gry — pominięcie i mapowanie reakcji

**Files:**
- Create: `apps/game/src/scene/resultSkip.ts`, `apps/game/src/scene/reactionView.ts`
- Test: `apps/game/test/resultSkip.test.ts`, `apps/game/test/reactionView.test.ts`

**Interfaces:**
- Produces (`resultSkip.ts`): `const MIN_REACTION_MS = 500`, `const SKIP_GUARD_MS = 150`, `type ResultKind = 'best' | 'worse'`, `function canSkipResult(kind: ResultKind, sinceResultMs: number): boolean`.
- Produces (`reactionView.ts`): `type HeroReaction = 'happy' | 'slip' | 'sick' | 'stare'` i `type OccupiedReaction = 'brawl' | 'stare'`, `function heroReaction(kind: 'best' | 'worse', reason: PickReason | null): HeroReaction`, `function occupiedReaction(occupant: OccupantKind): OccupiedReaction`.
- Consumes: `PickReason`, `OccupantKind` z `@pisuar/core`.

- [ ] **Step 1: Write failing tests:**
  - `canSkipResult('best', 100)` false, `('best', 150)` true; `('worse', 149)` false, `('worse', 499)` false, `('worse', 500)` true; ujemne i `NaN` → false.
  - `heroReaction('best', null)` → `'happy'`; `('worse','floorWet')` → `'slip'`; `('worse','floorPee')`, `('worse','smelly')` → `'sick'`; `('worse','child')`, `('worse','parent')` → `'stare'`; `('worse','plain')`, `('worse','shy')`, `('worse','splasher')`, `('worse', null)` → `'sick'`.
  - `occupiedReaction('gap')` → `'stare'`; dla `'plain'`, `'smelly'`, `'child'`, `'parent'`, `'shy'`, `'splasher'`, `'outOfOrder'` → `'brawl'`.

- [ ] **Step 2: Run** `npm test -w @pisuar/game -- resultSkip reactionView` — Expected: FAIL.

- [ ] **Step 3: Implement** oba moduły według sygnatur.

- [ ] **Step 4: Run** te same testy — Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add apps/game/src/scene/resultSkip.ts apps/game/src/scene/reactionView.ts apps/game/test/resultSkip.test.ts apps/game/test/reactionView.test.ts
git commit -m "feat(game): pure skip rule and reaction mapping"
```

### Task 4: Bohater, reakcje i pominięcie w scenie

**Files:**
- Modify: `apps/game/src/scene/GameScene.ts` (`afterEvents` dla `PickedBest/Worse/Occupied`, `showResult`, `onTap`, `syncFromState`, sprzątanie)
- Create: `apps/game/src/scene/ReactionFx.ts` (tworzenie/niszczenie obiektów reakcji, bez logiki decyzyjnej)

**Interfaces:**
- Consumes: `canSkipResult`, `MIN_REACTION_MS`, `heroReaction`, `occupiedReaction`, `HeroReaction`, `OccupiedReaction`; zdarzenia z Task 2; istniejące tekstury `hero`, `person*`, `SlotPool` z `markerPool.ts`.
- Produces: `class ReactionFx { constructor(scene: Phaser.Scene); playHero(r: HeroReaction, rect: Rect): void; playOccupied(r: OccupiedReaction, rect: Rect, occupantKey: string): void; clear(): void }`.

- [ ] **Step 1: Implement `ReactionFx`.** `playHero` stawia `hero` (jak postać na slocie: `containImage` w prostokącie slotu, z fallbackiem do kształtu, gdy brak tekstury) i uruchamia tween placeholderowy wg reakcji: `happy` — podskok; `slip` — przechył i zsunięcie; `sick` — drżenie z zielonym odcieniem (`setTint`) i glifem z puli; `stare` — dwie sylwetki (bohater + obok jego `person_child`/`person_parent` jako przybliżenie) przesuwające spojrzenie (przesunięcie sprite'ów w bok). `playOccupied`: `brawl` — bohater i obraz lokatora trzęsą się ~0,6 s w obłoku kurzu (kilka okręgów `Phaser.GameObjects.Arc`, nie `Graphics`), po czym wszystko niszczone; `stare` — jak wyżej, krótko. Glify (`!`, `?`, `~`) z puli `SlotPool<Text>` tworzonej raz przy starcie sceny. `clear()` zabija tweeny i niszczy obiekty, oddaje glify do puli.

- [ ] **Step 2: Wire into `GameScene`:**
  - W `create()` utwórz `ReactionFx`; w `init()`/SHUTDOWN `clear()` i zerowanie pól.
  - `PickedBest`/`PickedWorse`: `playHero(heroReaction(kind, reason), this.rects[ev.index]!)`, zapamiętaj `resultKind` i `resultAt = this.time.now`; zamiast anonimowego `delayedCall` w `showResult` zapisz `this.resultTimer = this.time.delayedCall(RESULT_SHOW_MS, advance)`, gdzie `advance` czyści `resultTimer` i dispatchuje `nextLevel`.
  - `PickedOccupied`: `playOccupied(occupiedReaction(ev.occupant), this.rects[ev.index]!, occupantTextureKey(ev.occupant))` (obok istniejących shake/floatText).
  - `onTap`: gdy faza `LEVEL_RESULT`, nie wstrzymano, `resultTimer` istnieje i `canSkipResult(resultKind, this.time.now - resultAt)` → `resultTimer.remove()`, `advance()`; w pozostałych przypadkach tap w `LEVEL_RESULT` ignorowany jak dziś (żaden wybór pisuaru).
  - `syncFromState`/nowy poziom/wyjście: `reactionFx.clear()`, `resultTimer` zerowany.

- [ ] **Step 3: Verify.** `npm run typecheck -w @pisuar/game`, `npm test` (oba pakiety) — Expected: wszystkie zielone. W przeglądarce z `?perf` (`npm run dev -w @pisuar/game`, otwórz `http://localhost:5173/?perf`; panel podglądu musi być widoczny, inaczej rAF stoi): dobry wybór → bohater przy pisuarze podskakuje, tap po >150 ms przechodzi dalej; zły wybór → reakcja wg przyczyny, tap w ciągu 0,5 s ignorowany, potem pomija; tap w zajęty → bójka/„stare” i znika, gra trwa; brak błędów w konsoli; po przejściu poziomu bohater znika.

- [ ] **Step 4: Commit**
```bash
git add apps/game/src/scene/ReactionFx.ts apps/game/src/scene/GameScene.ts
git commit -m "feat(game): hero reactions at the picked urinal and tap-to-skip result"
```

### Task 5: Pomiar na telefonie
- [ ] **Step 1:** `npm run apk:perf -w @pisuar/game`; gracz sprawdza na A57: czytelność reakcji, działanie pominięcia (dobry/zły wybór), bójkę przy zajętym oraz FPS licznika podczas reakcji (oczekiwane ok. 60+). Rozbieżności → osobna mała poprawka.

## Self-review
- Spec: `pickReason` + pola zdarzeń (Task 1–2), mapowanie i pominięcie z `MIN_REACTION_MS`/`SKIP_GUARD_MS` (Task 3), bohater, bójka dla zajętego, `stare` dla `gap`, jedna ścieżka `nextLevel` (Task 4), wydajność (Global Constraints, Task 5).
- Typy: `PickReason` z Task 1 używane w 2 i 3; `HeroReaction`/`OccupiedReaction` z Task 3 w 4; `ReactionFx` tylko w 4.
- Uwaga: Task 4 zawiera animacje placeholderowe — docelowy wygląd należy do projektu grafiki.
