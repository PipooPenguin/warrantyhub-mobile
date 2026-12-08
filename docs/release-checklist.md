# Build and release

## Expo and Sentry setup

1. Deploy the API on a public HTTPS URL and verify `GET /health`.
2. From `mobile/`, run `npx eas-cli@28.2.0 init` to link the Expo project and commit the resulting project ID. Set permanent app identifiers before registering the store apps. Run the first build interactively to create or link signing credentials before running CI.
3. Set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_SENTRY_DSN` as EAS variables for `preview` and `production`. These values are bundled in the app. Set the Sentry slugs `SENTRY_ORG` and `SENTRY_PROJECT` as plain-text EAS variables so the config plugin can read them. Set `SENTRY_AUTH_TOKEN` as a secret in both EAS environments for source maps and debug symbols. Never prefix it with `EXPO_PUBLIC_`. [Expo Sentry guide](https://docs.expo.dev/guides/using-sentry/)
4. Add `EXPO_TOKEN` as a GitHub Actions repository secret with access to the linked Expo project.

| Build | Command from `mobile/` | Distribution |
| --- | --- | --- |
| Android preview | `npx eas-cli@28.2.0 build -p android --profile preview` | Standalone APK for a device |
| Android production | `npx eas-cli@28.2.0 build -p android --profile production` | AAB for Play Console |
| iOS production | `npx eas-cli@28.2.0 build -p ios --profile production` | Signed IPA for TestFlight/App Store |

Version tags such as `v1.0.0` set the marketing version for the tagged Android CI build. EAS increments native build numbers remotely. The GitHub run uploads the APK or AAB as an artifact. There is no automatic store submission. [Expo build guide](https://docs.expo.dev/deploy/build-project/)

## Verify before distribution

- Install the standalone APK and check QR, manual entry, invalid code, expired warranty and unknown code.
- Deny camera access, verify manual lookup, then grant access in Settings and return to the scanner. Try offline lookup and retry after reconnecting.
- In a preview build, tap **Version** five times in Settings. Send a test error and trigger the native test crash, then relaunch. Confirm events, symbolicated frames, expected release/build and session data in Sentry. Check an API failure event for absence of the lookup code or request body.
- Verify the signed Android manifest targets API 36 and check 16 KB compatibility in Play Console. Upload to an internal test track first. [Google Play target requirements](https://support.google.com/googleplay/android-developer/answer/11926878)
- Verify the iOS build uses the SDK required by App Store Connect (Xcode 26 or later as of December 2026). Upload to TestFlight first. [Apple submission requirements](https://developer.apple.com/support/upcoming-requirements/)
- Complete each store's privacy disclosures for Sentry, privacy policy URL, screenshots, ratings and reviewer instructions. Give reviewers a synthetic sample code. Record the build ID, device and OS used for QA before adding APK and demo video links.
