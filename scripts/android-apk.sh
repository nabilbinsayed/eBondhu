#!/usr/bin/env bash
# Build a small release APK for arm64 phones, sign it with the local debug key,
# and install it if a phone is plugged in. Usage: npm run apk
set -euo pipefail
: "${ANDROID_HOME:?Set ANDROID_HOME (see README)}"
npm run tauri android build -- --apk --target aarch64
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
OUT=src-tauri/gen/android/app/build/outputs/apk/universal/release
"$BT/zipalign" -f -p 4 "$OUT/app-universal-release-unsigned.apk" "$OUT/aligned.apk"
"$BT/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android \
  --ks-key-alias androiddebugkey --out "$OUT/eBondhu.apk" "$OUT/aligned.apk" 2>/dev/null
rm -f "$OUT/aligned.apk" "$OUT/eBondhu.apk.idsig"
ls -lh "$OUT/eBondhu.apk"
if "$ANDROID_HOME/platform-tools/adb" get-state >/dev/null 2>&1; then
  "$ANDROID_HOME/platform-tools/adb" install -r "$OUT/eBondhu.apk"
fi
