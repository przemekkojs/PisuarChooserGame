# Reakcja bohatera po wyborze i pominięcie czekania (projekt)

Data: 2026-12-07. Mechanika i logika widoku; docelowe animacje bohatera należą do osobnego projektu szaty graficznej.

## Cel i powód
Po wyborze pisuaru gracz widzi swojego bohatera przy tym pisuarze, który **reaguje** — i ta reakcja **tłumaczy** wynik (humor + nauka, decyzja gracza). Jednocześnie speedrunnerzy mogą pominąć czekanie na kolejny poziom tapnięciem.

## Cele / nie-cele / anty-cele
- **Cele:** bohater pojawia się przy wybranym pisuarze; reakcja zależy od wyniku i dominującej przyczyny błędu; tap pomija czekanie według zasad niżej.
- **Nie-cele:** docelowe animacje (tu: prosta reakcja placeholderowa w tym samym trybie co obecna grafika), samouczek, zmiana balansu/kosztów.
- **Anty-cele:** speedrunner po błędzie nie dowiaduje się dlaczego; tap pomijający pierwszą reakcję przypadkiem (podwójny tap tuż po wyborze); zmiana wyniku lub kosztów (rdzeń nie zmienia reguł gry).

## Podejścia (opcja 2 wybrana przez gracza)
1. Tap zawsze pomija natychmiast — odrzucone (ginie wyjaśnienie).
2. **Dobry wybór: tap pomija od razu. Zły wybór: nieprzerywalne okno `MIN_REACTION_MS` (~500 ms), potem tap pomija resztę — WYBRANE.**
3. Przełącznik „tryb szybki” w menu — odrzucone (dodatkowa opcja i ekran ustawień).

## Projekt
**Rdzeń (`packages/core`, TDD):** nowa czysta funkcja `pickReason(board, index): PickReason | null` obok `urinalCost`. Dla wolnego pisuaru zwraca składnik kosztu o największym wkładzie: `'floorPee' | 'floorWet' | 'smelly' | 'child' | 'parent' | 'shy' | 'splasher' | 'plain'` (podłoga własna lub lokator sąsiada); `null` gdy koszt wynosi 0 (czysta podłoga, brak sąsiadów). Przy równych wkładach wyznaczony deterministycznie kolejnością z listy powyżej. `PickedWorse` i `PickedBest` dostają pole `reason` (dla `PickedBest` reakcja „zadowolony”, bez przyczyny). Zdarzenia `PickedBest`/`PickedWorse` dostają też `index` (wybrany pisuar), a `PickedOccupied` pole `occupant: OccupantKind` (kto stał na klikniętym slocie).

**Widok (`apps/game`):**
- Bohater (`hero`, w razie mokrej podłogi `hero_wet`) staje przy wybranym pisuarze (ten sam układ co postać na slocie), z krótką reakcją placeholderową: dobry wybór — skok/radość; `floorWet` — poślizg (przechył); `floorPee`, `smelly` — mina „niedobrze” (znak ASCII + zielonkawy odcień); `child`/`parent`/`gap` — dwie sylwetki obok „patrzą” (przesunięcie spojrzenia). Znaki tylko ASCII/kształty (poprzednio `⊘` bywał kwadracikiem).
- Mapowanie reakcja ↔ przyczyna w czystym module (testowanym), jak `eventView.ts`.
- Pominięcie: czysta funkcja `canSkipResult(kind, sinceResultMs): boolean` (`best` → gdy `sinceResultMs ≥ SKIP_GUARD_MS`; `worse` → gdy `sinceResultMs ≥ MIN_REACTION_MS`). Tap, gdy `true`, dispatchuje `nextLevel` od razu i anuluje opóźnione wywołanie. Podświetlenie najlepszych pisuarów zostaje jak dziś (1 s).
- Tap w zajęty pisuar (kara, poziom trwa; decyzja gracza): zabawna animacja — lokator się wkurza albo wybucha krótka „bójka” o pisuar (bohater i lokator trzęsą się w obłoku kurzu, ~0,6 s), a dla `gap` ojciec i syn dziwnie się patrzą; bohater znika, gra nie jest blokowana.
- Zabezpieczenie przed podwójnym tapem (decyzja budowniczego): każdy tap pomijający wymaga `sinceResultMs ≥ SKIP_GUARD_MS` (150 ms), także po dobrym wyborze.
- Wydajność: reakcje tworzą kilka obiektów w chwili wyboru i niszczą je po zakończeniu; bez `new Text` (glify z puli), bez `Graphics` w stałych obiektach — licznik `perf` na telefonie ma dalej pokazywać ok. 60+ FPS.
- Tap przy zamkniętym wyniku nie może dispatchować `nextLevel` dwa razy (timer + tap) — jedna ścieżka przejścia.

## Zostawione budowniczemu
Dokładne nazwy typów, wartości animacji placeholderowych, miejsce bohatera względem pisuaru, wartość `MIN_REACTION_MS` w granicach 400–700 ms.
