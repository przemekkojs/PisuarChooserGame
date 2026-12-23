@echo off
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
call npm run apk -w @pisuar/game
adb devices
adb install -r apps\game\android\app\build\outputs\apk\debug\app-debug.apk