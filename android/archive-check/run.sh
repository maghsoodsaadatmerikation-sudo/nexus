#!/usr/bin/env bash
set -euo pipefail
live_commit=0a19fc2a2e4f184d908cbbaa6c329b21fc56ebb2
previous_commit=d9509fb3a2d4f9b7095197eea420661f2525f957
root=$(mktemp -d)
server=
cleanup() {
  if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true; fi
  adb reverse --remove tcp:18765 || true
  rm -rf "$root"
}
trap cleanup EXIT
for revision in "$live_commit" "$previous_commit"; do
  git fetch --depth=1 origin "$revision"
  mkdir "$root/$revision"
  git archive "$revision" public/studio | tar -x -C "$root/$revision"
done
mkdir "$root/site"
python3 -m http.server 18765 --directory "$root/site" --bind 127.0.0.1 >"$root/http.log" 2>&1 &
server=$!
adb reverse tcp:18765 tcp:18765
package=com.merikation.nexus.studio.debug.test
adb install android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
for phase in live candidate reopen rollback restored; do
  adb shell am force-stop "$package"
  source_dir=public/studio
  case "$phase" in
    live) source_dir="$root/$live_commit/public/studio" ;;
    rollback) source_dir="$root/$previous_commit/public/studio" ;;
  esac
  # Remove assets from the prior phase but retain the WebView profile.
  find "$root/site" -mindepth 1 -delete
  echo "Archive phase $phase, HTML $(sha256sum "$source_dir/index.html" | cut -d' ' -f1)"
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
