#!/usr/bin/env bash
set -euo pipefail
platform=$1
target=$2
out="$GITHUB_WORKSPACE/evidence"
mkdir -p "$out" e2e-shots/aarti-expansion
python3 ../qa/retry.py
case "$SHARD" in
  0) printf '%s\n' current-valmiki > "$out/plan.txt" ;;
  1) printf '%s\n' current-granth > "$out/plan.txt" ;;
  2) printf '%s\n' current-manas search-smoke > "$out/plan.txt" ;;
  3) printf '%s\n' current-jump current-resume > "$out/plan.txt" ;;
esac
echo "$APP_HEAD" > "$out/tested-sha.txt"
cat "$out/plan.txt"
if [[ "$platform" == android ]]; then
  adb install "$GITHUB_WORKSPACE/fixture/test.apk"
  if ((SHARD < 4)); then
    adb shell cmd connectivity airplane-mode enable
    adb shell svc wifi disable
    adb shell svc data disable
    adb shell settings get global airplane_mode_on | tr -d '\r' | grep -x 1
    echo "Airplane mode enabled before first launch" > "$out/offline.txt"
  fi
  adb shell wm size 1080x1920
  adb shell wm density 440
  adb shell am start -W -n com.prashantsharma.vedansh/.MainActivity
  sleep 10
  adb exec-out screencap -p > "$out/startup.png"
  adb shell pidof com.prashantsharma.vedansh || { adb logcat -b crash -d | tail -50; exit 1; }
fi
fail=0
while read -r flow; do
  mkdir -p "$out/$flow"
  args=(-e "PLATFORM=$platform" -e READING_SIZE=Standard -e LANGUAGE=English)
  if [[ "$flow" == occasion-native-matrix ]]; then
    args+=(-e LANGUAGE_NAME=English -e OCCASION_DATE=2026-10-20 -e 'EXPECTED_CLOCK=.*13:59.*14:44.*' -e CASE_ID=shastra -e FOCUSED=true)
  fi
  limit=900000
  if [[ "$flow" == kids-stories-durga-full-sequence ]]; then limit=5400000; fi
  echo "Starting $flow $(date -u)"
  report="$out/$flow/result.xml"
  code=0
  node scripts/run-native-diagnostic.cjs --timeout-ms "$limit" maestro --device "$target" test --config .maestro/config.yaml \
      --format junit --output "$report" --test-output-dir "$out/$flow" "${args[@]}" ".maestro/$flow.yaml" \
      > "$out/$flow/result.log" 2>&1 || code=$?
  if [[ $code == 0 && -s "$report" ]] && grep -q 'failures="0"' "$report"; then
    echo "PASS $flow" | tee -a "$out/verdict.txt"
  else
    echo "FAIL $flow ($code)" | tee -a "$out/verdict.txt"
    tail -12 "$out/$flow/result.log" | cut -c1-240
    fail=1
  fi
  if [[ "$platform" == android ]]; then
    adb logcat -b crash -d | tail -80 > "$out/$flow/crash.log" || true
  fi
  # Keep explicit screenshots, never the raw Maestro view tree or debug archive.
  find "$out/$flow" -type f ! -name '*.png' ! -name 'result.xml' ! -name 'result.log' ! -name 'crash.log' -delete
  cp -R e2e-shots "$out/$flow/" || true
  find e2e-shots -name '*.png' -delete
done < "$out/plan.txt"
exit "$fail"
