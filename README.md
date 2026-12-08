# E-Warranty Lookup

React Native and Expo app for scanning a QR code or entering a warranty lookup code. A small Node.js API returns the digital certificate and coverage from synthetic WarrantyHub data.

## Run locally

Use Node.js 24 and npm. Run these commands in separate terminals from the repository root.

```sh
npm --prefix api ci
npm --prefix api start
```

```sh
cd mobile
npm ci
cp .env.example .env
npm start
```

On a physical phone, set `EXPO_PUBLIC_API_URL` to your computer's LAN address on port 3000, with both devices on the same network. Use `http://10.0.2.2:3000` for the Android emulator or the example localhost URL for the iOS simulator. Expo Go must match SDK 54. Use a native EAS build to verify Sentry and release behavior.

[Active QR](docs/demo-qr-active.png) · [Expired QR](docs/demo-qr-expired.png)

| Demo | Manual lookup code |
| --- | --- |
| Active | `2b197e95df465c3a90960dc7a4e29363` |
| Expired | `537c495a7211537798b731ad4ad233e1` |

## Check and release

```sh
npm --prefix api run typecheck
npm --prefix api test
npm --prefix mobile run typecheck
npm --prefix mobile run lint
npm --prefix mobile test -- --runInBand
```

GitHub Actions runs checks on PRs and pushes to `main`. The Android build runs on a version tag or manual dispatch and uploads the result as a workflow artifact.

[Architecture](docs/ARCHITECTURE.md) · [API contract](docs/api-contract.md) · [EAS, Sentry and store checklist](docs/release-checklist.md)
