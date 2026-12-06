#!/usr/bin/env bash
# Read-only LIM-1 forensics: recompute the declared source-tree digest at known Git refs.
set -euo pipefail

: "${DEPLOYED_COMMIT:?}" "${OBSERVED_RUNTIME_DIGEST:?}"
[[ "$DEPLOYED_COMMIT" =~ ^[0-9a-f]{40}$ ]]
[[ "$OBSERVED_RUNTIME_DIGEST" =~ ^[0-9a-f]{64}$ ]]
git cat-file -e "${DEPLOYED_COMMIT}^{commit}"

ROOT="$(git rev-parse --show-toplevel)"
TMP="$(mktemp -d)"
cleanup() {
  git -C "$ROOT" worktree remove --force "$TMP/deployed" >/dev/null 2>&1 || true
  git -C "$ROOT" worktree remove --force "$TMP/main" >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

MAIN_REF="${MAIN_REF:-origin/main}"
git cat-file -e "${MAIN_REF}^{commit}"
git -C "$ROOT" worktree add --quiet --detach "$TMP/deployed" "$DEPLOYED_COMMIT"
git -C "$ROOT" worktree add --quiet --detach "$TMP/main" "$MAIN_REF"

DEPLOYED_DIGEST="$(cd "$TMP/deployed" && bash scripts/source-tree-digest.sh)"
MAIN_DIGEST="$(cd "$TMP/main" && bash scripts/source-tree-digest.sh)"

MATCH=NEITHER
if [[ "$OBSERVED_RUNTIME_DIGEST" == "$DEPLOYED_DIGEST" ]]; then
  MATCH=DEPLOYED_COMMIT
elif [[ "$OBSERVED_RUNTIME_DIGEST" == "$MAIN_DIGEST" ]]; then
  MATCH=MAIN_REF
fi

printf 'LIM-1 read-only source-tree digest forensics\n'
printf 'deployed_commit=%s\n' "$DEPLOYED_COMMIT"
printf 'deployed_commit_digest=%s\n' "$DEPLOYED_DIGEST"
printf 'main_ref=%s\n' "$MAIN_REF"
printf 'main_ref_digest=%s\n' "$MAIN_DIGEST"
printf 'observed_runtime_digest=%s\n' "$OBSERVED_RUNTIME_DIGEST"
printf 'observed_digest_matches=%s\n' "$MATCH"
printf 'production_mutation=false\n'
printf 'deployment=false\n'
printf 'rollback=false\n'
printf 'authority_change=false\n'

if [[ "$MATCH" == "NEITHER" ]]; then
  printf 'result=UNRESOLVED\n' >&2
  exit 2
fi
printf 'result=SOURCE_IDENTITY_MATCHED\n'
