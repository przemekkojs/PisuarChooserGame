# Wydajność renderu planszy (projekt, mały)

Data: 2026-12-07. Kontynuacja `2026-12-07-perf-measurement-design.md`.

## Pomiar (Samsung Galaxy A57 5G, ekran 120 Hz, poziom Trudny)
Drzwi ~120 FPS; plansza statyczna 14 pisuarów ~70 FPS, 18 pisuarów ~65 FPS; spadek do 45–50 FPS podczas zapowiedzi (cień) nowej postaci. Koszt prawie nie zależy od liczby pisuarów → winne jest sposób rysowania, nie skala.

## Cel / nie-cele
- **Cel:** stabilne ok. 60 FPS na tym telefonie na Trudnym, także podczas zapowiedzi. Wynik potwierdza pomiar gracza licznikiem `perf`.
- **Nie-cele (decyzja gracza: 60 FPS wystarcza):** niższa rozdzielczość renderu, atlas tekstur, pula obiektów, dążenie do 120 FPS, zmiany w `packages/core`.
- **Anty-cele:** zmiana wyglądu planszy; zdarzenia dynamiczne dalej przebudowują planszę i widać zmianę; plansza nadal ukryta za drzwiami i na pauzie.

## Przyczyny (z kodu)
1. `buildBoard`/`drawSlot`: paski podłogi i znak zakazu rysowane przez `Graphics`, które Phaser w WebGL przetwarza od nowa w każdej klatce, plus ok. 50 osobnych obrazków.
2. `addMarker`: nowy `Text` z obwódką przy każdej zapowiedzi = nowa tekstura canvas wysyłana na GPU w trakcie gry.

## Podejścia
- **A. Wypiec planszę do jednej `RenderTexture` + gotowe teksty markerów — WYBRANE (wybór gracza).**
- B. Tylko wymiana pasków `Graphics` na obrazki — odrzucone: zostawia ok. 50 obiektów w klatce.
- C. Niższa rozdzielczość / atlas / pula — odrzucone (poza zakresem, zob. nie-cele).

## Projekt
- `GameScene.buildBoard` składa slot po slocie jak dziś w kontenerze `board`, następnie rysuje go (`draw`) do pola `boardTex: RenderTexture` rozmiaru sceny (po uprzednim `clear()`), a kontener `board` zostaje niewidoczny. `setBoardVisible` przełącza widoczność `boardTex` (i `markerLayer`), nie kontenera. Kontener służy tylko jako bufor budowy; po wypieczeniu jego dzieci mogą zostać zniszczone.
- Markery: przy `create()` powstaje pula obiektów `Text` ze znakami zapowiedzi (po 2 na rodzaj `mop`/`arrive`/`leave`, bo od poz. 30 mogą być dwa zdarzenia naraz), stałej wielkości; `addMarker` pobiera wolny, ustawia pozycję i `setScale` do wielkości pisuaru, `removeMarker` zwalnia. Żadnego `new Text` w trakcie gry.
- Weryfikacja: w przeglądarce z `?perf` (liczba obiektów, FPS) i pomiar gracza na A57. Logika Phasera nie ma testów jednostkowych w tym projekcie; czysta logika (np. wybór wolnego slotu puli) może dostać test.

## Zostawione budowniczemu
Czy `draw` ukrytego kontenera wymaga chwilowego `setVisible(true)` (zależnie od wersji Phasera); dokładna struktura puli.
