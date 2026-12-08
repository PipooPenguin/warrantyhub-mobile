import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { createApp } from "../src/app.ts";

const ACTIVE = "2b197e95df465c3a90960dc7a4e29363";
const EXPIRED = "537c495a7211537798b731ad4ad233e1";
const PENDING = "3999573eb2fb5e91be13e5fd9b6c2730";
const VOIDED = "bedb8afd339055c4ab3fdc5e52be98a4";
const server = createApp();
let base: string;

before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

function lookup(body: unknown, url = base) {
  return fetch(`${url}/v1/warranties/lookup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("health and read-only lookup method", async () => {
  assert.equal((await fetch(base + "/health")).status, 200);
  const response = await fetch(base + "/v1/warranties/lookup", { method: "DELETE" });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "POST");
});

test("active lookup returns exactly the public certificate fields", async () => {
  const response = await lookup({ lookupToken: ACTIVE.toUpperCase() });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    warrantyNumber: "WH-2026-000001",
    productName: "Ceramic Pro",
    status: "Active",
    activationDate: "2026-06-08",
    expirationDate: "2029-06-08",
    coverageDetails: "Abnormal coating loss with documented care.",
  });
});

test("expired warranty remains visible", async () => {
  const response = await lookup({ lookupToken: EXPIRED });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "Expired");
});

test("unavailable records share a neutral response", async () => {
  for (const lookupToken of [PENDING, VOIDED, "0".repeat(32)]) {
    const response = await lookup({ lookupToken });
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { code: "WARRANTY_UNAVAILABLE" });
  }
});

test("invalid, malformed and oversized requests return 400", async () => {
  for (const body of [null, { lookupToken: "bad" }, { lookupToken: "0".repeat(2048) }]) {
    const response = await lookup(body);
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { code: "INVALID_LOOKUP_TOKEN" });
  }
  const response = await fetch(base + "/v1/warranties/lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  assert.equal(response.status, 400);
});

test("rate limit returns a retry delay", async () => {
  const limited = createApp({ maxLookups: 1 });
  limited.listen(0, "127.0.0.1");
  await once(limited, "listening");
  try {
    const url = `http://127.0.0.1:${(limited.address() as AddressInfo).port}`;
    await lookup({ lookupToken: ACTIVE }, url);
    const response = await lookup({ lookupToken: ACTIVE }, url);
    assert.equal(response.status, 429);
    assert.ok(Number(response.headers.get("retry-after")) > 0);
    assert.deepEqual(await response.json(), { code: "TOO_MANY_REQUESTS" });
  } finally {
    limited.close();
  }
});
