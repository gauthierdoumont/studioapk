#!/usr/bin/env bash
# Essais sur l'Android virtuel + captures d'écran — Créé par Gauthier Doumont
set -o pipefail
adb install -r -g app/build/outputs/apk/debug/app-debug.apk
adb install -r -g app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb logcat -c
adb shell am instrument -w -r be.gauthierdoumont.studio.test/androidx.test.runner.AndroidJUnitRunner | tee essais.txt
mkdir -p photos && adb pull /sdcard/Android/data/be.gauthierdoumont.studio/files/. photos/ || true
# Petites copies dans le journal, pour contrôler l'affichage sans télécharger d'archive
for f in photos/*.png; do [ -f "$f" ] && echo "PHOTO $(basename "$f" .png) $(convert "$f" -resize 400x -quality 60 jpg:- | base64 -w0)"; done
if ! grep -q '^OK (' essais.txt; then
  echo '--- journal de l’appli'; adb logcat -d | grep -E 'AndroidRuntime|ExoPlayer|MediaSession|chromium|Studio' | tail -150
  exit 1
fi
