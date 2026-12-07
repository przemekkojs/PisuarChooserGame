# Ustawienia, język i muzyka (projekt, mały)

Data: 2026-12-07. Pierwszy z trzech projektów z jednej prośby (potem: szata graficzna z menu i dźwiękami, na końcu samouczek).

## Cel i powód
Dać graczowi małe okno ustawień i wielojęzyczność, zanim powstanie reszta grafiki i samouczek: flaga „wyłącz animacje” musi istnieć, zanim dojdą kolejne animacje, a teksty muszą być w tłumaczeniach, zanim dojdą nowe ekrany.

## Cele / nie-cele / anty-cele
- **Cele:** (1) okno ustawień z „Music volume” 0–100 i „Disable animations”; (2) wykrywanie języka: `pl*` → polski, `en*` (en_US, en_GB, en_AU, en_CD…) → angielski; (3) odtwarzacz muzyki z regulowaną głośnością (na razie pusty, zapętlony plik); (4) wszystkie istniejące napisy w obu językach.
- **Nie-cele (decyzje gracza):** suwak/wyciszenie efektów dźwiękowych (tylko muzyka); ręczny wybór języka (nie zamówiony); nowa muzyka/dźwięki (pliki puste, powstaną w projekcie grafiki).
- **Anty-cele:** zepsucie istniejącego zapisu salda i rekordów; „wyłącz animacje” kasujące informację z gry (zapowiedź zdarzeń, wynik, reakcje mają być widoczne, tylko bez ruchu); regres 118–120 FPS; brakujący klucz tłumaczenia pokazujący pusty tekst.

## Podejścia (wybór: moje, gracz mówi o efekcie)
- **Tłumaczenia:** własna typowana tabela `pl`/`en` + `t(klucz, parametry)` — WYBRANE; biblioteka (i18next) odrzucona jako przerost przy dwóch językach.
- **Animacje:** wszystkie przez jeden pomocnik `motion.ts`, który przy wyłączonych animacjach od razu ustawia stan końcowy — WYBRANE; sprawdzanie flagi w każdym miejscu odrzucone (łatwo pominąć nową animację).

## Projekt
- **Ustawienia (`settings.ts`, Phaser-free):** `Settings { musicVolume: number /*0–100*/; animationsDisabled: boolean }`; domyślnie `musicVolume: 70`, `animationsDisabled` startowo z `prefers-reduced-motion` (decyzja budowniczego). Zapis w tym samym magazynie co `Saved` w osobnym kluczu `pisuar-chooser-settings-v1` (istniejący zapis nietknięty); odporne `coerce` (zły typ, wartość poza zakresem → domyślna, 0–100 przycinane).
- **Okno ustawień:** przycisk (koło zębate, ASCII/kształt) na ekranie startowym otwiera nakładkę „Ustawienia” z suwakiem muzyki (tap/przeciągnięcie), polem wyboru „Disable animations” i przyciskiem Zamknij; Wstecz zamyka okno. Zmiany zapisują się od razu. Czyste funkcje układu i wartości suwaka testowane jak `layout.ts`.
- **Język (`i18n.ts`, Phaser-free):** `detectLanguage(locale: string): 'pl' | 'en'` (`pl*` → pl, wszystko inne w tym `en*` → en; separator `_` i `-` oba obsługiwane, wielkość liter bez znaczenia); źródło: `navigator.language` (WebView Androida zwraca ustawienie urządzenia). `t(key, params?)` z interpolacją `{name}`; braki → klucz angielski → sam klucz. Test: oba słowniki mają identyczne klucze.
- **Muzyka (`music.ts`):** menedżer odtwarzania pętli (Phaser `sound.add`, `loop: true`), głośność = `musicVolume/100`, zmiana na żywo, 0 = cisza; start po pierwszym dotknięciu (polityka autoplay), bez błędu gdy plik brak/nie dekoduje się. Jeden pusty plik `music_loop.wav` w manifeście (jak obecne ciche WAV).
- **Animacje (`motion.ts`):** `tween(scene, config)` i `shake/flash`-owe odpowiedniki; przy `animationsDisabled` ustawia wartości końcowe (obiekty znikające są od razu niszczone, nieskończone „puls” markerów zastępuje statyczna wartość). Istniejące ~15 wywołań w `GameScene`, `ReactionFx`, `SummaryOverlay` przechodzą na pomocnik.
- **Tłumaczenie istniejących tekstów:** ok. 18 miejsc z polskimi literałami (ekran startowy, pauza, podsumowanie, „Dobrze!/Źle!”, kary, HUD, perki) → klucze; `pauseInfo`, `format`, `summaryInfo` zwracają przetłumaczone linie.

## Zostawione budowniczemu
Dokładne klucze i teksty angielskie (rozsądne tłumaczenia), wygląd suwaka i ikony zębatki, miejsce przycisku, wartość domyślna głośności w granicach 50–80.
