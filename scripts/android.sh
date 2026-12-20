#!/bin/sh
# Sanal Android telefonu (Sayfa_Pixel) açar, uygulamayı derleyip kurar ve başlatır. Android Studio gerekmez.
# Hesap sunucusuyla denemek için: VITE_API_URL=http://localhost:8787 npm run android:run
set -e
cd "$(dirname "$0")/.."
export JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 21)}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
ADB="$ANDROID_HOME/platform-tools/adb"
if ! "$ADB" devices | grep -q "device$"; then
  nohup "$ANDROID_HOME/emulator/emulator" -avd Sayfa_Pixel -no-boot-anim -no-metrics >/dev/null 2>&1 &
fi
"$ADB" wait-for-device
until [ "$("$ADB" shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 2; done
npm run build
npx cap sync android
(cd android && ./gradlew assembleDebug --console=plain -q)
"$ADB" reverse tcp:8787 tcp:8787
"$ADB" install -r android/app/build/outputs/apk/debug/app-debug.apk
"$ADB" shell am start -n com.sayfadefteri.app/.MainActivity
