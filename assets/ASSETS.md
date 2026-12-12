# Assety Pisuar Chooser

Grafika to **ręcznie utrzymywane pliki SVG** (art pass 1: postacie jako wycinanki z osobnych części, nowa plansza). `door`, `hand` i `shadow` to nadal placeholdery; dźwięki to ciche pliki WAV generowane skryptem `apps/game/scripts/generate-assets.mjs` (skrypt nie generuje już obrazów). Jedynym źródłem ścieżek jest `apps/game/src/assets.ts` (`ASSET_MANIFEST`); rozmiary rasteryzacji SVG są w `IMAGE_SIZES` w tym samym pliku. Pliki leżą w `apps/game/public/`.

## Styl (obowiązuje wszystkie obrazy)
- Kreskówka pomiędzy South Parkiem a Family Guyem: prosto (nie męczy oczu), ekspresyjnie, z odrobiną realizmu. Szczegóły w sekcji „Układ rigów i arkusz stylu”.
- **Płaskie wypełnienia + gruby ciemny kontur** `#0b0d12`, 6 px w skali pliku (detale 3–5 px), zaokrąglone końce i łączenia. Na każdą powierzchnię jeden jaśniejszy odcień (światło z lewej góry) i jeden ciemniejszy (cień po prawej/dole).
- Miękki cień pod obiektem (elipsa, ok. 28% czerni).
- Paleta: skóra `#f1c27d`/`#ffe0a8`/`#d39a5c`, porcelana `#eef2f5`/`#b9c5d0`, podłoga `#9fb3c8`, mokra `#3d8fd6`, żółta kałuża `#e3c21b`, ściana `#2c3550`; kolory postaci w tabeli rodzajów poniżej.
- Tło przezroczyste we wszystkich sprite'ach (poza `bg_wall` i `bg_floor`, które wypełniają całe pole).

## Obrazy

| Klucz | Plik | Rozmiar / format | Co przedstawia | Użycie w grze i uwagi dla grafika |
|---|---|---|---|---|
| `door` | `assets/door.svg` | 700×1100, SVG | Zamknięte drewnowe drzwi z dwoma płycinami i klamką | Ekran „drzwi zamknięte” nad planszą; skalowane do 560×880 (`DOOR_RECT` w `GameScene`) i „otwierane” skalowaniem w osi X (zawias po lewej, więc lewa krawędź musi być na krawędzi pliku). Placeholder. |
| `hand` | `assets/hand.svg` | 220×220, SVG | Dłoń z palcami do góry (podpowiedź „tapnij”) | Wyświetlana ok. 200×200 na drzwiach, po prawej stronie, na środku wysokości. Przezroczyste tło. Placeholder. |
| `urinal` | `assets/urinal.svg` | 160×280, SVG | Wiszący pisuar z przodu: rura spłukująca, miska, odpływ z kostką | Jeden na slot; skalowany proporcjonalnie do dolnych 65% pola slotu, wyrównany do dołu. Zostaw ok. 10 px marginesu na cień. |
| `floor_wet` | `assets/floor_wet.svg` | 200×60, SVG | Pas podłogi (trapez) z niebieską kałużą wody | Rozciągany do paska pod pisuarem; wskazuje mokrą podłogę (gorsza jakość pisuaru). |
| `floor_pee` | `assets/floor_pee.svg` | 200×60, SVG | Pas podłogi z żółtą kałużą | Jak wyżej; żółty = wyraźnie brudna podłoga. Czysta podłoga nie ma osobnego assetu (rysowana prostokątem). |
| `urinal_oos` | `assets/urinal_oos.svg` | 160×280, SVG | Poszarzały pisuar z przyklejoną żółtą tabliczką z czerwonym krzyżem | Slot nieczynny: rysowany zamiast `urinal`, bez osoby. Skalowany jak `urinal`. |
| `person_late` | `assets/person_late.svg` | 160×420, SVG | Spóźnialski: pomarańczowa koszulka, w biegu (krok, ręka w ruchu), pot i kreski pędu | Mignięcie na slocie po zastosowaniu zapowiedzi „przyjście”; jeden obraz (bez rigu), ten sam kadr co postacie. |
| `cleaner` | `assets/cleaner.svg` | 160×420, SVG | Sprzątacz: zielony kombinezon i czapka, mop w prawej ręce, wiaderko z wodą | Mignięcie na slocie po zastosowaniu zapowiedzi „mop” (podłoga staje się czysta); jeden obraz (bez rigu). |
| `shadow` | `assets/shadow.svg` | 160×280, SVG | Półprzezroczysty ciemny cień kształtu pisuara | Pulsujący znacznik zapowiedzi na slocie; na nim rysowany jest glif rodzaju zdarzenia (`shadowFor`). Placeholder. |
| `gift_box` | `assets/gift_box.svg` | 160×160, SVG | Pudełko-niespodzianka: fioletowe z złotą wstążką i kokardą | Licznik prezentów w grze (obok paska power-upów) i bąbel „wygrany prezent” lecący z planszy do licznika. Placeholder. |
| `bg_wall` | `assets/bg_wall.svg` | 1920×1080, SVG | Ściana toalety: ciemne niebieskoszare kafle, pas turkusowych kafli, winieta | Tło całego ekranu gry (rozciągane do 1920×1080). Niski kontrast, aby nie przeszkadzać planszy; bez przezroczystości. |
| `bg_floor` | `assets/bg_floor.svg` | 1920×380, SVG | Podłoga w perspektywie (szachownica kafli), listwa przypodłogowa u góry | Dolne 380 px ekranu, pod rzędem pisuarów. |
| `hero` | `assets/hero.svg` | 220×420, SVG | Bohater w suchych spodniach: złożony rig `hero_*` w pozie spoczynkowej | Ekran podsumowania („Zsikałeś się!”), skala 0,8, wyrównany do dołu (spód na y=500, `SummaryOverlay`). Ten sam kadr i pozycja co `hero_wet` i co złożony rig. |
| `hero_wet` | `assets/hero_wet.svg` | 220×420, SVG | Ten sam bohater z mokrymi (niebieskimi) spodniami, kroplami i zawstydzoną miną | Płynnie pojawia się na `hero` (600 ms) w animacji zsikania. Dokładnie pokrywa się z `hero`. |
| `hero_body` | `assets/hero_body.svg` | 120×300, SVG | Tułów, nogi i buty (z cieniem pod stopami): bohater | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `hero_head` | `assets/hero_head.svg` | 110×110, SVG | Głowa z twarzą (oczy-kropki, brwi, usta) i fryzurą/czapką: bohater | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `hero_arm` | `assets/hero_arm.svg` | 40×150, SVG | Ręka zwisająca z barku, dłoń na dole; prawa ręka = ten sam obraz odbity: bohater | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `heroPeed_body` | `assets/heroPeed_body.svg` | 120×300, SVG | Tułów bohatera z żółtą mokrą plamą od krocza w dół obu nogawek i kroplami | Część rigu `heroPeed` na ekranie „Zsikałeś się!” (`SummaryOverlay`). Ten sam układ co `hero_body`. |
| `heroPeed_head` | `assets/heroPeed_head.svg` | 110×110, SVG | Głowa bohatera: zaciśnięte oczy, brwi mocno w dół, otwarty grymas, kropla potu | Część rigu `heroPeed`. Ten sam układ co `hero_head`. |
| `heroPeed_arm` | `assets/heroPeed_arm.svg` | 40×150, SVG | Kopia `hero_arm` | Część rigu `heroPeed`. |
| `plain_body` | `assets/plain_body.svg` | 120×300, SVG | Tułów, nogi i buty (z cieniem pod stopami): zwykły (`plain`) | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `plain_head` | `assets/plain_head.svg` | 110×110, SVG | Głowa z twarzą (oczy-kropki, brwi, usta) i fryzurą/czapką: zwykły (`plain`) | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `plain_arm` | `assets/plain_arm.svg` | 40×150, SVG | Ręka zwisająca z barku, dłoń na dole; prawa ręka = ten sam obraz odbity: zwykły (`plain`) | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `smelly_body` | `assets/smelly_body.svg` | 120×300, SVG | Tułów, nogi i buty (z cieniem pod stopami): śmierdziel | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `smelly_head` | `assets/smelly_head.svg` | 110×110, SVG | Głowa z twarzą (oczy-kropki, brwi, usta) i fryzurą/czapką: śmierdziel | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `smelly_arm` | `assets/smelly_arm.svg` | 40×150, SVG | Ręka zwisająca z barku, dłoń na dole; prawa ręka = ten sam obraz odbity: śmierdziel | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `child_body` | `assets/child_body.svg` | 66×165, SVG | Tułów, nogi i buty (z cieniem pod stopami): dziecko | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `child_head` | `assets/child_head.svg` | 60,5×60,5, SVG | Głowa z twarzą (oczy-kropki, brwi, usta) i fryzurą/czapką: dziecko | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `child_arm` | `assets/child_arm.svg` | 22×82,5, SVG | Ręka zwisająca z barku, dłoń na dole; prawa ręka = ten sam obraz odbity: dziecko | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `parent_body` | `assets/parent_body.svg` | 120×300, SVG | Tułów, nogi i buty (z cieniem pod stopami): rodzic | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `parent_head` | `assets/parent_head.svg` | 110×110, SVG | Głowa z twarzą (oczy-kropki, brwi, usta) i fryzurą/czapką: rodzic | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `parent_arm` | `assets/parent_arm.svg` | 40×150, SVG | Ręka zwisająca z barku, dłoń na dole; prawa ręka = ten sam obraz odbity: rodzic | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `shy_body` | `assets/shy_body.svg` | 120×300, SVG | Tułów, nogi i buty (z cieniem pod stopami): nieśmiały | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `shy_head` | `assets/shy_head.svg` | 110×110, SVG | Głowa z twarzą (oczy-kropki, brwi, usta) i fryzurą/czapką: nieśmiały | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `shy_arm` | `assets/shy_arm.svg` | 40×150, SVG | Ręka zwisająca z barku, dłoń na dole; prawa ręka = ten sam obraz odbity: nieśmiały | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `splasher_body` | `assets/splasher_body.svg` | 120×300, SVG | Tułów, nogi i buty (z cieniem pod stopami): chlapacz | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `splasher_head` | `assets/splasher_head.svg` | 110×110, SVG | Głowa z twarzą (oczy-kropki, brwi, usta) i fryzurą/czapką: chlapacz | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |
| `splasher_arm` | `assets/splasher_arm.svg` | 40×150, SVG | Ręka zwisająca z barku, dłoń na dole; prawa ręka = ten sam obraz odbity: chlapacz | Część rigu `CharacterRig` (patrz „Układ rigów i arkusz stylu”). |

Uwaga: slot typu `gap` (pułapka — wygląda na wolny pisuar) nie ma osobnego pliku; jest rysowany w `scene/placeholders.ts` jako zwykły `urinal` z czerwonym symbolem „zakaz”.

## Układ rigów i arkusz stylu (Rig layout and style sheet)

Postacie na planszy to wycinanki (`CharacterRig`): cztery obrazy w jednym kontenerze, rysowane w kolejności **tułów, głowa, lewa ręka, prawa ręka**. Jedynym źródłem rozmiarów i punktów obrotu jest `RIGS` w `apps/game/src/scene/rigData.ts`; `IMAGE_SIZES` części jest liczone z `RIGS`, a test pilnuje, że `viewBox` pliku SVG jest identyczny.

### Ramka postaci i części (dorosły, ramka 160×420)

| Część | Tekstura (w×h) | Punkt obrotu w ramce (x, y) | origin (0..1) | Co musi być w pliku |
|---|---|---|---|---|
| `body` | 120×300 | (80, 420) | (0,5; 1) | Stopy przy dolnej krawędzi; ramiona/barki ok. y=30–50 tekstury (zasłonięte górą rękawów); szyja i kołnierz na górze, pod podbródkiem głowy. |
| `head` | 110×110 | (80, 150) | (0,5; 0,9) | Twarz z uszami; podbródek ok. y=102 tekstury, szyja (punkt obrotu) w (55, 99). Głowa zachodzi na górę tułowia o ok. 40 px, więc szyi nie widać. |
| `armL` | 40×150 | (28, 160) | (0,5; 0,08) | Ręka zwisa prosto w dół: bark (zaokrąglony rękaw) wokół punktu obrotu (20, 12) tekstury, dłoń (rękawica z kciukiem skierowanym do środka ciała, tj. w prawo) na dole. |
| `armR` | (ta sama tekstura `*_arm`) | (132, 160) | (0,5; 0,08) | Ten sam obraz z `flipX`. |

- **Bohater** (`hero_*`): te same rozmiary części, ramka 220×420, wszystkie x przesunięte o +30 (środek w x=110). `hero.svg`/`hero_wet.svg` to dokładnie ten złożony rig w pozie spoczynkowej.
- **Dziecko** (`child_*`): układ dorosłego przeskalowany 0,55 względem dołu środka ramki (tekstury 66×165, 60,5×60,5, 22×82,5). Pliki rysowane w skali dorosłego wewnątrz `<g transform="scale(0.55)">` z grubszym konturem (ok. 10 px), żeby na ekranie kontur był tak samo gruby jak u dorosłych.
- Pozy (`poseFor` w `rigData.ts`): kąty rąk są **dodatnie na zewnątrz** dla obu rąk (0 = zwisa w dół, 150 = nad głową); `CharacterRig` stosuje `angle` do `armL` i `-angle` do `armR` (kopia z `flipX`, a `flipX` nie odbija rotacji). Kąt głowy: dodatni = przechył w prawo; `dy` ujemne = w górę.
- Ręce w pozach obracają się wokół barku (także nad głowę), więc rękaw na górze musi być zaokrąglony i nie może mieć ostrych krawędzi przy punkcie obrotu.

### Zasady rysowania
- Kontur `#0b0d12`, 6 px (cechy twarzy 3,5–5 px), `stroke-linejoin`/`stroke-linecap` = `round`. Najpierw wypełnienie, potem cienie i światła, na końcu kontur, aby cieniowanie nie wychodziło poza obrys.
- Na powierzchnię: kolor bazowy, jeden jaśniejszy (światło z lewej góry) i jeden ciemniejszy (cień z prawej i na dole). Ubranie: 1–2 kształty fałd lub linie zagięć.
- Twarz: oczy-kropki (z małym białym blaskiem), brwi, nos jedną kreską, usta jako główny nośnik emocji. Bez drobnych detali, które znikną przy ~35 px szerokości slotu (18 pisuarów): liczy się sylwetka i kolor.
- Zapachu, much i kropel w ruchu nie rysujemy w plikach postaci: robią to cząsteczki (`BoardFx`).
- Poprawny XML (bez powtórzonych atrybutów w jednym tagu); identyfikatory `clipPath` unikalne w pliku.

### Rodzaje postaci

| Rodzaj | Kolor przewodni | Cechy |
|---|---|---|
| `hero` | pomarańczowa koszulka `#d35400`, ciemne spodnie `#2c3e50` | Brązowy kosmyk, zdecydowane brwi, lekki uśmiech. Wersja mokra: niebieskie spodnie `#3d8fd6`, krople, zawstydzona mina. |
| `plain` | fioletowa koszulka `#6b4fa0` | Neutralna twarz, krótkie brązowe włosy. |
| `smelly` | zielona koszulka `#4f8a2b` | Niechlujny: potargane tłuste włosy, zarost, przymknięte oczy, plamy i postrzępione brzegi koszulki, łata na brązowych spodniach. Bez smug zapachu (robią to cząsteczki). |
| `child` | różowa koszulka `#e84393` z gwiazdą | Mały (0,55), różowa czapka z daszkiem, rumieńce, dżinsy, białe trampki. |
| `parent` | turkusowa koszula `#1f8a8a` | Żółty krawat, białe mankiety i kołnierzyk, wąsy, siwe skronie, pasek z klamrą. |
| `shy` | niebieskoszara bluza z kapturem `#5d6d9a` | Grzywka do brwi, oczy w dół, rumieńce, małe usta; twarz spokojna (gest zasłaniania twarzy robi rig). |
| `splasher` | błękitna koszulka `#16a0d0` | Jasne potargane włosy, szeroki uśmiech, mokre (ciemniejsze) mankiety rękawów i nogawek beżowych spodni, krople. |
| `cleaner` (jeden obraz) | zielony kombinezon `#2e9b6a` | Zielona czapka, szara koszula, mop, wiaderko z wodą. |
| `person_late` (jeden obraz) | pomarańczowa koszulka `#d98a2b` | W biegu: krok, ręka w ruchu, kropla potu, kreski pędu. |

## Dźwięki

Wszystkie obecne pliki to **cisza** (WAV 16-bit mono 8000 Hz) o docelowej długości. Prawdziwy plik zachowuje **klucz, nazwę i (w przybliżeniu) długość**; kod się nie zmienia. Źródło prawdy: `apps/game/src/soundCatalog.ts`.
Kanały: `music` (suwak „Muzyka”), `game` i `ui` (suwak „Efekty”).

| Klucz | Plik | Kanał | Zdarzenie | Długość |
|---|---|---|---|---|
| `music_menu` | `audio/music_menu.ogg` | music | Muzyka menu i samouczka (pętla, bezszwowa) | 30 s |
| `music_game` | `audio/music_game.wav` | music | Muzyka rozgrywki (pętla) | 30 s |
| `music_peed` | `audio/music_peed.wav` | music | Muzyka po zsikaniu (pętla) | 30 s |
| `relief_1`, `relief_2`, `relief_3` | `audio/relief_1_*.wav` | game | Dobry wybór (losowy z 3) | ≤ 1 s |
| `displeasure_1`, `displeasure_2`, `displeasure_3` | `audio/displeasure_1_*.wav` | game | Zły wybór (losowy z 3) | ≈ 1 s |
| `creak_1`, `creak_2`, `creak_3` | `audio/creak_1_*.wav` | game | Otwarcie drzwi (losowy z 3) | ≈ 1 s |
| `peed_sting` | `audio/peed_sting.wav` | game | Zsikanie się: klip niezadowolenia | ≈ 2 s |
| `heart_slow` | `audio/heart_slow.wav` | game | Czas < 5 s: pętla bicia serca | 3 s |
| `heart_fast` | `audio/heart_fast.wav` | game | Czas < 3 s: szybkie serce (pętla) | 5 s |
| `pop` | `audio/pop.wav` | ui | Zmiana ekranu / kontrolka bez koloru | ≈ 0,5 s |
| `btn_green` | `audio/btn_green.wav` | ui | Zielony przycisk | krótki |
| `btn_yellow` | `audio/btn_yellow.wav` | ui | Żółty przycisk | krótki |
| `btn_red` | `audio/btn_red.wav` | ui | Czerwony przycisk | krótki |
| `pick_occupied` | `audio/pick_occupied.wav` | game | Tap w zajęty pisuar | ≈ 0,3 s |
| `shop_denied` | `audio/shop_denied.wav` | ui | Sklep: za mało monet | ≈ 0,5 s |
| `shop_bought` | `audio/shop_bought.wav` | ui | Sklep: zakup | ≈ 0,5 s |
| `pu_none` | `audio/pu_none.wav` | ui | Brak power-upa w ekwipunku | ≈ 0,5 s |
| `pu_used` | `audio/pu_used.wav` | ui | Power-up już użyty na tej planszy | ≈ 0,5 s |
| `pu_hint` | `audio/pu_hint.wav` | game | Użycie podpowiedzi | ≈ 0,5 s |
| `pu_skip` | `audio/pu_skip.wav` | game | Użycie pominięcia | ≈ 0,5 s |
| `pu_pants` | `audio/pu_pants.wav` | game | Użycie nowych spodni | ≈ 0,5 s |
| `pu_freeze` | `audio/pu_freeze.wav` | game | Użycie zamrożenia (I/II/III) | ≈ 0,5 s |
| `pu_freeze_end` | `audio/pu_freeze_end.wav` | game | Koniec zamrożenia | ≈ 0,5 s |
| `pu_plugs` | `audio/pu_plugs.wav` | game | Użycie zatyczek | ≈ 0,5 s |
| `pu_mop` | `audio/pu_mop.wav` | game | Użycie mopa | ≈ 0,5 s |
| `pu_cleaner` | `audio/pu_cleaner.wav` | game | Użycie sprzątacza | ≈ 0,5 s |
| `gift_won` | `audio/gift_won.wav` | game | Wygrany prezent (pudełko leci do licznika) | ≈ 0,5 s |
| `gift_open` | `audio/gift_open.wav` | ui | Otwarcie prezentu (ekran rozpakowania) | ≈ 0,5 s |
| `gift_coins` | `audio/gift_coins.wav` | ui | Prezent: monety | ≈ 0,5 s |
| `gift_powerup` | `audio/gift_powerup.wav` | ui | Prezent: power-up | ≈ 0,7 s |
| `tick` | `audio/tick.wav` | game | Tykanie (nieużywane) | ≈ 0,1 s |

Silnik: `apps/game/src/audioEngine.ts` (crossfade pętli i motywów, wygaszanie, pauza).

## Jak podmienić asset
1. Zachowaj **klucz** i **nazwę pliku** (np. `apps/game/public/assets/urinal.svg`), proporcje i rozmiar bazowy z tabeli — kod dopasowuje obraz do pola, ale proporcje sprite'ów (`urinal`, `person_late`, `cleaner`, `hero*`) są zachowywane. Części rigów muszą mieć `viewBox` równy rozmiarom z `RIGS`.
2. Plik PNG jest dozwolony: zmień wtedy ścieżkę (i rozszerzenie) w `ASSET_MANIFEST` w `apps/game/src/assets.ts` oraz — jeśli to konieczne — ładowanie w `PreloadScene` (`load.svg` → `load.image`). Dla PNG dostarcz plik w 2× rozmiaru bazowego.
3. Dźwięki: WAV, OGG lub MP3 (zmień ścieżkę w manifeście przy innym rozszerzeniu).
4. Skrypt `generate-assets.mjs` generuje już tylko ciche WAV-y — po wprowadzeniu własnych dźwięków nie uruchamiaj go ponownie (lub usuń z niego podmienione pliki). Obrazy edytuje się bezpośrednio w plikach SVG.
5. Uruchom `npm test` — test sprawdza, że pliki z manifestu istnieją, SVG jest poprawny, WAV ma nagłówek, a każdy klucz jest opisany w tym dokumencie.
