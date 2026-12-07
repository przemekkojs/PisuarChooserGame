# Pomiar wydajności na telefonie (projekt, mały)

Data: 2026-12-07. Pierwszy z trzech osobnych projektów z jednej prośby (kolejność: wydajność → grafika docelowa → samouczek).

## Cel i powód
Na telefonie gra zauważalnie „przymula” od ok. 15 pisuarów (poziom trudny, do 18). Gracz testował wyłącznie na telefonie (APK). Rdzeń (`packages/core`) jest tani (koszt dla ≤18 slotów), więc podejrzewane jest rysowanie sceny Phasera. Bez pomiaru zgadywalibyśmy.

## Cele / nie-cele / anty-cele
- **Cel:** móc zmierzyć FPS i czas klatki na telefonie na trudnym poziomie i na tej podstawie wskazać wąskie gardło.
- **Nie-cele:** optymalizacja „na ślepo”, atlasy, pule obiektów, grafika docelowa, cząsteczki (to kolejne projekty).
- **Anty-cele:** licznik widoczny dla graczy w wydaniu; sam licznik zauważalnie spowalniający grę (zafałszowałby pomiar).

## Podejścia (rozważone)
1. **Najpierw pomiar, potem celowane poprawki — WYBRANE (wybór gracza).**
2. Poprawki na ślepo (niższa rozdzielczość, jedna tekstura planszy, mniej tekstów) — odrzucone: ryzyko, że nie trafią w przyczynę.
3. Przebudowa pod grafikę docelową (atlas, pule, budżet cząsteczek) — odrzucone na teraz: miesza dwa projekty; budżet wydajności przejmie projekt grafiki.

## Projekt
- Nakładka diagnostyczna w `apps/game` (scena lub obiekt w `GameScene`), pokazująca: średni i najgorszy czas klatki (ostatnie ~2 s), FPS, liczbę obiektów na scenie, typ renderera (WebGL/Canvas), rozdzielczość płótna i `devicePixelRatio`.
- Włączana tylko w buildzie debug / flagą (np. `?perf` w URL lub stała w `constants`); w wydaniu wyłączona i niewidoczna. Decyzja budowniczego: tryb włączania — flaga, bo APK debug budowany jest tym samym `npm run apk`.
- Prosta, tania implementacja: jeden obiekt tekstowy odświeżany co ~500 ms; dane z `game.loop` Phasera.
- Dodatkowo instrukcja w `docs/progress/` jak podpiąć telefon do `chrome://inspect` i zrobić profil.
- Wyniki przekazuje gracz; na ich podstawie powstaje osobna, mała lista poprawek (nowy cykl projekt → plan).

## Zostawione budowniczemu
Dokładny wygląd nakładki, nazwy flag, miejsce w kodzie.
