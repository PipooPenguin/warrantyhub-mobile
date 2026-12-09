import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { createApp } from "../src/app.ts";
import { createSharePointDataSource, readSharePointConfig } from "../src/sharepoint.ts";

const TOKEN = "2b197e95df465c3a90960dc7a4e29363";
const SKU = "DEMO'1";
const config = {
  tenantId: "11111111-1111-1111-1111-111111111111",
  clientId: "22222222-2222-2222-2222-222222222222",
  clientSecret: "fixture&secret",
  siteId: "example.sharepoint.com,33333333-3333-3333-3333-333333333333,44444444-4444-4444-4444-444444444444",
  warrantiesListId: "55555555-5555-5555-5555-555555555555",
  productsListId: "66666666-6666-6666-6666-666666666666",
};
const warranty = {
  LookupToken: TOKEN,
  WarrantyNumber: "WH-GRAPH-DEMO",
  SKU,
  Status: "Active",
  ActivationDate: "2026-04-30T00:00:00Z",
  ExpirationDate: "2026-12-08T00:00:00Z",
  DealerCode: "private-field",
};
const product = { SKU, ProductName: "Graph Product", CoverageDetails: "Demo coverage" };

function simulateGraph(reply: (url: URL, headers: Headers) => Response) {
  let tokenRequests = 0;
  const graphCalls: URL[] = [];
  const request: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(init?.redirect, "error");
    if (url.hostname === "login.microsoftonline.com") {
      tokenRequests++;
      assert.equal(url.pathname, `/${config.tenantId}/oauth2/v2.0/token`);
      assert.equal(init?.method, "POST");
      assert.deepEqual(Object.fromEntries(init?.body as URLSearchParams), {
        client_id: config.clientId,
        client_secret: config.clientSecret,
        grant_type: "client_credentials",
        scope: "https://graph.microsoft.com/.default",
      });
      return Response.json({ access_token: "fixture-bearer", expires_in: 3600 });
    }
    assert.equal(url.origin, "https://graph.microsoft.com");
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fixture-bearer");
    graphCalls.push(url);
    return reply(url, new Headers(init?.headers));
  };
  return { request, graphCalls, tokenRequests: () => tokenRequests };
}

function list(...rows: object[]) {
  return Response.json({ value: rows.map((fields) => ({ fields })) });
}

async function withApi(request: typeof fetch, run: (lookup: () => Promise<Response>) => Promise<void>) {
  const dataSource = createSharePointDataSource(config, request);
  const server = createApp({ dataSource, today: () => "2026-12-09" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const { port } = server.address() as AddressInfo;
    await run(() => fetch(`http://127.0.0.1:${port}/v1/warranties/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lookupToken: TOKEN.toUpperCase() }),
    }));
  } finally {
    server.close();
  }
}

test("SharePoint configuration requires a client secret", () => {
  assert.throws(() => readSharePointConfig({
    AZURE_TENANT_ID: config.tenantId,
    AZURE_CLIENT_ID: config.clientId,
    AZURE_CLIENT_SECRET: "",
  }), /AZURE_CLIENT_SECRET/);
});

test("SharePoint joins by SKU and returns only the REST certificate fields", async () => {
  const graph = simulateGraph((url) => {
    if (url.pathname.includes(config.warrantiesListId)) return list(warranty);
    assert.ok(url.pathname.includes(config.productsListId));
    return list(product);
  });

  await withApi(graph.request, async (lookup) => {
    for (const response of await Promise.all([lookup(), lookup()])) {
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), {
        warrantyNumber: "WH-GRAPH-DEMO",
        productName: "Graph Product",
        status: "Expired",
        activationDate: "2026-04-30",
        expirationDate: "2026-12-08",
        coverageDetails: "Demo coverage",
      });
    }
  });
  assert.equal(graph.tokenRequests(), 1);
  assert.equal(graph.graphCalls.length, 4);
  assert.equal(graph.graphCalls[0].searchParams.get("$filter"), `fields/LookupToken eq '${TOKEN}'`);
  assert.equal(graph.graphCalls[0].searchParams.get("$expand"),
    "fields($select=LookupToken,WarrantyNumber,SKU,Status,ActivationDate,ExpirationDate)");
  assert.equal(graph.graphCalls.at(-1)?.searchParams.get("$filter"), "fields/SKU eq 'DEMO''1'");
});

test("CSV-imported lists use verified internal field names and opt-in unindexed filters", async () => {
  const graph = simulateGraph((url, headers) => {
    assert.equal(headers.get("Prefer"), "HonorNonIndexedQueriesWarningMayFailRandomly");
    if (url.pathname.includes(config.warrantiesListId)) {
      assert.equal(url.searchParams.get("$filter"), `fields/field_9 eq '${TOKEN}'`);
      return list({
        Title: warranty.WarrantyNumber, field_9: TOKEN, field_2: SKU,
        field_5: warranty.ActivationDate, field_6: warranty.ExpirationDate, field_8: warranty.Status,
      });
    }
    assert.equal(url.searchParams.get("$filter"), "fields/Title eq 'DEMO''1'");
    return list({ Title: SKU, field_1: product.ProductName, field_4: product.CoverageDetails });
  });
  const dataSource = createSharePointDataSource({
    ...config, columnSchema: "csv", allowUnindexedFilters: true,
  }, graph.request);
  assert.deepEqual(await dataSource.findWarranty(TOKEN), {
    warrantyNumber: warranty.WarrantyNumber, sku: SKU, status: "Active",
    activationDate: "2026-04-30", expirationDate: "2026-12-08",
  });
  assert.deepEqual(await dataSource.findProduct(SKU), {
    productName: product.ProductName, coverageDetails: product.CoverageDetails,
  });
});

test("SharePoint misses and nonpublic statuses return the existing 404 without reading Products", async () => {
  for (const status of [undefined, "Pending", "Voided"]) {
    const graph = simulateGraph(() => status ? list({ ...warranty, Status: status }) : list());
    await withApi(graph.request, async (lookup) => {
      const response = await lookup();
      assert.equal(response.status, 404);
      assert.deepEqual(await response.json(), { code: "WARRANTY_UNAVAILABLE" });
    });
    assert.equal(graph.graphCalls.length, 1);
  }
});

test("Graph failures and inconsistent SharePoint records return the existing 503 without mock fallback", async () => {
  for (const status of [403, 429]) {
    const graph = simulateGraph(() => new Response(null, { status }));
    await withApi(graph.request, assertUnavailable);
  }
  const missingProduct = simulateGraph((url) =>
    url.pathname.includes(config.warrantiesListId) ? list(warranty) : list());
  await withApi(missingProduct.request, assertUnavailable);

  const duplicate = simulateGraph((url) => {
    if (url.searchParams.has("$skiptoken")) return list(warranty);
    url = new URL(url);
    url.searchParams.set("$skiptoken", "second-page");
    return Response.json({ value: [{ fields: warranty }], "@odata.nextLink": url.href });
  });
  await withApi(duplicate.request, assertUnavailable);
  assert.equal(duplicate.graphCalls.length, 2);
});

test("SharePoint pagination keeps the bearer on the expected Graph endpoint", async () => {
  const graph = simulateGraph(() => Response.json({
    value: [{ fields: warranty }],
    "@odata.nextLink": "https://example.com/other-page",
  }));
  await withApi(graph.request, assertUnavailable);
  assert.equal(graph.graphCalls.length, 1);
});

async function assertUnavailable(lookup: () => Promise<Response>) {
  const response = await lookup();
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { code: "SERVICE_UNAVAILABLE" });
}
