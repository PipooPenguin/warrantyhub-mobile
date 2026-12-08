// Sentry metro config: adds debug IDs so source maps match each release
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
