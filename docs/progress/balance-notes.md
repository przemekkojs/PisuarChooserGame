# Notatki o balansie (Task 6)

Symulacja: `npm run sim -w @pisuar/core` (200 ziaren na poziom, poziomy 1..40, losowy wybór wśród wolnych pisuarów).
Wskaźnik trudności = `(1 / P(trafienia)) * (czas_poz1 / czas)`.

## Wybrane poziomy (po strojeniu)

| lvl | pisuary | osoby | śmierdzące | mokre | siki | czas ms | P(best) | E[delta] | trudność |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 1 | 0 | 0 | 0 | 15000 | 0.500 | +4.00 | 2.00 |
| 5 | 5 | 1 | 0 | 1 | 0 | 13800 | 0.282 | +1.01 | 3.85 |
| 10 | 7 | 1 | 1 | 2 | 1 | 12300 | 0.178 | -3.43 | 6.84 |
| 15 | 10 | 2 | 2 | 3 | 1 | 10800 | 0.138 | -4.81 | 10.06 |
| 20 | 12 | 2 | 2 | 4 | 2 | 9300 | 0.107 | -5.60 | 15.07 |
| 30 | 17 | 3 | 3 | 6 | 3 | 6300 | 0.072 | -6.58 | 33.17 |
| 40 | 18 | 4 | 4 | 8 | 4 | 3300 | 0.071 | -7.38 | 63.64 |

Przed strojeniem (stare stałe): poziom 1 miał P=0.333 (za mało), poziom 30 P=0.50 (osoby rosły szybciej niż liczba pisuarów, więc wolnych ubywało i losowy strzał trafiał coraz częściej), a po poziomie 31 czas stał w miejscu (3000 ms).

## Zmienione stałe `LEVELS`
- `baseUrinals` 4 -> 3: poziom 1 to 2 wolne pisuary, P = 0.5 (cel >= 40%).
- `maxUrinals` 12 -> 18: liczba wolnych pisuarów rośnie przez cały zakres 1..40, więc szansa losowego trafienia maleje (cel poziom 30 <= 20%: jest 7.2%).
- `personEvery` 3 -> 12: osoby rosną wolniej niż pisuary (nie zjadają wolnych miejsc).
- `wetStart` 4 -> 5, `wetEvery` 4 -> 5; `peeEvery` 6 -> 8: przeszkody w tempie, które mieści się w liczbie wolnych pisuarów (bez przycinania).
- `timeStepMs` 400 -> 300: czas dochodzi do minimum 3000 ms dopiero ok. poziomu 40, więc trudność rośnie do końca zakresu.

## Ekonomia (spec 5.4)
`SCORING`: `rewardBest` 20, `penaltyPerCost` 6, `maxPenalty` 30; `PERK_BASE` usunięte, ceny power-upów w tabeli sklepu (`economy.ts`: hint 50, skip 250, pants 500, freeze 50/100/200, plugs 200, mop 200, cleaner 300, starter 700; w trakcie tury +50%).

## Uwagi
- Trudność jest niemalejąca na 1..40 z jednym deterministycznym wyjątkiem: poziom 12 (8.50 -> 8.47, -0.35%). Ziarna są stałe, więc to cecha konfiguracji, nie szum losowania; test `balance.test.ts` dopuszcza tolerancję 2% na poziom. Próbkowanie siatki personEvery/wetEvery/peeEvery nie dało konfiguracji bez żadnego spadku, a ta ma najmniejszy.
- Poziomy 36 i 37 mają identyczny wskaźnik (50.00): remis (zmienia się tylko czas/układ bez zmiany P), niemalejąco.
- P(best) nie jest monotoniczne lokalnie (np. L12-L14 i L36-L37 wahają się o setne części) - liczy się wskaźnik trudności łączący P i czas.
- Poziomy 1-2 mają ten sam wskaźnik P (różni je tylko czas).
- Testy: `difficulty.test.ts` miał zakodowane stare wartości (4 pisuary na poz. 1, max 12) - zaktualizowane do nowych. Nowy `balance.test.ts` pilnuje niezmienników.

## Poprawka mieszanki osób (po końcowym review)
Problem: `smellyPersons = min(persons, growth(6, 5))` rosło co 5 poziomów, osoby co 12, więc od poziomu 6 KAŻDA osoba była śmierdząca (zwykli lokatorzy, kara 10%, nigdy się nie pojawiali).
Zmiana: przy `persons >= 2` co najmniej jedna osoba zostaje zwykła (`smellyPersons <= persons - 1`); przy `persons == 1` bez zmian (jedna osoba, śmierdząca od poz. 6). Dodatkowo `smellyEvery` 5 -> 20, żeby zwykłych było >= 1/3 także wysoko (poz. 30: 1 z 3, poz. 40: 2 z 4). Cele balansu bez zmian (P(poz. 1) = 0.500, P(poz. 30) = 0.072, test monotoniczności zielony).

| lvl | osoby | śmierdzące (przed -> po) | P(best) przed | P(best) po | trudność po |
|---|---|---|---|---|---|
| 1 | 1 | 0 | 0.500 | 0.500 | 2.00 |
| 5 | 1 | 0 | 0.282 | 0.282 | 3.85 |
| 10 | 1 | 1 | 0.178 | 0.178 | 6.84 |
| 15 | 2 | 2 -> 1 | 0.138 | 0.125 | 11.11 |
| 20 | 2 | 2 -> 1 | 0.107 | 0.100 | 16.13 |
| 30 | 3 | 3 -> 2 | 0.072 | 0.072 | 33.17 |
| 40 | 4 | 4 -> 2 | 0.071 | 0.071 | 63.64 |

Tabela „Wybrane poziomy” wyżej pokazuje stare liczby śmierdzących dla poz. 15-40 (stan z czasu strojenia).


## Mechanika v2 (Task 12 + poprawki po końcowym review)
Symulacja (`npm run sim -w @pisuar/core`, poziomy 1..60) NIE modeluje zdarzeń dynamicznych (sprzątacz, wychodzący, spóźniony) — mierzy tylko planszę startową poziomu, losowy wybór wśród wolnych pisuarów, 200 ziaren. Kolumny odsetków liczą plansze: `underOcc` — ≥1 efekt podłogi pod lokatorem; `plain%` — ≥1 zwykła osoba; `wet%` / `pee%` — ≥1 mokra / osikana podłoga; `spl%` — ≥1 chlapacz.

| lvl | pisuary | osoby | śm. | nieśm. | chlap. | para | nieczynne | mokre | siki | czas ms | P(best) | trudność | underOcc | plain% | wet% | pee% | spl% |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 15000 | 0.500 | 2.00 | 0.00 | 1.00 | 0.00 | 0.00 | 0.00 |
| 5 | 5 | 2 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 13800 | 0.333 | 3.26 | 0.00 | 1.00 | 0.00 | 0.00 | 0.00 |
| 10 | 7 | 2 | 1 | 0 | 0 | 0 | 1 | 0 | 1 | 12300 | 0.250 | 4.88 | 0.47 | 1.00 | 0.00 | 1.00 | 0.00 |
| 12 | 8 | 3 | 1 | 1 | 0 | 0 | 1 | 0 | 1 | 11700 | 0.250 | 5.13 | 0.49 | 1.00 | 0.00 | 1.00 | 0.00 |
| 13 | 9 | 3 | 0 | 0 | 0 | 1 | 1 | 0 | 1 | 11400 | 0.253 | 5.21 | 0.56 | 1.00 | 0.00 | 1.00 | 0.00 |
| 15 | 10 | 4 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 10800 | 0.253 | 5.50 | 0.71 | 1.00 | 1.00 | 1.00 | 0.00 |
| 16 | 10 | 4 | 0 | 0 | 1 | 1 | 1 | 2 | 0 | 10500 | 0.251 | 5.69 | 0.77 | 1.00 | 1.00 | 0.00 | 1.00 |
| 20 | 12 | 4 | 1 | 0 | 0 | 1 | 1 | 1 | 1 | 9300 | 0.168 | 9.63 | 0.78 | 1.00 | 1.00 | 1.00 | 0.00 |
| 24 | 14 | 5 | 0 | 1 | 1 | 1 | 1 | 2 | 0 | 8100 | 0.143 | 12.96 | 0.58 | 1.00 | 1.00 | 0.00 | 1.00 |
| 26 | 15 | 5 | 1 | 1 | 0 | 1 | 1 | 1 | 1 | 7500 | 0.125 | 16.00 | 0.78 | 1.00 | 1.00 | 1.00 | 0.00 |
| 27 | 16 | 6 | 1 | 1 | 1 | 1 | 1 | 2 | 1 | 7200 | 0.125 | 16.67 | 0.85 | 1.00 | 1.00 | 1.00 | 1.00 |
| 30 | 17 | 6 | 1 | 1 | 1 | 1 | 1 | 2 | 1 | 6300 | 0.111 | 21.43 | 0.80 | 1.00 | 1.00 | 1.00 | 1.00 |
| 40 | 18 | 6 | 1 | 1 | 1 | 1 | 1 | 2 | 1 | 3300 | 0.100 | 45.45 | 0.81 | 1.00 | 1.00 | 1.00 | 1.00 |
| 60 | 18 | 6 | 1 | 1 | 1 | 1 | 1 | 2 | 1 | 3000 | 0.100 | 50.00 | 0.84 | 1.00 | 1.00 | 1.00 | 1.00 |

Cele (wszystkie w `balance.test.ts`): P(poz. 1) = 0.500 (≥ 0.4), P(poz. 30) = 0.111 (≤ 0.2), trudność niemalejąca na 1..60 (tolerancja 2%), `underOcc` ≥ 0.45 na 10–40 (cel ≥ 0.30), `people ≥ wet + pee + 1` na 10–40, mokra podłoga na ≥ 40% plansz na 15–40 (faktycznie 100%). Stałe `LEVELS` nie wymagały zmian po poprawkach: P(trafienia) zależy prawie wyłącznie od liczby wolnych pisuarów, a ta się nie zmieniła.

### Zmieniona stała
- `outOfOrderEvery` 20 -> 52. Przy 18 pisuarach każdy kolejny zepsuty pisuar zmniejsza liczbę wolnych (P(trafienia) rośnie 0.111 -> 0.125), więc przeszkoda ułatwiała grę, a trudność spadała o ~10% na poziomie 49 (test 1..60 czerwony). Teraz zepsuty pisuar jest faktycznie jeden (od poz. 9) do poz. 60; wartości pośrednie (26) psuły monotoniczność już na poz. 35.

### Poprawki po końcowym review
- **Zawsze ≥1 zwykła osoba (spec rozdz. 6).** Wcześniej przy parze limit postaci specjalnych wynosił `people − 2`, więc na poz. 13–60 nie było żadnego `plain`. Teraz limit to `people − 1 − 2·pairs` (z parą `people − 3`). Skutek: na poz. 13–14 (3 osoby = para + 1 zwykły) nie ma śmierdzącego ani innych specjalnych.
- **Podział limitu między smelly/shy/splasher** jest rotowany z poziomem (round-robin, start przesunięty o poziom), więc każdy odblokowany rodzaj się pojawia: przy limicie 1 (poz. 15–20) i 2 (poz. 21–26) rodzaje zmieniają się co poziom, od poz. 27 (limit 3) są wszystkie trzy naraz. Nowy rodzaj prowadzi na swoim poziomie odblokowania (nieśmiały 12, chlapacz 16). Wcześniej chlapacz znikał na 16–20, 25–26 i od 32.
- **Mokre podłogi i chlapacz.** Dawny opis („mokre nadal pojawiają się przez chlapaczy (poz. 16+)”) był nieprawdziwy: siki zajmowały cały limit, więc `wet = 0` od poz. 18 i chlapacz oblewał sąsiadów sikami. Teraz `levelParams` najpierw rezerwuje `2 · splasher` mokrych, siki biorą resztę, ale przy wolnym limicie ≥2 zostawiają 1 miejsce na losową mokrą; generator płaci za sąsiadów chlapacza zawsze `wet` z budżetu. Wynik: mokra podłoga na 100% plansz od poz. 15, siki na poziomach bez chlapacza przy limicie 2 (np. 15, 17, 18, 20) i wszędzie od 27; na poz. 16, 19, 21, 22, 24, 25 (chlapacz przy limicie 2) sików nie ma.

### Para wcześniej niż poz. 13?
Nie. Pierwszą parę blokuje reguła budżetu w `difficulty.ts` (`people ≥ 3` i ≥4 wolne po jej ustawieniu), a nie stała `unlock.pair`; zejście poniżej poz. 13 wymaga zmiany reguły (łagodniejsze progi łamały monotoniczność przy poz. 9/11 — zob. dziennik Task 7). Przesunięcie pary na `people ≥ 4` (poz. 15) psuje monotoniczność na poz. 15 (dochodzi pole `gap`, ubywa wolnego pisuaru). Zgodne z specem (rozdz. 11).

### Ograniczenie (do decyzji gracza)
Od poz. 27 skład jest stały (6 osób: para, 1 śmierdzący, 1 nieśmiały, 1 chlapacz, 1 zwykły; 2 mokre + 1 siki): limit osób przy 18 pisuarach to 6, więc wzrost `smellyEvery`/`shyEvery`/`splasherEvery` (2. sztuka od poz. 25/32/36) nie ma miejsca. Trudność rośnie wtedy tylko przez czas (do poz. 41). Zmiana wymagałaby wyższego `peopleShare` (więcej osób = mniej wolnych = łatwiej) — poza zakresem tej poprawki.

## Tryby trudności — balans per tryb (difficulty modes, Task 3)
Symulacja: `npm run sim -w packages/core -- --mode <easy|medium|hard>` (200 ziaren, poziomy 1..60). `balance.test.ts` sprawdza teraz każdy niezmiennik osobno dla easy / medium / hard (`describe.each`).

### Pierwsza plansza (losowy wybór wśród wolnych)
| tryb | pisuary | osoby | specjalni | para | nieczynne | mokre | siki | wolne | P(best) | przed strojeniem |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 3 | 1 | 0 | 0 | 0 | 0 | 0 | 2 | **0.500** | 0.500 |
| medium | 6 | 3 | 1 śm. | 0 | 1 | 1 | 0 | 2 | **0.500** | 0.337 |
| hard | 12 | 8 | śm. + nieśm. + chlapacz | 1 | 1 | 3 | 1 | 2 | **0.500** | 0.167 |

### Zmiany
- **Rozgrzewka (`MODES[m].warmup`, difficulty.ts)** — nowe pokrętło per tryb: liczba wolnych pisuarów jest ograniczona do `startFree + floor((poziom_biegu − 1) / freeEvery)`, a nadmiarowe miejsca dostają dodatkowe osoby (zwykłe, w limicie specjalnych). Medium i hard: `{ startFree: 2, freeEvery: 2 }`; easy bez rozgrzewki (naturalnie 2 wolne). P(trafienia) ≈ 1 / liczba wolnych (najlepszy jest prawie zawsze jeden), więc cel ≥ 40% na 1. planszy wymaga dokładnie 2 wolnych — przy 6 / 12 pisuarach nie da się tego osiągnąć samym `levelOffset`. Parę ocenia się na gęstości naturalnej (przed dopełnieniem), więc hard 1 ma parę + chlapacza na 12 pisuarach.
- Skutek: medium dochodzi do naturalnej gęstości na poz. 5 (4 wolne, potem rośnie z liczbą pisuarów), hard na poz. 17 (10 wolnych: liczba osób 8 → 7 na poz. 15 → 6 na poz. 17). Trudność rośnie płynnie (hard: 2.00, 3.13, 4.35, 5.68, 7.14, 8.75, 10.53, 12.50, 14.71 na poz. 1, 3, 5, …, 17).
- **`outOfOrderEvery` 52 → ∞** (config.ts): drugi nieczynny pisuar (poziom wewnętrzny 61 = medium 53 / hard 45) zabierał wolne miejsce i obniżał trudność o 14% / 10%. Teraz zawsze dokładnie jeden; po limicie pisuarów spada już tylko czas (do 3000 ms).
- `levelOffset` bez zmian (easy 0, medium 8, hard 16): odpowiadają za skład (specjalni, podłogi, zdarzenia), nie za P(trafienia).
- Tło menu (`apps/game/src/scene/menuToilet.ts`) brało planszę hard 1; po rozgrzewce jest ona zbyt pełna (8/12, wszystkie wolne podłogi szybko mokre → mop nigdy) i test `menuToilet` padał. Tło używa teraz medium poz. 9 (10 pisuarów, 4 osoby) — jak przed trybami.

### Wybrane poziomy po strojeniu
| tryb | lvl | pisuary | osoby | wolne | czas ms | P(best) | trudność |
|---|---|---|---|---|---|---|---|
| easy | 1 | 3 | 1 | 2 | 15000 | 0.500 | 2.00 |
| easy | 10 | 6 | 2 | 4 | 12300 | 0.250 | 4.88 |
| easy | 30 | 6 | 2 | 4 | 6300 | 0.250 | 9.52 |
| easy | 60 | 6 | 2 | 4 | 3000 | 0.250 | 20.00 |
| medium | 1 | 6 | 3 | 2 | 15000 | 0.500 | 2.00 |
| medium | 5 | 8 | 3 | 4 | 13800 | 0.250 | 4.35 |
| medium | 10 | 10 | 4 | 5 | 12300 | 0.200 | 6.10 |
| medium | 30 | 12 | 4 | 7 | 6300 | 0.143 | 16.67 |
| medium | 60 | 12 | 4 | 7 | 3000 | 0.143 | 35.00 |
| hard | 1 | 12 | 8 | 2 | 15000 | 0.500 | 2.00 |
| hard | 5 | 14 | 8 | 4 | 13800 | 0.250 | 4.35 |
| hard | 10 | 16 | 8 | 6 | 12300 | 0.167 | 7.32 |
| hard | 17 | 18 | 6 | 10 | 10200 | 0.100 | 14.71 |
| hard | 30 | 18 | 6 | 10 | 6300 | 0.100 | 23.81 |
| hard | 60 | 18 | 6 | 10 | 3000 | 0.100 | 50.00 |

### Fallback generatora
Nowy `generateBoardInfo` (generator.ts) zwraca też flagę `fallback`; `generateBoard` bez zmian zachowania. Próg testu: < 1% plansz na każdym poziomie 1..60 (200 ziaren) w każdym trybie, plus hard 1 na 1000 ziarnach. Zmierzone: **0 / 12000** plansz w każdym trybie, hard 1: **0 / 1000**. Wcześniej nie było testu odsetka fallbacku (brief mówi o „istniejącym progu” — nie istniał, 1% ustalony tutaj).

### Ograniczenia / uwagi
- Dwa niezmienniki „długiej krzywej” obejmują tylko medium i hard: P(poz. 30) ≤ 20% (easy: 0.250 — przy 6 pisuarach wymagałoby 1 osoby na 5 wolnych) oraz mokra podłoga na ≥ 40% plansz na poz. 15..40 (easy: 2 osoby → limit 1 efektu, od poz. 10 są to siki). Oba wynikają z limitu 6 pisuarów w easy.
- Hard 1 ma ten sam wskaźnik trudności co easy 1 (2.00): wskaźnik liczy tylko losowy wybór i czas; hard jest trudniejszy treścią (para, chlapacz, 4 efekty) i rośnie szybciej.
- `dynamicMax` liczy się z poziomu wewnętrznego: 2 zdarzenia od medium poz. 22 / hard poz. 14 (easy nigdy). Symulacja nie modeluje zdarzeń; zostawione bez zmian (zgodne z regułą „poziom wewnętrzny steruje wzrostem”).

## Hard: all dynamic events from L1 (final-review fix)
Hard sets `dynamicFromStart`, so mop, leave and arrive are all eligible from run level 1 (spec: "all dynamic events, unlocked from its first board"). `dynamicMax` is unchanged (internal level; 2 events from hard L14). Easy stays with none, medium keeps mop+leave at their internal-level unlocks. Balance tests pass unchanged; no threshold or knob was touched. Smelly arrivals now gate on the internal level too (hard gets them from L8).
