# Pisuar Chooser: pierwsze wydanie w Google Play

## Po co

Główny cel: udostępnić grę przez Google Play. Sukces: gra jest publicznie dostępna w sklepie jako darmowa.

Później, jako osobne projekty z osobnymi opisami: (2) mikrotransakcje w sklepie z monetami, (3) reklamy.

## Cele

- Aplikacja spełnia wymagania techniczne Play i buduje się jako podpisany AAB.
- Para dziecko–rodzic jest zastąpiona parą dorosłych.
- Gotowe są materiały i teksty do strony w sklepie oraz formularzy konsoli.

## Poza zakresem

- Zakupy, reklamy, analityka, serwer.
- iOS (projekt `apps/game/ios`, jeśli istnieje, nie jest rozwijany ani testowany w tym zadaniu).
- Zmiany balansu i mechaniki.

Porażką byłaby: utrata zapisanych postępów przy aktualizacji, wydanie działające w debugu, a psujące się w release, albo klucz podpisu w repozytorium.

## Ograniczenia

- Konto Play jeszcze nie istnieje. Zakłada je właściciel (25 USD jednorazowo, 18+, weryfikacja tożsamości i urządzenia).
- Nowe konto osobiste: test zamknięty, co najmniej 12 testerów zapisanych nieprzerwanie przez 14 dni, potem wniosek o dostęp do produkcji.
- Darmowa aplikacja bez monetyzacji: publicznie widać imię i nazwisko, kraj i e-mail dewelopera.
- Hasła i klucz podpisu tworzy i przechowuje właściciel.

## Rozważone podejścia

| Podejście | Plusy | Minusy |
|---|---|---|
| **A. Capacitor 9 (wybrane)** | API 37, jedna migracja, obsługiwany przez bieżące biblioteki reklam i zakupów | Android 8+ (minSdk 26), świeża wersja, R8 w release wymaga sprawdzenia |
| B. Capacitor 8 | API 36, sprawdzony, Android 7+ | kolejna migracja za jakiś czas |
| C. Capacitor 6 z ręcznie podbitym API | najmniej pracy na start | niewspierane połączenie |

Właściciel wybrał A.

## Ustalenia

### 1. Capacitor 6 → 9

- Migracja po kolei według oficjalnych przewodników (6→7→8→9): https://capacitorjs.com/docs/updating/9-0 i wcześniejsze.
- Według przewodnika 9.0: Node 24+, Android Studio 2026.1.4+, minSdk 26, compile/target SDK 37. Lokalnie jest Node 24 i Android Studio 2026.2.
- Aktualizacji wymagają też `@capacitor/app`, `@capacitor/preferences`, `@capacitor/cli`, Gradle i AGP.
- Po migracji sprawdzić na telefonie: start, poziomą orientację i pełny ekran, ekran startowy, przycisk „wstecz”, pauzę po zminimalizowaniu, dźwięk, zapis i odczyt postępów. Aktualizację sprawdzić tak: build Capacitor 6 z nowym identyfikatorem, na niego build Capacitor 9, postępy zostają.

### 2. Identyfikator i wersja

- Identyfikator: `io.github.przemekkojs.pisuarchooser` (decyzja właściciela). Zmienić w `capacitor.config.ts`, `build.gradle` (`namespace`, `applicationId`), pakiecie `MainActivity` i `strings.xml`.
- Nowy identyfikator to dla Androida nowa aplikacja: obecna instalacja testowa i jej zapis nie przejdą na nią. Dopuszczalne, bo gra nie była wydana (moje założenie).
- Nazwa: „Pisuar Chooser”. `versionName` 1.0, `versionCode` 1, rosnący z każdym wgraniem.

### 3. Podpis i budowanie

- Klucz przesyłania (upload key) poza repozytorium, z kopią zapasową. Google przechowuje klucz aplikacji (Play App Signing).
- Ścieżka i hasła w pliku ignorowanym przez git; w repozytorium jest tylko przykład.
- Jedno polecenie buduje podpisany AAB. Bez pliku z kluczem budowanie debug nadal działa.
- R8 włączone w release zgodnie z przewodnikiem; wydanie release przetestowane na telefonie.

### 4. Para dorosłych

- Zamiast dziecka i rodzica: dwóch gadających kumpli (moja propozycja motywu). Nie wolno stawać obok żadnego z nich.
- Układ (dwie osoby z przerwą), wagi, kary i szanse pojawiania się bez zmian.
- Obie postacie mają wzrost dorosłego, twarze i głowy zwrócone ku sobie.
- Nowe grafiki rigu w stylu z `assets/ASSETS.md`, bez elementów dziecięcych.
- Identyfikatory `child`/`parent` w kodzie i nazwach plików zmienić na neutralne, żeby w paczce nie zostały zasoby dziecka.
- Teksty (propozycja): tytuł „Kumple” / „Buddies”; zasada „Nie przeszkadzaj w rozmowie.” / „Don't interrupt their chat.”
- Zmienić też samouczek i `assets/ASSETS.md`.

### 5. Sklep i formularze

- Grafiki: ikona 512×512 (`apps/game/icon/icon-512.png`), grafika 1024×500, co najmniej 4 poziome zrzuty z gry po zmianie postaci.
- Krótki i pełny opis po polsku i angielsku.
- Polityka prywatności po polsku i angielsku pod publicznym adresem, domyślnie GitHub Pages (moja decyzja). Treść: gra nie zbiera ani nie wysyła danych, postępy zapisuje na urządzeniu. Przed publikacją potwierdzić to w kodzie i manifeście scalonym (uprawnienia, kopia zapasowa Androida).
- Deklaracja o danych: brak zbierania i udostępniania. Ankieta treści: szczerze, z humorem toaletowym.
- Grupa docelowa: od 13 lat (moja propozycja), bez kierowania do dzieci.
- Wszystko w `docs/store/`, gotowe do wklejenia.

### 6. Po stronie właściciela

Instrukcja krok po kroku w `docs/store/`: założenie konta, utworzenie klucza, pierwsze wgranie, test zamknięty, zebranie testerów (warto więcej niż 12), wniosek o produkcję.

## Gotowe, gdy

- Testy i sprawdzanie typów przechodzą.
- Podpisany AAB się buduje, a wersja release działa na telefonie.
- W grze, samouczku i paczce nie ma dziecka.
- Materiały i instrukcja są w `docs/store/`.

Sama publikacja (konto, 14 dni testów, przegląd Google) zależy od właściciela i Google i nie jest częścią implementacji.

## Zostawione wykonawcy

Nazwy nowych identyfikatorów, wygląd kumpli w ramach stylu, układ skryptów budowania, sposób wystawienia polityki prywatności.

## Uwaga na krok 2

Biblioteka zakupów RevenueCat wymaga `launchMode` `standard` lub `singleTop`; dziś jest `singleTask`. Do rozstrzygnięcia w opisie mikrotransakcji.
