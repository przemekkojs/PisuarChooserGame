# Budowanie wersji Android (Capacitor 9)

Wydanie do Google Play krok po kroku: [`docs/store/owner-guide.md`](../store/owner-guide.md).

## Stan
- Capacitor 9, AGP 9.4.1, Gradle 9.8.2, `minSdk` 26, `compileSdk`/`targetSdk` 37.
- Identyfikator aplikacji: `io.github.przemekkojs.pisuarchooser`.
- Buildy debug i release przechodzą. **Na telefonie jeszcze nie sprawdzone.**

## Wymagania
- Node 24 (`npm install` w katalogu głównym repo).
- Java z Android Studio (2026.1.4 lub nowsze): `JAVA_HOME` = `C:\Program Files\Android\Android Studio\jbr`. JDK 17 nie wystarcza.
- `ANDROID_HOME` = `%LOCALAPPDATA%\Android\Sdk`.

## Polecenia (PowerShell, z katalogu głównego repo)
```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
npm run apk -w @pisuar/game   # debug APK
npm run aab -w @pisuar/game   # podpisany AAB, wymaga apps/game/android/keystore.properties
```
`install.bat` buduje debug APK i instaluje go na podłączonym telefonie.

## Avast (skanowanie HTTPS)
Gdy Gradle musi coś pobrać i kończy się błędem `PKIX path building failed`: Avast podmienia certyfikaty TLS, a Java mu nie ufa. Obejście bez zmian w systemie (kopia `cacerts` z certyfikatem Avasta):
```powershell
$dir = "$env:USERPROFILE\.android-build"; New-Item -ItemType Directory -Force $dir | Out-Null
$c = Get-ChildItem Cert:\CurrentUser\Root | Where-Object { $_.Subject -like '*Avast Web/Mail Shield Root*' } | Select-Object -First 1
Export-Certificate -Cert $c -FilePath "$dir\avast-root.cer" -Type CERT | Out-Null
Copy-Item "$env:JAVA_HOME\lib\security\cacerts" "$dir\cacerts-avast.jks"
& "$env:JAVA_HOME\bin\keytool.exe" -importcert -noprompt -alias avast-web-shield-root -file "$dir\avast-root.cer" -keystore "$dir\cacerts-avast.jks" -storepass changeit
# w każdej sesji przed budowaniem:
$env:JAVA_TOOL_OPTIONS = "-Djavax.net.ssl.trustStore=$dir\cacerts-avast.jks -Djavax.net.ssl.trustStorePassword=changeit"
```
Alternatywa: wyłączyć w Avaście skanowanie HTTPS. Po aktualizacji Android Studio trzeba odtworzyć kopię `cacerts`.
