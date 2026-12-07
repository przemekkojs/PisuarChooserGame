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
