# Simulated warranty lookup API

Implement a small Node.js service following the [lookup contract](../docs/api-contract.md). Load the synthetic Warranties and Products fixtures, validate unique LookupToken values and join on SKU. Keep the lookup route read-only.

Return the documented warranty fields. Redact raw tokens and request bodies from logs and monitoring. Use the historical snapshot date for seed demonstrations and make the supported clock explicit when moving to live data.
