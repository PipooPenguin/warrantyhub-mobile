# Warranty lookup contract

Send a JSON body with a `lookupToken` property to `POST /v1/warranties/lookup`. The token is a 32-character hexadecimal value issued by the simulated dataset. QR and manual entry use the same endpoint.

A 200 response includes `warrantyNumber`, `productName`, `status`, `activationDate`, `expirationDate` and `coverageDetails`. Dates use YYYY-MM-DD. Allow Active and Expired records in the customer view. Return the same unavailable response for unknown, Pending and Voided records.

| HTTP status | Error code | App behavior |
| --- | --- | --- |
| 400 | `INVALID_LOOKUP_TOKEN` | Ask the user to check the code |
| 404 | `WARRANTY_UNAVAILABLE` | Show a neutral unavailable message |
| 429 | `TOO_MANY_REQUESTS` | Offer retry after the limit resets |
| 503 | `SERVICE_UNAVAILABLE` | Offer retry after a connection check |

Errors use a JSON object with a `code` property. A 429 includes a `Retry-After` header in seconds. The lookup returns `Cache-Control: no-store`. Send `Content-Type: application/json`.
