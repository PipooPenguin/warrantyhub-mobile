import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const LOOKUP_PATH = "/v1/warranties/lookup";
const TOKEN_PATTERN = /^[a-f0-9]{32}$/i;
const MAX_BODY_BYTES = 1024;
const SNAPSHOT_DATE = "2026-12-06";

type Product = { sku: string; productName: string; coverageDetails: string };
type Warranty = {
  lookupToken: string;
  warrantyNumber: string;
  sku: string;
  status: "Active" | "Expired" | "Pending" | "Voided";
  activationDate: string;
  expirationDate: string;
};

const fixtures: { products: Product[]; warranties: Warranty[] } = JSON.parse(
  readFileSync(new URL("../data/warranties.json", import.meta.url), "utf8"),
);
const products = new Map(fixtures.products.map((product) => [product.sku, product]));
const warranties = new Map<string, Warranty>();

for (const warranty of fixtures.warranties) {
  const token = warranty.lookupToken.toLowerCase();
  if (!TOKEN_PATTERN.test(token) || warranties.has(token) || !products.has(warranty.sku)) {
    throw new Error("Invalid warranty seed data");
  }
  warranties.set(token, warranty);
}

function send(res: ServerResponse, status: number, body: object, headers: Record<string, string> = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  res.end(JSON.stringify(body));
}

async function readToken(req: IncomingMessage): Promise<string | null> {
  if (req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json") {
    req.resume();
    return null;
  }

  let size = 0;
  const chunks: Buffer[] = [];
  try {
    // Keep the socket available long enough to send a bounded-body error.
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        req.resume();
        return null;
      }
      chunks.push(chunk);
    }
    const token: unknown = JSON.parse(Buffer.concat(chunks).toString()).lookupToken;
    return typeof token === "string" && TOKEN_PATTERN.test(token) ? token.toLowerCase() : null;
  } catch {
    return null;
  }
}

export function createApp({ today = () => SNAPSHOT_DATE, maxLookups = 60 } = {}) {
  // Bound memory with one map per minute. Behind a proxy the limit is shared by its clients.
  const attempts = new Map<string, number>();
  let windowStart = Date.now();

  return createServer({ requestTimeout: 15_000 }, async (req, res) => {
    const path = req.url?.split("?")[0];
    if (path === "/health" && req.method === "GET") return send(res, 200, { status: "ok" });
    if (path !== LOOKUP_PATH) return send(res, 404, { code: "WARRANTY_UNAVAILABLE" });
    if (req.method !== "POST") return send(res, 405, { code: "METHOD_NOT_ALLOWED" }, { Allow: "POST" });

    const now = Date.now();
    if (now - windowStart >= 60_000) {
      attempts.clear();
      windowStart = now;
    }
    const client = req.socket.remoteAddress ?? "";
    const count = attempts.get(client) ?? 0;
    if (count >= maxLookups || (!attempts.has(client) && attempts.size >= 10_000)) {
      req.resume();
      return send(res, 429, { code: "TOO_MANY_REQUESTS" }, {
        "Retry-After": String(Math.ceil((windowStart + 60_000 - now) / 1000)),
      });
    }
    attempts.set(client, count + 1);

    const token = await readToken(req);
    if (!token) return send(res, 400, { code: "INVALID_LOOKUP_TOKEN" });
    const warranty = warranties.get(token);
    if (!warranty || warranty.status === "Pending" || warranty.status === "Voided") {
      return send(res, 404, { code: "WARRANTY_UNAVAILABLE" });
    }

    try {
      const { productName, coverageDetails } = products.get(warranty.sku)!;
      const { warrantyNumber, activationDate, expirationDate } = warranty;
      const status = expirationDate < today() ? "Expired" : "Active";
      return send(res, 200, { warrantyNumber, productName, status, activationDate, expirationDate, coverageDetails });
    } catch {
      return send(res, 503, { code: "SERVICE_UNAVAILABLE" });
    }
  });
}
