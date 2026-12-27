#!/usr/bin/env bash
# Fails unless what `npm run update:*` would publish is committed, passes the checks and has the native
# fingerprint of the installed build (docs/release/ota.md).
#   scripts/release-check.sh <build-id> <preview|production>
set -euo pipefail

fail() {
  echo "release-check: $1" >&2
  exit 1
}

[[ $# -eq 2 ]] || fail "usage: scripts/release-check.sh <build-id> <preview|production>"
build_id=$1
environment=$2
[[ $environment == preview || $environment == production ]] ||
  fail "the environment is preview or production, not '$environment'"

cd "$(git rev-parse --show-toplevel)"
changes=$(git status --porcelain --untracked-files=normal)
[[ -z $changes ]] || fail "the working tree is not clean, commit first:"$'\n'"$changes"

npm run typecheck
npm run lint
npm test

compared=$(npx eas-cli fingerprint:compare --build-id "$build_id" --environment "$environment" --non-interactive --json)
# fingerprint:compare exits with 0 on a mismatch too, and prints notes before the JSON: compare the hashes.
node -e '
  const output = require("node:fs").readFileSync(0, "utf8");
  const { fingerprint1, fingerprint2 } = JSON.parse(output.slice(output.search(/^\{/m)));
  process.exit(fingerprint1.hash && fingerprint1.hash === fingerprint2.hash ? 0 : 1);
' <<<"$compared" ||
  fail "the fingerprint differs from build $build_id: an update would not reach it. Build a new APK, or see the difference with: npx eas-cli fingerprint:compare --build-id $build_id --environment $environment"

echo "release-check: passed, publish with npm run update:$environment"
