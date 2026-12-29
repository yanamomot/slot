#!/usr/bin/env bash
# Fails unless what an update would publish is committed, passes the checks, finds every migration
# in its cloud and has the native fingerprint of the installed build (docs/release/ota.md).
#   scripts/release-check.sh <preview|production> [build-id]
# scripts/publish-update.sh takes the same arguments, runs this and then publishes.
# Without a build id it compares with the newest finished Android build of that profile.
# The cloud's database URL holds its password: it is typed when asked, or taken from RELEASE_DB_URL in the
# shell, never from a file.
set -euo pipefail

fail() {
  echo "release-check: $1" >&2
  exit 1
}

[[ $# -ge 1 && $# -le 2 ]] || fail "usage: scripts/release-check.sh <preview|production> [build-id]"
environment=$1
build_id=${2:-}
[[ $environment == preview || $environment == production ]] ||
  fail "the environment is preview or production, not '$environment'"
project=$([[ $environment == preview ]] && echo slot-test || echo slot-prod)

# Taken out of the environment at once, so the checks and tools started below never inherit the password.
db_url=${RELEASE_DB_URL:-}
unset RELEASE_DB_URL

# A separate assignment, so outside a checkout set -e stops here instead of running `cd ""`.
root=$(git rev-parse --show-toplevel)
cd "$root"
# Before the URL is asked: with uncommitted files she would type it only to be refused.
changes=$(git status --porcelain --untracked-files=normal)
[[ -z $changes ]] || fail "the working tree is not clean, commit first:"$'\n'"$changes"

# Asked before the long checks, so she is not called back to the terminal minutes later.
if [[ -z $db_url ]]; then
  [[ -t 0 ]] || fail "type the session pooler URL of $project when asked (run this in your own terminal), or set RELEASE_DB_URL in the shell"
  read -rsp "Session pooler URL of $project: " db_url
  echo
fi
[[ -n $db_url ]] || fail "no database URL of $project"

npm run typecheck
npm run lint
# As CI runs it: import cycles are not part of `npm run lint`, they take about two minutes.
npx eslint src --rule 'import/no-cycle: [error, {ignoreExternal: true}]'
npm test

# Prints the JSON an EAS command wrote after its notes, or fails with the whole output: an expired login or
# a network error prints no JSON, and must not read as a fingerprint mismatch.
json_of() {
  node -e '
    const output = require("node:fs").readFileSync(0, "utf8");
    const start = output.search(/^[[{]/m);
    if (start === -1) process.exit(1);
    process.stdout.write(output.slice(start));
  ' <<<"$2" || fail "$1 gave no JSON (signed out of EAS, or no network?). Its output:"$'\n'"$2"
}

# An update that reads columns its cloud lacks has every pull refused (docs/release/cloud.md).
listed=$(npx supabase migration list --remote="$db_url") ||
  fail "could not list the migrations of $project:"$'\n'"$listed"
missing=$(
  node -e '
    const fs = require("node:fs");
    const local = fs.readdirSync("supabase/migrations").filter((name) => name.endsWith(".sql"));
    // Rows of the table it prints: local | remote | time; the remote column is empty for a missing one.
    const remote = new Set();
    for (const line of fs.readFileSync(0, "utf8").split("\n")) {
      const columns = line.split("|").map((column) => column.trim());
      if (columns.length >= 3 && /^\d{14}$/.test(columns[1])) remote.add(columns[1]);
    }
    if (remote.size === 0) {
      console.error("no remote migration found in the list");
      process.exit(2);
    }
    console.log(local.filter((name) => !remote.has(name.split("_")[0])).join("\n"));
  ' <<<"$listed"
) || fail "could not read the list of migrations of $project:"$'\n'"$listed"
[[ -z $missing ]] ||
  fail "$project lacks these migrations, push them first (docs/release/cloud.md):"$'\n'"$missing"

if [[ -z $build_id ]]; then
  builds=$(npx eas-cli build:list --platform android --build-profile "$environment" --status finished --limit 1 --json --non-interactive) ||
    fail "could not list the builds:"$'\n'"$builds"
  newest=$(json_of "eas build:list" "$builds")
  build_id=$(node -e '
    const [build] = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    if (!build?.id) process.exit(1);
    console.log(build.id);
    console.error(`release-check: comparing with the newest finished ${process.argv[1]} build ${build.id}, made ${build.createdAt}`);
  ' "$environment" <<<"$newest") || fail "no finished $environment build for Android; pass a build id"
fi

compared=$(npx eas-cli fingerprint:compare --build-id "$build_id" --environment "$environment" --non-interactive --json) ||
  fail "could not compare the fingerprint with build $build_id:"$'\n'"$compared"
fingerprints=$(json_of "eas fingerprint:compare" "$compared")
# fingerprint:compare exits with 0 on a mismatch too: compare the hashes.
node -e '
  const { fingerprint1, fingerprint2 } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
  process.exit(fingerprint1.hash && fingerprint1.hash === fingerprint2.hash ? 0 : 1);
' <<<"$fingerprints" ||
  fail "the fingerprint differs from build $build_id: an update would not reach it. Build a new APK, or see the difference with: npx eas-cli fingerprint:compare --build-id $build_id --environment $environment"

echo "release-check: passed against build $build_id"
