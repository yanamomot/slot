#!/usr/bin/env bash
# Publishes an update only after the release check passes (docs/release/ota.md).
#   scripts/publish-update.sh <preview|production> [build-id]
set -euo pipefail

# The database URL holds a password: the check gets it, the publishing tools do not.
db_url=${RELEASE_DB_URL:-}
unset RELEASE_DB_URL
RELEASE_DB_URL=$db_url "$(dirname "$0")/release-check.sh" "$@"

npm run "update:$1"
