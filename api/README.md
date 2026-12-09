# Warranty lookup API

Use Node.js 24. Run `npm ci` and `npm start` from `api/`. The server defaults to `127.0.0.1:3000` and the synthetic mock data source. Set `HOST` to your Mac’s private IPv4 address for [physical Android testing](../docs/release-checklist.md). You can explicitly set `WARRANTY_DATA_SOURCE=mock` to develop without Microsoft credentials. Use the [lookup endpoint](../docs/api-contract.md) over HTTP on your trusted demo LAN with synthetic records. `GET /health` checks whether the API is running.

## Configure SharePoint Online

### 1. Grant read access to the two lists

In the existing app registration, open **API permissions → Add a permission → Microsoft Graph → Application permissions**. Add `Lists.SelectedOperations.Selected` and have an authorized administrator grant tenant admin consent.

An administrator must also grant the app the `read` role on each of the **Warranties** and **Products** lists. From a separate administrative Graph session with permission to manage the target list grants, send the following request once for each list. Microsoft documents `Sites.FullControl.All` for managing Selected grants, or appropriately scoped site-level ownership or full control for managing list grants. The runtime app needs only the selected-list permission and the two read grants. See [Selected permissions](https://learn.microsoft.com/en-us/graph/permissions-selected-overview) and [Create permission on a list](https://learn.microsoft.com/en-us/graph/api/list-post-permissions?view=graph-rest-1.0).

```http
POST https://graph.microsoft.com/v1.0/sites/<SHAREPOINT_SITE_ID>/lists/<LIST_ID>/permissions
Content-Type: application/json

{
  "roles": ["read"],
  "grantedToV2": {
    "application": {
      "id": "<AZURE_CLIENT_ID>",
      "displayName": "<App Registration display name>"
    }
  }
}
```

Use the **Application (client) ID**. Assigning a permission directly to a list breaks inheritance at that list. Review the existing list permissions as part of the grant. Microsoft documents this behavior in [Selected permissions](https://learn.microsoft.com/en-us/graph/permissions-selected-overview).

### 2. Configure backend credentials

Open **Certificates & secrets → Client secrets → New client secret** in Entra. Copy the secret **Value** into `AZURE_CLIENT_SECRET`. Keep it in a backend-only secret store or ignored local env file. The API uses the [client credentials flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-client-creds-grant-flow).

Create an ignored `api/.env` from `api/.env.example`, set `WARRANTY_DATA_SOURCE=sharepoint`, and fill the tenant ID, client ID, secret, composite site ID, and both list IDs. `npm start` loads `.env` when present. If you keep a separate `.env.sharepoint` profile, run it explicitly from `api/`:

```sh
node --env-file=.env.sharepoint src/index.ts
```

Keep secrets and directory configuration out of Expo's `.env`, especially `EXPO_PUBLIC_*`, and out of source control.

### 3. Verify columns and run a lookup

| List | Required Graph internal column names |
| --- | --- |
| Warranties | `LookupToken`, `WarrantyNumber`, `SKU`, `Status`, `ActivationDate`, `ExpirationDate` |
| Products | `SKU`, `ProductName`, `CoverageDetails` |

The original WarrantyHub CSV-imported lists use the following internal names. Set `SHAREPOINT_COLUMN_SCHEMA=csv` for these lists, or leave it at `standard` for lists whose internal names match their display names.

| List | Display field | Internal field in CSV profile |
| --- | --- | --- |
| Warranties | LookupToken, WarrantyNumber, SKU, Status, ActivationDate, ExpirationDate | `field_9`, `Title`, `field_2`, `field_8`, `field_5`, `field_6` |
| Products | SKU, ProductName, CoverageDetails | `Title`, `field_1`, `field_4` |

For a small local demo with unindexed imported columns, set `SHAREPOINT_ALLOW_UNINDEXED_FILTERS=true`. Graph permits these queries with a warning header, but they may fail on larger lists. Once both key columns are indexed, set the flag back to `false`.

Index and enforce uniqueness on **Warranties.LookupToken** and **Products.SKU**. Both should be single-line text. Use the Graph column `name` to verify internal names if the lists were imported or columns were renamed. Keep `Status` a single choice with Active, Expired, Pending and Voided, the two date fields set to date only, and `CoverageDetails` plain text. Microsoft documents the indexed-field behavior under [List items](https://learn.microsoft.com/en-us/graph/api/listitem-list?view=graph-rest-1.0).

From the mobile app, look up a code from an imported Active or Expired warranty with a matching product SKU. Check that the public certificate fields load. Try an unknown code and expect `404 WARRANTY_UNAVAILABLE`. Entra, Graph, and underlying data errors return the existing `503 SERVICE_UNAVAILABLE`. If that happens, check the secret value and expiry, application consent, grants on both lists, IDs, and indexed internal column names. `/health` confirms process availability. Use a real lookup to check Graph access.

SharePoint mode uses the current UTC date for expiry and does not fall back to fixtures. Mock mode keeps the fixed demo date so the bundled QR examples stay reproducible.
