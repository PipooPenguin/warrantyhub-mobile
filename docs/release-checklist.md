# Record the Android demo

The standalone preview APK connects to the Node.js API on your Mac over Wi-Fi. The API reads SharePoint Online through Microsoft Graph. Use a trusted private network and synthetic warranty records.

## Start the local API

Use Node.js 24. In `api/.env.sharepoint`, set these variables. Reuse your existing IDs and fill in the Entra client secret **Value**. The [backend guide](../api/README.md) covers the read-only grants on Warranties and Products.

```dotenv
WARRANTY_DATA_SOURCE=sharepoint
AZURE_TENANT_ID=<directory-tenant-id>
AZURE_CLIENT_ID=<application-client-id>
AZURE_CLIENT_SECRET=<client-secret-value>
SHAREPOINT_SITE_ID=<hostname,site-collection-id,web-id>
SHAREPOINT_WARRANTIES_LIST_ID=<warranties-list-id>
SHAREPOINT_PRODUCTS_LIST_ID=<products-list-id>
SHAREPOINT_COLUMN_SCHEMA=csv
SHAREPOINT_ALLOW_UNINDEXED_FILTERS=true
```

For indexed lists, set the last flag to `false`. The CSV profile matches the original WarrantyHub imports.

Run from the repository root on your Mac:

```sh
WIFI_IF="$(networksetup -listallhardwareports | awk '/^Hardware Port: Wi-Fi$/ { getline; print $2; exit }')"
LAN_IP="$(ipconfig getifaddr "$WIFI_IF")"
printf 'Demo API URL is http://%s:3000\n' "$LAN_IP"
npm --prefix api ci
HOST="$LAN_IP" PORT=3000 node --env-file=api/.env.sharepoint api/src/index.ts
```

On the same Wi-Fi, open `http://<LAN_IP>:3000/health` in the Android phone’s browser and expect `{"status":"ok"}`. If it times out, check the IP, the Mac firewall’s incoming connections setting for Node.js, and whether the Wi-Fi isolates clients. Keep this terminal running while recording. The health check confirms LAN connectivity. A lookup with an imported code confirms Graph access.

For a quick UI rehearsal with Expo Go compatible with SDK 54, run from the repository root:

```sh
cd mobile
npm ci
cp -n .env.example .env
# Edit .env and set EXPO_PUBLIC_API_URL=http://<LAN_IP>:3000
npx expo start --lan
```

Use the standalone APK for the Sentry demo and final recording. For a fixture-only rehearsal, start the API with `WARRANTY_DATA_SOURCE=mock HOST="$LAN_IP" PORT=3000 npm --prefix api start`. Use the [mock sample codes](../README.md).

## Build the preview APK with Sentry

In the Sentry React Native project, copy the DSN and create an organization auth token for uploading build artifacts. From the repository root, link the Expo project once:

```sh
cd mobile
npm ci
npx --yes eas-cli@28.2.0 login
npx --yes eas-cli@28.2.0 init
```

Save the resulting EAS project ID in version control for GitHub builds. In **Expo project → Environment variables**, set these project variables in the **preview** environment:

| Variable | Visibility | Value |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | Plain text | `http://<LAN_IP>:3000` using the Mac IP above |
| `EXPO_PUBLIC_SENTRY_DSN` | Plain text | DSN copied from the Sentry project |
| `SENTRY_ORG` | Plain text | Sentry organization slug |
| `SENTRY_PROJECT` | Plain text | Sentry project slug matching the DSN |
| `SENTRY_AUTH_TOKEN` | Secret | Source map and debug artifact upload token |

The preview profile sets `EXPO_PUBLIC_APP_ENV=preview`. The Expo plugin reads the two Sentry slugs, the EAS worker uses the token for artifact uploads, and the Sentry SDK associates errors and sessions with the native app release and build. Keep the upload token in the EAS environment and the Entra credentials in the backend environment. [Expo Sentry setup](https://docs.expo.dev/guides/using-sentry/)

From `mobile/`, run the first build interactively and let EAS create or link Android signing credentials:

```sh
npx --yes eas-cli@28.2.0 env:list preview
npx --yes eas-cli@28.2.0 build --platform android --profile preview --wait
```

Install the returned APK on the phone. The APK contains the configured URL and allows Android HTTP traffic only to that private IPv4 address for the demo. If the Mac’s Wi-Fi address changes, update the EAS variable and rebuild the APK. Keep the phone on the same Wi-Fi. [Expo APK guide](https://docs.expo.dev/build-reference/apk/)

## GitHub Actions

Keep CI on pushes and pull requests. After linking the project and setting up signing with the interactive build, add `EXPO_TOKEN` under **GitHub repository → Settings → Secrets and variables → Actions**. Run **Actions → Android EAS build → Run workflow → preview** to build the same APK and upload it as the workflow artifact. EAS reads the preview variables from Expo. The existing production profile remains the AAB path.

## Demo checklist

- On the phone, open `/health`, then scan a QR for an imported synthetic warranty. Repeat with manual entry and show the certificate.
- Try an unknown 32-character code and confirm the unavailable state. Turn off Wi-Fi, try again, then reconnect and retry.
- In the APK, open **Settings → Sentry Diagnostics** and select **Send test error**. Match the event ID in Sentry under environment `preview`, check readable JavaScript stack frames, and confirm the release and build match **Version**.
- Trigger the native test crash once off camera, reopen the app, and verify the native event and session data for the same release in Sentry. Confirm lookup codes and request bodies are absent from captured events.
