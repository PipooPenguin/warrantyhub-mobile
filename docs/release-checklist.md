# Mobile release checklist

- Validate manual and QR lookup on a physical device.
- Cover permission denied, invalid and expired warranty, offline and service errors.
- Verify the API omits internal data and Sentry events omit lookup tokens.
- Run lint, type checks and API tests before producing an Expo EAS internal build.
- Verify a fresh install and record app version, device, OS and tested scenarios.
- Add demo video and build links after confirming access and redacting tenant details.

Device tests, Sentry integration and EAS distribution are planned milestones.
