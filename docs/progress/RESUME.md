# Pisuar Chooser – stan prac

## Zrobione
- Etap 1, Task 1: szkielet workspace (`@pisuar/core`, TS strict, Vitest, test dymny).
- Etap 2 (rdzeń `packages/core`) gotowy i zrecenzowany:
  - Task 2: typy planszy, funkcja kosztu z przykładami akceptacyjnymi.
  - Task 3: seedowany RNG, parametry poziomów, generator plansz, poziomy startowe trudności.
  - Task 4: punktacja, kary czasowe, ceny perków.
  - Task 5: maszyna stanów gry (`createGame({seed,balance,records})`, fazy START/DOOR_CLOSED/PLAYING/LEVEL_RESULT/SUMMARY, perki, rekord per trudność, timer 100 ms).
- Task 6: symulacja (`npm run sim -w @pisuar/core`) i strojenie `LEVELS`; wnioski w `docs/progress/balance-notes.md`.
- Task 7: szkielet `apps/game` (Phaser 3, Vite, 1080x1920 FIT), `storage.ts` (odporny zapis/odczyt), `ports.ts` (`noopPlatform`); `npm run build -w @pisuar/game` działa.
- Task 8: scena gry (`apps/game/src/scene/`): drzwi z ręką → animacja otwarcia (250 ms, liczy się już do czasu poziomu — świadomie), plansza z `urinalRects` (3..18 pisuarów), licznik 0,1 s, HUD (`poziom | punkty`, „Pomiń poziom (cena)” wyszarzony bez środków), zdarzenia (Dobrze!/Źle!/kara czasowa z potrząśnięciem), wynik ~1 s → `nextLevel`. Czyste, testowane `layout.ts` (`urinalRects`, `hitIndex`, `contains`) i `format.ts`. `GAME_WIDTH/HEIGHT` w `constants.ts`. Tymczasowe zachowania z Task 8 (stała trudność `easy`, „Koniec — tap”, saldo w pamięci bez zapisu) zostały ZASTĄPIONE w Task 9 (wybór trudności, podsumowanie, zapis).
  - Sprawdzone w przeglądarce (podgląd Vite): drzwi, otwarcie, plansza, kara za zajęty, dobry/zły wybór, następny poziom, pomiń, przegrana i restart, reset po `visibilitychange` (symulowany), plansza 18 pisuarów. Panel przeglądarki był ukryty (rAF ~2 fps), więc większość przejść sterowana ręcznie `game.step()`; płynność animacji w 60 fps i dotyk na telefonie NIE były sprawdzone.
- Task 9 (etap 4 gotowy): `session.ts` (bez Phasera, testowany: wczytanie salda i rekordów, zapis salda po PickedBest/PickedWorse/PerkBought, rekord tylko gdy wyższy → zapis + `submitHighestLevel`, odrzucenie submit nie psuje gry, zapisy w kolejce bez wyścigów), `StartScene` (tytuł, punkty, Łatwy/Średni/Trudny z „Rekord: N”), `SummaryOverlay` („Zsikałeś się!” z animacją plamy, rozwiązane poziomy, rekord, „Kontynuuj (cena)” wyszarzony bez środków, „OK” → ekran startowy; blokada tapnięć 600 ms), czyste `perkInfo.ts` (`skipInfo`, `continueInfo`) z testami. Start aplikacji i schowanie aplikacji (`visibilitychange`) zawsze → ekran startowy; saldo i rekordy z sesji. Drobne poprawki z przeglądu Task 8 (kolor przycisku Pomiń cache'owany, jeden odczyt `run.state` na klatkę, `say()` kasuje poprzedni tween).
  - Sprawdzone w przeglądarce (podgląd Vite, panel ukryty → klatki sterowane ręcznie tymczasowym hakiem, nie zacommitowanym): start → Łatwy, kilka poziomów, przegrana, okno podsumowania (zrzut ekranu), blokada tapnięcia, Kontynuuj (cena 15 → 30), wyszarzony Kontynuuj bez dispatchu, OK (prawdziwe kliknięcie) → start z „Rekord: 4”, rekord i saldo po przeładowaniu strony, Średni/Trudny startują od poziomu 8/15, symulowany `visibilitychange` → start z aktualnym saldem. NIE sprawdzone: płynność animacji w 60 fps, dotyk na telefonie.
- Task 10 (etap 5 gotowy): placeholderowe SVG (`apps/game/public/assets/`, generowane deterministycznie przez `apps/game/scripts/generate-assets.mjs`) i ciche WAV 0,2 s (`public/audio/`), `src/assets.ts` (`ASSET_MANIFEST` — jedyne źródło ścieżek, `IMAGE_SIZES`), `PreloadScene` (ładowanie przez manifest), `audio.ts` (`playSound`, flaga `muted`), sceny używają sprite'ów z fallbackiem do kształtów (`textures.exists`). Opis każdego assetu i instrukcja podmiany: `assets/ASSETS.md`. Test `assets.test.ts` (pliki, poprawność SVG/WAV, klucze w ASSETS.md). Wygląd grafiki to tymczasowe placeholdery; płynność w 60 fps i dźwięk (pliki ciche) NIE sprawdzone.
- Task 11 (etap 6, kod gotowy, APK zablokowany): Capacitor 6.2.3 (`@capacitor/core`, `cli`, `android`, `preferences`, `app`), `capacitor.config.ts` (`appId` `com.pisuar.chooser` — placeholder do potwierdzenia przed Play), projekt `apps/game/android` (portret, pełny ekran przez motyw), `src/nativeStorage.ts` (`capacitorBackend` na Preferences, `defaultBackend()` wybiera Preferences na urządzeniu, `localStorage` w przeglądarce), `src/lifecycle.ts` (`onAppHidden`: `visibilitychange` + `appStateChange` → jeden handler w `GameScene`, listener usuwany przy zamknięciu sceny). Skrypty `build:android` (działa) i `apk`. Szczegóły i obejście Avasta: `docs/progress/android-build.md`.
  - **Blokada:** debug APK nie zbudowany — brak `platforms;android-34` i `build-tools;34.0.0` w SDK (AGP 8.2.1 nie obsługuje zainstalowanej `android-37.0`). Do doinstalowania przez użytkownika (`sdkmanager`), potem `npm run apk -w @pisuar/game`.
  - NIE sprawdzone na urządzeniu/emulatorze: uruchomienie APK, tap drzwi → plansza → wybór, wygląd pełnego ekranu i orientacja, zapis przez Preferences (saldo/rekord po ponownym uruchomieniu), porzucenie przebiegu po schowaniu aplikacji (`appStateChange`), przycisk Wstecz (zamyka aplikację), płynność 60 fps i dotyk.
- Stan po etapach 1–6 (gałąź `feat/pisuar-chooser`): `npm run typecheck` czysty, `npm run build:android -w @pisuar/game` działa. Aktualne liczby testów — zob. „Stan” w sekcji mechaniki v2 niżej.

## Mechanika v2 (gałąź `feat/mechanics-v2`) — zadania 1–12 gotowe
- Zrealizowane: model slotów i lokatorów (smelly/parent/child/gap/shy/splasher/outOfOrder), generator i `levelParams` v2, pauza + „Zakończ turę” (`endRun`), tryb poziomy, scena z modelami postaci, zapowiedziane zdarzenia dynamiczne (sprzątacz, wychodzący, spóźniony), strojenie. Spec: `docs/superpowers/specs/2026-11-22-mechanics-v2-design.md`; balans: `docs/progress/balance-notes.md`.
- Podsumowanie po dobrowolnym „Zakończ turę” ma neutralny tytuł „Koniec tury” (bez animacji plamy); znaczniki zapowiedzi są czyszczone przy końcu poziomu/tury.
- Poprawki po końcowym review: zawsze ≥1 zwykła osoba także przy parze (poz. 13–60), chlapacz zawsze oblewa sąsiadów mokrą podłogą (rezerwa `2·splasher` wet przed sikami) i pojawia się od poz. 16, zmiana planszy nigdy bez zapowiedzi (skok czasu przesuwa wykonanie o 1500 ms), `leave` nie poprawia sików na mokrą. Liczby: `docs/progress/balance-notes.md`.
- Stan: 274 testy przechodzą (core 135, game 139), `npm run typecheck` czysty, `npm run build:android -w @pisuar/game` działa.
- **NIE sprawdzone** (tylko urządzenie/emulator): orientacja pozioma w APK, dotyk, płynność 60 fps, porzucenie przebiegu (powrót do ekranu startowego, bez pauzy) po schowaniu aplikacji przez `appStateChange`, przycisk Wstecz. Ścieżka `Cancelled` w scenie też nie była oglądana.

## Następny krok
- Doinstalować komponenty SDK, zbudować APK (`npm run apk -w @pisuar/game`), zainstalować ręcznie (`adb install -r …`) i przejść listę „NIE sprawdzone” z Task 11. Etapy 1–6 są wtedy gotowe.
- Potem: osobny, jeszcze nienapisany plan etapu 7 (leaderboard + zakupy w aplikacji; porty w `ports.ts` gotowe). Przed publikacją w Play: potwierdzić `appId`, podnieść `targetSdk`.

## Jak wznowić
- Plan i specyfikacja: `docs/superpowers/plans/…stages-1-6.md`, `docs/superpowers/specs/…-design.md`.
- Metoda: superpowers:subagent-driven-development (osobny implementer + recenzent na zadanie). Dziennik postępu (git-ignored, lokalny): `.superpowers/sdd/2026-11-20-pisuar-chooser-stages-1-6/progress.md` (zawiera rozstrzygnięcia i listę drobnych uwag odroczonych). Gdyby go zabrakło, odtwórz stan z `git log`: zadania 1–11 gotowe (kod); APK NIE jest zbudowany, bo w SDK użytkownika brak `platforms;android-34` i `build-tools;34.0.0` (zob. `docs/progress/android-build.md`); etap 7 (leaderboard + zakupy) wymaga nowego planu.
- Rozstrzygnięcia obowiązujące dalej: `createGame` przyjmuje `records` per trudność; `NewRecord` emitowany od razu przy podniesieniu rekordu; Capacitor przypiąć do 6.x (JDK 17); stopka commitów `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Jak uruchomić
1. `npm install`
2. `npm test`
3. `npm run typecheck`

## Odroczone uwagi (drobne, do przeglądu w końcowym review)
- Testy: `fallbackBoard` bezpośrednio; wzrost przeszkód w `levelParams`; `levelParams(NaN)`; brzegi RNG; `bestIndices` (pusta/1-slot/własne wagi); reset timera po skip z PLAYING; kopiowanie `records`.
- UI: w fazie START pola stanu poza `balance` i `record` są nieaktualne; `game.state` zwraca świeżą kopię przy każdym odczycie.
- UI (Task 8): przy 18 pisuarach są wąskie (~43 px z 1080) — strefa tapnięcia obejmuje odstępy i ±220 px w pionie; docelowa grafika może chcieć wyższych pisuarów. (naprawione po review: komunikat „Źle!” pokazuje faktyczną zmianę salda.)

## Otwarte decyzje
- Identyfikator aplikacji `com.pisuar.chooser` — placeholder, do potwierdzenia przed pierwszym wysłaniem do Google Play (później niezmienny).

## Dźwięk (2026-12-08)
Silnik audio (`apps/game/src/audioEngine.ts`): kanały muzyka/gra/interfejs, crossfade motywów i pętli, serce < 5 s / < 3 s, pauza wycisza, drugi suwak „Efekty”. Pliki w `public/audio` to **cisza** o docelowych długościach (1,8 MB); katalog dla sound designera: `assets/ASSETS.md` (źródło: `src/soundCatalog.ts`). Czeka na prawdziwe nagrania i test na telefonie (miks `pop` + kolor przy poziomie, czasy fade'ów w `audioEngine.ts`).

## Tryby trudności (2026-12-10, gałąź `feat/difficulty-modes`)
Tryby to teraz osobne zakresy: Łatwy 3–6 pisuarów (zwykli/śmierdziele, mokra podłoga/kałuże), Średni 6–12 (plus wstydliwy, nieczynny, zdarzenia sprzątacz/wychodzący), Trudny 12–18 (wszystko). Każdy przebieg w każdym trybie zaczyna od poziomu 1 (stare starty L1/L8/L15 usunięte). **Rekordy zresetowane w v2**: zapis `storage` v2 jednorazowo zeruje rekordy. Teksty menu/samouczka nie wspominały startów ani zawartości trybów, więc `strings.ts` bez zmian.

## Sklep i bonusy (2026-12-12, gałąź `feat/shop-powerups`)
- Ekonomia i katalog (`packages/core/src/economy.ts`): 9 bonusów (podpowiedź, pominięcie, spodnie, zamrożenie 3/5/10 s, zatyczki, mop, sprzątacz) + zestaw startowy; w trakcie gry ceny +50% (`IN_RUN_MARKUP`). `SCORING`: `rewardBest` 20, `penaltyPerCost` 6, `maxPenalty` 30.
- Ceny (menu): podpowiedź 50, pominięcie 250, spodnie 500, zamrożenie 3 s 50 / 5 s 100 / 10 s 200 (kumulują się), zatyczki 200, mop 200, sprzątacz 300, zestaw startowy 700 (pominięcie + spodnie + zamrożenie 3 s + podpowiedź). `mysteryBox` (250, w biegu 375) — skrzynka-niespodzianka, otwierana od razu w sklepie z menu.
- Ekwipunek (`inventory.ts`) i zapis `storage` v3, klucz `pisuar-chooser-save-v3`, addytywny względem v2 (stare dane zachowane). Komendy/zdarzenia `usePowerUp` / `buy`; zegar zamrożenia w rdzeniu.
- Sceny: `ShopScene` (ikona sklepu na górnym pasku w menu i w grze; w grze otwarcie pauzuje), `PowerUpBar` (pasek na dole w trakcie gry, każdy bonus raz na planszę); spodnie używane na podsumowaniu po wpadce (można dokupić na miejscu, +50%). Samouczek: slajd „Sklep i bonusy” (15 slajdów).
- Dźwięki: ciche placeholdery, 12 pozycji w katalogu — właściciel je podmieni (`assets/ASSETS.md`).
- Znane braki: płynność 60 FPS na urządzeniu przy 18 pisuarach NIE zmierzona; `ShopScene` bez testów jednostkowych.
- Kolejność wdrażania: następny plan — prezenty (gifts) — zrobione, zob. niżej.

## Prezenty (2026-12-12, gałąź `feat/gifts`) — 4 zadania gotowe
- Spec: `docs/superpowers/specs/2026-12-10-gifts-design.md`.
- Rdzeń (`packages/core/src/gifts.ts`): paczka co 10 rozwiązanych plansz w przebiegu (`GiftWon`, `giftsWon`, pominięte i zsikane się nie liczą; spodnie nie zerują licznika); `rollGift` (seedowany: 100/200/300/400/500 monet 35/25/15/8/4 %, bonus 13 % — bez spodni i pominięcia), `applyPrize`. `mysteryBox` w sklepie: 250 (w grze 375).
- Zapis `storage` v4, klucz `pisuar-chooser-save-v4`, addytywny względem v3: `pendingGifts` (paczki wygrane lub kupione w grze, zapisywane od razu). `session.openGifts()` losuje i zalicza wszystkie naraz (jeden zapis), `session.buyMysteryBox()` — zakup w menu z natychmiastowym losowaniem.
- Gra: `GiftCounter` (ikona paczki z „×N” obok paska bonusów, animacja wygranej). Menu: `GiftUnpackOverlay` przy wejściu do `StartScene`, gdy są paczki — otwierane po kolei (wieczko, monety liczone w górę albo ikona bonusu), strony po 12 (`giftUnpackLayout.ts`), „Razem: …”, OK zamyka; tapnięcie/Wstecz w trakcie skacze do podsumowania (nagrody już zaliczone przed animacją). Sklep: paczka niespodzianka jako 11. pozycja (sklep w dwóch rzędach po 6); w menu kupiona otwiera się od razu w tym samym oknie, w grze czeka do powrotu do menu.
- Dźwięki: ciche placeholdery `gift_won`, `gift_open`, `gift_coins`, `gift_powerup` (`assets/ASSETS.md`).
- Sprawdzone w przeglądarce (Vite): 14 paczek (2 strony), pominięcie tapnięciem, zakup w sklepie menu (saldo −250 + nagroda), odmowa przy braku monet, wyłączone animacje. NIE sprawdzone: telefon/dotyk, prawdziwe dźwięki.
- Znany niezależny błąd testów: brak `music_menu.ogg` (test `assets`).
