# Architecture

```mermaid
flowchart LR
  QR[QR scanner] --> Lookup[Warranty screen]
  Manual[Manual entry] --> Lookup
  Lookup -->|POST with JSON body| API[Node.js lookup API]
  API -->|Mock mode| Fixtures[Synthetic Warranties and Products]
  API -->|SharePoint mode| Graph[Microsoft Graph]
  Graph --> Lists[SharePoint Warranties and Products]
  API -->|Public certificate fields| Lookup
  Lookup -.->|Failure category only| Sentry
```

The scanner accepts a raw 32-character hex code or an `ewarranty://w/<code>` QR payload. The app keeps the code in memory and sends it in the request body. The API joins warranties and products on SKU. Mock mode uses the December 6, 2026 snapshot date for reproducible demos. SharePoint mode uses application credentials, filtered Graph reads with list-scoped read grants, and the current UTC date. The [backend guide](../api/README.md) explains setup. Pending, voided and unknown records share one unavailable response. The API has a one-minute per-connection-IP rate limit. A reverse proxy shares that limit across its clients, so use a proxy-level client limit for public traffic.

The certificate shows the reference number, product name, activation and expiration dates, status and coverage. The server sends an explicit allowlist with cache disabled. Logs omit request bodies and lookup codes. Sentry records crash and release sessions when configured. Lookup warnings contain the failure category and a static route, and native builds use Metro debug IDs for source map matching.
