# Warstwa dźwięku (design)

Data: 2026-12-08. Gałąź `feat/art-characters` (po samouczku). Słowa właściciela oznaczone „owner”; reszta to moje decyzje i jest tak podpisana.

## Cel i po co
Gra ma dziś jedną pętlę ciszy (`music_loop`) i 7 pojedynczych efektów odtwarzanych bez fade'ów. Właściciel zamawia dźwięk docelowy: pętle muzyczne per ekran, losowane warianty, serce przy małej ilości czasu, dźwięki przycisków. Same pliki audio powstaną później: teraz budujemy **system i ciche pliki-wypełniacze z końcowymi nazwami i długościami**, tak żeby podmiana plików nie wymagała zmian w kodzie.

## Wymagania (owner)
1. Menu i samouczek: **ta sama** zapętlona muzyka, ok. 30 s, z crossfade'em pętli.
2. Rozgrywka: własna zapętlona ścieżka, ok. 30 s.
3. Każde „dobrze”: losowy z 3 dźwięków ulgi, ≤ 1 s.
4. Każdy zły pisuar: losowy z 3 dźwięków niezadowolenia, po ok. 1 s.
5. Menu pauzy: muzyka milknie.
6. Czas < 5 s: bicie serca (klip 3 s). 7. Czas < 3 s: szybkie bicie serca (klip 5 s).
8. Otwieranie drzwi: losowe skrzypienie z 3, po ok. 1 s.
9. Zsikanie się: klip niezadowolenia (ok. 2 s) i własna muzyka (ok. 30 s, zapętlona).
10. Zmiana ekranu (otwarcie/zamknięcie pauzy, kliknięcie poziomu, otwarcie/zamknięcie ustawień): „pop” ok. 0,5 s.
11. Przyciski: osobny dźwięk dla zielonych, żółtych i czerwonych.
12. Przechodzenie między ekranami i opcja „Wyłącz animacje” nie mogą urywać dźwięku: zawsze wygaszanie, choćby 0,1 s.
13. Podział na muzykę i efekty, żeby dało się je regulować osobno; **drugi suwak „Efekty”** w ustawieniach (owner).

## Poza zakresem / anty-cele
- Nie powstają prawdziwe nagrania (to praca właściciela / sound designera). Pliki to cisza o docelowej długości.
- Zero twardych cięć: żaden dźwięk nie jest zatrzymywany bez wygaszenia ≥ 100 ms; zero „klików” na starcie (wejście też z krótkim fade-in).
- Dźwięk nigdy nie psuje gry: brak pliku, zablokowany kontekst audio, brak urządzenia → cisza bez wyjątku.
- Anty-cel: po ponownym wejściu na ekran nie mogą nakładać się dwie kopie tej samej pętli ani restartować się pętle wspólne dla dwóch ekranów (menu ↔ samouczek).
- Brak dźwięku dla „pick_occupied”/„perk”/„tick” poza tym, co już jest (zachowane bez zmian, na kanale efektów gry).
- Zmiana zachowania gry: brak. Core bez zmian.

## Ograniczenia
Phaser 3.80, TypeScript strict, `packages/core` bez zmian. Jeden globalny menedżer dźwięku Phasera (przeżywa zmianę scen), więc silnik audio **nie należy do żadnej sceny**. Brak alokacji na klatkę w pętli ticków; ≤ ~6 jednoczesnych głosów. Teksty (etykieta suwaka) w `strings.ts` dla `pl` i `en`. Perf bez regresji (budżet 60 FPS).

## Podejścia
- **A. Jedna warstwa audio poza scenami (wybrana przez właściciela).** Moduł `audioEngine` z kanałami, motywami muzycznymi, kolejką fade'ów napędzaną zegarem gry, a nie sceny; zdarzenia „po nazwie” z tabelą wariantów.
- B. Rozbudowa obecnych `playSound`/`music` po kawałku: najmniej zmian na start, ale crossfade, kanały i pętle serca rozproszyłyby się po scenach. Odrzucone.
- C. Czyste Web Audio API: dokładniejsze fade'y, ale omija Phaser (osobne dekodowanie, ładowanie) i jest większą pracą niż wymaga lista. Odrzucone.

## Projekt

**Kanały (magistrale).** Trzy: `music` (pętle muzyczne), `game` (efekty rozgrywki, serce, klipy zsikania), `ui` (pop, dźwięki przycisków). Głośność końcowa głosu = głośność z ustawień kanału × mnożnik kanału (np. pauza) × własny fade głosu.
- Ustawienia: `musicVolume` (jest) steruje `music`; **nowe `sfxVolume` 0–100, domyślnie 70** steruje `game` i `ui` razem. Persystencja w tym samym kluczu ustawień co `tutorialSeen`; niepoprawne wartości → domyślna, bez wyjątku.
- Okno ustawień: drugi suwak „Efekty / Effects” pod suwakiem muzyki, checkbox „Wyłącz animacje” przesunięty niżej; zmiana działa na żywo (jak muzyka). Przy zmianie suwaka efektów krótki dźwięk próbny (`pop`) po puszczeniu suwaka (moja decyzja: bez niego nie słychać, co się ustawiło).

**Motywy muzyczne (pętle ~30 s, crossfade pętli i między motywami).**
- `menu` (StartScene **i** TutorialScene), `game` (GameScene w trakcie biegu), `peed` (ekran „Zsikałeś się” i wyniku po zsikaniu).
- Zmiana motywu: stary wygasa, nowy narasta (crossfade ≈ 1,2 s, moje); przejście do tego samego motywu nic nie robi (menu ↔ samouczek ciągłe).
- Zapętlenie z crossfade'em: dwa głosy tego samego klipu, kolejny startuje, gdy bieżący zbliża się do końca (`duration − czas crossfade'u`, ≈ 1 s). Plik musi być dłuższy niż crossfade; bezszwowość treści to sprawa pliku.
- Pauza: muzyka (kanał `music`) i pętle `game` (serce, muzyka zsikania) wygaszają się do 0 w ≈ 250 ms i wracają po wznowieniu; `ui` nietknięty.

**Efekty (tabela zdarzenie → warianty).** Wywołanie po nazwie zdarzenia; losowanie wariantu przez `Math.random` (kosmetyka, nie core), nie dwa razy z rzędu ten sam wariant.

| Zdarzenie | Klucze | Długość | Kanał |
|---|---|---|---|
| dobry wybór | `relief_1..3` | ≤ 1 s | game |
| zły wybór | `displeasure_1..3` | ≈ 1 s | game |
| drzwi | `creak_1..3` | ≈ 1 s | game |
| zsikanie (klip) | `peed_sting` | ≈ 2 s | game |
| serce wolne (czas < 5 s) | `heart_slow` | 3 s, pętla | game |
| serce szybkie (czas < 3 s) | `heart_fast` | 5 s, pętla | game |
| zmiana ekranu | `pop` | ≈ 0,5 s | ui |
| przycisk zielony / żółty / czerwony | `btn_green`, `btn_yellow`, `btn_red` | krótkie | ui |
| (bez zmian) | `pick_occupied`, `perk`, `tick` | — | game |

- Stary klucz `timeout` zastępuje `peed_sting`; `pick_good`, `pick_bad`, `door_open` zastępują warianty; stare pliki-wypełniacze usunąć z manifestu i katalogu.
- Przycisk „zielony/żółty/czerwony” ustala się po stałej koloru przycisku (`BUTTON_CONFIRM` / `BUTTON_MEDIUM` / `BUTTON_CANCEL`), nie po miejscu; inne kontrolki (zębatka, „?”, strzałki samouczka, „Spróbuj ponownie”) grają `pop`. **Moja decyzja:** wciśnięcie poziomu w menu gra swój kolor **i** `pop` (zmiana ekranu); właściciel oceni miks na słuch.
- Serce: stan wyliczany z pozostałego czasu co klatkę (< 3 s → szybkie, < 5 s → wolne, inaczej brak). Zmiana stanu to crossfade pętli; kary czasowe mogą cofnąć stan. Serce milknie (fade) przy wyborze pisuaru, pauzie, zakończeniu poziomu i wyjściu ze sceny.

**Fade'y.** Każdy głos ma własną wartość fade'u (0–1) i cel; zegar silnika (zdarzenie kroku gry Phasera, nie sceny) przesuwa ją liniowo/ease w czasie rzeczywistym. Domyślne: `stop` = fade-out 120 ms, wejście = fade-in 60 ms, crossfade motywu ≈ 1200 ms, pauza ≈ 250 ms. Fade'y **nie zależą** od „Wyłącz animacje” (to opcja wizualna). Jednorazowe efekty ≤ 2 s kończą się naturalnie przy zmianie ekranu; pętle i muzykę wygasza zmiana motywu / koniec sceny.

**Przepływ ekranów.** Preload ładuje wszystkie pliki. Menu/samouczek: motyw `menu`. Start poziomu: motyw `game`, `creak` przy otwarciu drzwi. Zsikanie: `peed_sting`, motyw `peed` (zastępuje `game`), serce ucicha. Podsumowanie/Menu: powrót do `menu`. Wejście w tło aplikacji: zostaje zachowanie Phasera (wstrzymanie przy utracie fokusu); po powrocie kanały nie mogą zostać wyciszone.

**Pliki-wypełniacze.** Wszystkie klipy z tabeli i trzy motywy jako ciche WAV o dokładnie docelowej długości (muzyka 30 s, serce 3/5 s, `peed_sting` 2 s itd.) w małym formacie (np. 8–11 kHz mono), żeby APK nie urósł zauważalnie; skrypt generujący (`scripts/generate-assets.mjs` lub osobny) i tabela w `assets/ASSETS.md` z kluczem, plikiem, zdarzeniem, długością i kanałem — to jest katalog dla sound designera.

## Decyzje właściciela vs moje
- Owner: lista wymagań 1–13, drugi suwak „Efekty”, wariant A.
- Moje: trzy magistrale (game/ui osobno wewnętrznie, jeden suwak), czasy fade'ów, dźwięk próbny przy suwaku, pętle serca zamiast pojedynczych klipów, `pop` + kolor przy wciśnięciu poziomu, fade'y niezależne od „Wyłącz animacje”, nieklikanie dwa razy tego samego wariantu.

## Zostawione wykonawcy
Nazwy modułów i API silnika (`audio.ts`/`music.ts` do zastąpienia lub opakowania), dokładne krzywe i czasy fade'ów, struktura pętli z crossfade'em w Phaserze, format i częstotliwość plików-wypełniaczy, układ drugiego suwaka w oknie ustawień, gdzie dokładnie w scenach podpiąć wywołania, testy jednostkowe czystej logiki (mikser/fade/losowanie wariantów/stan serca).
