# Pomiar wydajności na telefonie

Nakładka diagnostyczna (FPS, czas klatki) jest widoczna **tylko** w buildzie `perf` (APK) albo z `?perf` w URL (przeglądarka). Zwykły build jej nie zawiera.

## Build i instalacja
Wymagania jak w `android-build.md`. Z katalogu głównego repo:

```powershell
npm run apk:perf -w @pisuar/game
```

APK: `apps/game/android/app/build/outputs/apk/debug/app-debug.apk`. Zainstaluj na telefonie (nadpisze zwykły build tego samego pakietu).

W przeglądarce: `npm run dev -w @pisuar/game`, potem `http://localhost:5173/?perf`.

## Co odczytać
Lewy dolny róg, 2 linie:
- `FPS x  avg y ms  worst z ms` — z okna ostatnich ~2 s.
- `WebGL|Canvas  obj N  WxH  dpr D` — renderer, liczba obiektów sceny, rozmiar wyświetlania, `devicePixelRatio`.

Zagraj poziom **Trudny** i zapisz odczyty, gdy na planszy jest ok. 12, ok. 15 i 18 pisuarów (pierwsze sekundy po otwarciu drzwi i w środku poziomu). Przekaż: model telefonu + te liczby.

## Profil (opcjonalnie)
Telefon z włączonym debugowaniem USB, w Chrome na komputerze `chrome://inspect` → Inspect przy aplikacji → zakładka Performance → Record podczas gry na trudnym → Stop. Szukaj długich klatek i dominujących funkcji (Phaser render, `Text`/canvas, rasteryzacja).

## Art pass 1 (wycinanki postaci i BoardFx)

Co się zmieniło i może wpłynąć na FPS:
- Żywe rigi postaci nad wypieczoną planszą: ok. 4 obrazy na każdego lokatora (tułów, głowa, dwie ręce) z animacją idle.
- `BoardFx`: do 40 pulowanych cząsteczek (krople, smród) plus maks. 8 much naraz.
- Kształty `Ellipse` (cząsteczki/efekty).

Co zmierzyć na telefonie (A57): poziom Trudny, 18 pisuarów, dwa razy: normalnie oraz z włączonym „Wyłącz animacje”. Odczyt z nakładki `?perf`/buildu perf.

Budżet: >= 60 FPS (wcześniej ok. 118-120).

Zatwierdzony przez właściciela plan awaryjny (jeszcze NIE zbudowany): tylko jeśli < 60 FPS, przy >= 12 pisuarach wyłączyć muchy i animację rąk dla rigów `plain`, `child`, `parent`, zostawiając w pełni animowane `hero`, `smelly`, `shy`, `splasher`.

| Warunek | FPS | avg ms | worst ms |
|---|---|---|---|
| Trudny, 18 pisuarów, animacje włączone | | | |
| Trudny, 18 pisuarów, „Wyłącz animacje” | | | |

## Art pass 2 (postacie na podłodze, animowane menu, banner „Dobrze”)

Co doszło: tło menu z 10 pisuarami (poziom Trudny z core), do 10 rigów postaci plus `BoardFx`, przyciemnienie; pulowany banner „Dobrze” (bez tworzenia obiektów w trakcie gry). W przeglądarce (`?perf`) menu i gra trzymały ok. 60 FPS (limit vsync).

Do zmierzenia na telefonie (A57):

| Warunek | FPS | avg ms | worst ms |
|---|---|---|---|
| Menu, bezczynne (animacje włączone) | | | |
| Trudny, 18 pisuarów | | | |
