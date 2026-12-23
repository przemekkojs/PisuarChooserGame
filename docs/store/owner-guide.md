# Wydanie w Google Play: co zostało po Twojej stronie

## 0. Najpierw sprawdź grę na telefonie
Nie było podłączonego urządzenia, więc tego jeszcze nikt nie zrobił. Uruchom `install.bat` z podłączonym telefonem (Android 8 lub nowszy) i sprawdź: start i ekran powitalny, poziomy pełny ekran, nic nie chowa się pod wycięciem ani paskami, przycisk „wstecz”, pauza po zminimalizowaniu, dźwięk, zapis postępów po ponownym uruchomieniu.

Test aktualizacji: odinstaluj grę, zainstaluj `.superpowers/baseline-cap6.apk` (stary Capacitor, nowy identyfikator), zagraj rundę, potem uruchom `install.bat`. Monety, rekord i ustawienia powinny zostać.

## 1. Konto
https://play.google.com/console/signup — 25 USD jednorazowo, 18+, weryfikacja tożsamości, e-maila, telefonu i urządzenia z Androidem (aplikacja Play Console).

## 2. Polityka prywatności
1. W `docs/privacy/index.html` zamień oba `{{CONTACT_EMAIL}}` na adres, który może być publiczny.
2. Wypchnij zmiany na `main`.
3. GitHub → Settings → Pages → Deploy from a branch → `main`, folder `/docs`.
4. Sprawdź, że https://przemekkojs.github.io/PisuarChooserGame/privacy/ się otwiera.

Na stronie pojawi się tylko `privacy/`; resztę folderu `docs` wyklucza `docs/_config.yml`. Sprawdź po włączeniu, że https://przemekkojs.github.io/PisuarChooserGame/store/owner-guide.html zwraca błąd 404. W samym publicznym repozytorium te pliki nadal są widoczne.

## 3. Klucz przesyłania (raz)
Utwórz go poza repozytorium. Hasło wymyśl sam i zapisz w menedżerze haseł.

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore "$HOME\pisuar-upload.jks" -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Zrób kopię zapasową pliku `.jks`. Skopiuj `apps/game/android/keystore.properties.example` jako `keystore.properties` i uzupełnij (w ścieżce ukośniki `/`).

## 4. Budowanie pakietu

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
```

```powershell
npm run aab -w @pisuar/game
```

Wynik: `apps/game/android/app/build/outputs/bundle/release/app-release.aab`.

### Sprawdź wersję release na telefonie (przed wgraniem)
Wydanie jest zmniejszane przez R8, więc może psuć się tam, gdzie debug działa. Po `npm run aab`:

```powershell
cd apps/game/android; .\gradlew.bat assembleRelease
```

Odinstaluj wersję debug (inny podpis; zapis zniknie) i zainstaluj `apps/game/android/app/build/outputs/apk/release/app-release.apk`. Sprawdź: zapis postępów po ponownym uruchomieniu, przycisk „wstecz”, pauzę po zminimalizowaniu, dźwięk i pełny ekran (także przy nawigacji gestami i trzema przyciskami).

Jeśli Gradle zgłosi `PKIX path building failed`, Avast przechwytuje HTTPS. Obejście opisuje `docs/progress/android-build.md`.

## 5. Konsola
1. Utwórz aplikację (Pisuar Chooser, gra, darmowa), zostaw włączone Play App Signing.
2. Wypełnij formularze z `console-forms.md` i wklej teksty z `listing-pl.md` i `listing-en.md`.
3. Testy → test zamknięty: wgraj AAB, dodaj testerów (lepiej 15–20 niż równo 12), wyślij im link do zapisania się.
4. Po 14 dniach z co najmniej 12 zapisanymi bez przerwy złóż wniosek o dostęp do produkcji.
5. Wydaj produkcję.

Przed każdym kolejnym wgraniem zwiększ `versionCode` w `apps/game/android/app/build.gradle`.
