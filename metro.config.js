// Sentry's Metro config: Expo's default plus Debug IDs, so a report from a release build can be matched
// with its source maps.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
