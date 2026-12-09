#!/usr/bin/env bash
set -euo pipefail
live_commit=669fea000732e2e33e94776b085d08c462eefaa1
root=$(mktemp -d)
server=
cleanup() {
  if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true; fi
  adb reverse --remove tcp:18765 || true
  rm -rf "$root"
}
trap cleanup EXIT
git fetch --depth=1 origin "$live_commit"
git archive "$live_commit" public/studio | tar -x -C "$root"
mkdir "$root/site"
python3 -m http.server 18765 --directory "$root/site" --bind 127.0.0.1 >"$root/http.log" 2>&1 &
server=$!
adb reverse tcp:18765 tcp:18765
package=com.merikation.nexus.studio.debug.test
adb install android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
for phase in live candidate reopen; do
  adb shell am force-stop "$package"
  source_dir=public/studio
  if [[ "$phase" == live ]]; then source_dir="$root/public/studio"; fi
  cp -R "$source_dir/." "$root/site/"
  sed "s/<meta charset/<html data-phase=\"$phase\"><meta charset/" android/archive-check/test.html > "$root/site/test.html"
  adb logcat -c
  adb shell am start -W -n "$package/com.merikation.nexus.studio.ArchiveTestActivity"
  for i in {1..60}; do
    result=$(adb logcat -d -s NexusArchive:I '*:S')
    if [[ "$result" == *ARCHIVE_FAIL_* ]]; then echo "$result"; exit 1; fi
    if [[ "$result" == *"ARCHIVE_PASS_$phase"* ]]; then break; fi
    sleep 1
  done
  echo "$result" | grep -F "ARCHIVE_PASS_$phase"
done
