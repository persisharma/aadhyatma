#!/usr/bin/env bash
set -euo pipefail
out="$GITHUB_WORKSPACE/evidence"
mkdir -p "$out" e2e-shots
adb install android/app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8084 tcp:8081
export VEDANSH_DARSHAN_E2E=1
# The night preview runs with an advancing, device-local clock override in a
# disposable Metro checkout. No production date changes or shipped assets.
cat > preview-clock.js <<'JS'
if (__DEV__) {
  const RealDate = Date;
  const delta = RealDate.parse('2026-10-19T20:00:00+05:30') - RealDate.now();
  global.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [RealDate.now()+delta])); }
    static now() { return RealDate.now()+delta; }
  };
}
JS
sed -i '1i import "./preview-clock";' index.ts
trap 'kill "$server" || true; git restore index.ts; rm -f preview-clock.js' EXIT
EXPO_OFFLINE=1 node_modules/.bin/expo start --localhost --port 8081 > "$RUNNER_TEMP/metro.log" 2>&1 &
server=$!
for i in $(seq 1 60); do
  if ! kill -0 "$server" 2>/dev/null; then tail -22 "$RUNNER_TEMP/metro.log"; exit 1; fi
  if curl -fsS http://localhost:8081/status | grep -q 'running'; then break; fi
  sleep 2
done
curl -fsS --max-time 250 'http://localhost:8081/index.bundle?platform=android&dev=true&minify=false' -o /dev/null
bad=0
for flow in darshan-story-error brand-launch panchang-night-horizon-capture; do
  dir="$out/$flow"
  mkdir -p "$dir"
  code=0
  node scripts/run-native-diagnostic.cjs --timeout-ms 600000 maestro --device emulator-5554 test --config .maestro/config.yaml \
    --format junit --output "$dir/result.xml" --test-output-dir "$dir" \
    -e METRO_PORT=8081 -e PREVIEW_DATE=2026-10-19 -e RESET_DATE=2026-10-18 -e EXPECTED_STATE=above -e SCREENSHOT=moon-above \
    ".maestro/$flow.yaml" > "$dir/result.log" 2>&1 || code=$?
  tail -10 "$dir/result.log"
  if ((code!=0)); then bad=1; fi
  adb exec-out screencap -p > "$dir/final.png"
done
exit "$bad"
