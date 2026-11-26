#!/bin/bash
# Build the web bundle, sync it into the Android project, build a debug APK,
# and install + launch it on the connected device.
set -euo pipefail
cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export JAVA_HOME="${JAVA_HOME_21:-/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home}"
ADB="$ANDROID_HOME/platform-tools/adb"

npm run build
npx cap sync android
(cd android && ./gradlew assembleDebug --no-daemon -q)
APK=android/app/build/outputs/apk/debug/app-debug.apk
"$ADB" install -r "$APK"
"$ADB" shell monkey -p com.ddooby.slayer -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
echo "installed: $APK"
