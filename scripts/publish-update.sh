#!/usr/bin/env bash
# Publishes an update only after the release check passes (docs/release/ota.md).
#   scripts/publish-update.sh <preview|production> [build-id]   (or npm run update:<preview|production>)
# The only way an update is published: `npm run update:*` runs this script, so none goes out unchecked.
set -euo pipefail

# Started from a subfolder too: the update and its source maps (dist/) are both made at the root.
check=$(cd "$(dirname "$0")" && pwd)/release-check.sh
# A separate assignment, so outside a checkout set -e stops here instead of running `cd ""`.
root=$(git rev-parse --show-toplevel)
cd "$root"

# The database URL holds a password: the check gets it, the publishing tools do not.
db_url=${RELEASE_DB_URL:-}
unset RELEASE_DB_URL
RELEASE_DB_URL=$db_url "$check" "$@"

# The check stopped unless $1 is preview or production. The message is the last commit's subject; the
# source maps let Sentry show readable stack traces for errors in this update (eas update uploads none).
npx eas-cli update --channel "$1" --environment "$1" --platform android --non-interactive \
  --message "$(git log -1 --format=%s)"
npx sentry-expo-upload-sourcemaps dist
