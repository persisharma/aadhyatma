#!/usr/bin/env bash
set -euo pipefail
out="$GITHUB_WORKSPACE/evidence"
mkdir -p "$out" e2e-shots
cp ../qa/qa-*.yaml .maestro/
adb shell wm size 1080x1920
adb shell wm density 440
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
adb shell svc data disable
adb shell settings get global airplane_mode_on | tr -d '\r' | grep -x 1
fail=0
for app in main protected; do
  adb install "$GITHUB_WORKSPACE/$app.apk"
  adb shell am start -W -n com.prashantsharma.vedansh/.MainActivity
  sleep 10
  adb exec-out screencap -p > "$out/$app-initial.png"
  for flow in qa-reader qa-search; do
    dir="$out/$app-$flow"
    mkdir -p "$dir"
    code=0
    node scripts/run-native-diagnostic.cjs --timeout-ms 570000 maestro --device emulator-5554 test --config .maestro/config.yaml --format junit --output "$dir/result.xml" --test-output-dir "$dir" ".maestro/$flow.yaml" > "$dir/result.log" 2>&1 || code=$?
    tail -10 "$dir/result.log"
    if ((code!=0)); then fail=1; fi
    adb exec-out screencap -p > "$dir/final.png"
  done
  adb uninstall com.prashantsharma.vedansh
done
exit "$fail"
