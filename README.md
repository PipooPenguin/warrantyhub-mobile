# WarrantyHub Mobile
E-Warranty Lookup

A customer-facing React Native app for checking digital warranty certificates by scanning a QR code or entering a lookup code. It reduces the need to contact support for routine coverage enquiries without giving customers direct access to internal SharePoint records.

The mobile app complements the [WarrantyHub Dealer & Customer Support Center](https://github.com/PipooPenguin/warrantyhub-power-platform), which handles support tickets, warranty verification and SLA management.

## Mobile experience

| Home | QR scanner | Active warranty | Expired warranty |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/home.jpg" alt="Warranty Lookup home" width="190"> | <img src="docs/screenshots/qr-scanner.jpg" alt="QR code scanner" width="190"> | <img src="docs/screenshots/warranty-active.jpg" alt="Active warranty certificate" width="190"> | <img src="docs/screenshots/warranty-expired.jpg" alt="Expired warranty certificate" width="190"> |

Screenshots from the Android preview build. Customers can use either the camera or manual entry. The certificate shows product name, warranty reference, activation and expiry dates, status and coverage.

<details>
<summary>Settings and privacy</summary>

<img src="docs/screenshots/settings.jpg" alt="Settings showing privacy, camera permission and preview build version" width="260">

</details>

## Architecture

```mermaid
flowchart LR
    QR[QR scanner] --> App[React Native / Expo]
    Manual[Manual lookup] --> App
    App -->|POST lookup| API[Node.js / TypeScript API]
    API -->|Mock mode| Fixtures[Synthetic fixtures]
    API -->|SharePoint mode| Graph[Microsoft Graph]
    Graph --> Lists[(Warranties & Products)]
    API -->|Public certificate only| App
    App -.->|Error categories| Sentry[Sentry]
```

The API joins warranty and product records by SKU and exposes only the fields needed for the certificate. Local fixtures allow the app to run without Microsoft credentials; SharePoint mode uses server-side Microsoft Graph access to the two lists.

## API contract

`POST /v1/warranties/lookup` receives a JSON body with a 32-character hexadecimal `lookupToken`. QR scanning and manual entry call the same endpoint.

| Status | Outcome |
|---|---|
| 200 | Active or expired warranty certificate |
| 400 | Invalid lookup code |
| 404 | Warranty unavailable |
| 429 | Rate limited |
| 503 | Service unavailable |

The response contains the warranty number, product name, status, activation and expiration dates, and coverage details. Unknown, pending and voided warranties return the same unavailable response.

See the [API contract](docs/api-contract.md) for response fields and error behavior.

## Privacy and reliability

- Camera permission is optional; manual lookup remains available. The app does not save camera images.
- Microsoft Graph application credentials stay on the server, with read access scoped to the required lists.
- The response uses an explicit public-field allowlist and disables caching. Lookup codes and request bodies are excluded from application logs and crash reports.
- The backend applies a per-connection-IP rate limit. The mobile app provides validation, unavailable states and retry handling for transient failures.

## Build and monitoring

The Android internal-distribution preview APK (version 1.0.0, build 3) was built successfully with Expo EAS. The Settings screen above shows the same version. This is a preview build, not a public app-store release.

Sentry diagnostics were exercised with deliberate JavaScript errors and native test crashes. The issue feed below captures those test events rather than production incidents.

<details>
<summary>Expo EAS — successful Android preview build</summary>

![Successful Android internal distribution build on Expo EAS](docs/screenshots/eas-android-build.png)

</details>

<details>
<summary>Sentry — diagnostic errors and native crash events</summary>

![Sentry issue feed showing deliberate WarrantyHub diagnostics and crash test events](docs/screenshots/sentry-issues.png)

</details>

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

For a physical Android device, follow the [recorded demo setup](docs/release-checklist.md). It covers the local SharePoint API, Wi-Fi testing, the preview APK, and Sentry release verification. For emulators, use `http://10.0.2.2:3000` on Android or the example localhost URL on the iOS simulator. Expo Go must match SDK 54.

The backend defaults to mock data. To connect SharePoint, follow the [backend setup guide](api/README.md). The example codes below are for mock mode.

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

[Architecture](docs/ARCHITECTURE.md) · [API contract](docs/api-contract.md) · [Android demo and Sentry checklist](docs/release-checklist.md)
