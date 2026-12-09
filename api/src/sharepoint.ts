import type { Product, Warranty, WarrantyDataSource } from "./warranty-data.ts";

const GRAPH_ORIGIN = "https://graph.microsoft.com";
const TIMEOUT_MS = 4_000;
const GUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

type SharePointConfig = {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  siteId: string;
  warrantiesListId: string;
  productsListId: string;
  columnSchema?: "standard" | "csv";
  allowUnindexedFilters?: boolean;
};

const STANDARD_COLUMNS = {
  warranty: {
    token: "LookupToken", number: "WarrantyNumber", sku: "SKU", status: "Status",
    activationDate: "ActivationDate", expirationDate: "ExpirationDate",
  },
  product: { sku: "SKU", name: "ProductName", coverage: "CoverageDetails" },
};

// WarrantyHub lists created by importing the original CSV files into SharePoint.
const CSV_COLUMNS = {
  warranty: {
    token: "field_9", number: "Title", sku: "field_2", status: "field_8",
    activationDate: "field_5", expirationDate: "field_6",
  },
  product: { sku: "Title", name: "field_1", coverage: "field_4" },
};

export function readSharePointConfig(env: NodeJS.ProcessEnv): SharePointConfig {
  function required(name: string, validate = (value: string) => value.trim().length > 0): string {
    const value = env[name];
    if (!value || !validate(value)) throw new Error(`Missing or invalid ${name}`);
    return value;
  }

  function isSiteId(value: string): boolean {
    const [host, collectionId, webId, extra] = value.split(",");
    return extra === undefined && /^[a-z0-9-]+\.sharepoint\.com$/i.test(host)
      && GUID.test(collectionId) && GUID.test(webId);
  }

  const isGuid = (value: string) => GUID.test(value);
  const columnSchema = env.SHAREPOINT_COLUMN_SCHEMA ?? "standard";
  if (columnSchema !== "standard" && columnSchema !== "csv") {
    throw new Error("SHAREPOINT_COLUMN_SCHEMA must be standard or csv");
  }
  const allowUnindexedFilters = env.SHAREPOINT_ALLOW_UNINDEXED_FILTERS ?? "false";
  if (allowUnindexedFilters !== "true" && allowUnindexedFilters !== "false") {
    throw new Error("SHAREPOINT_ALLOW_UNINDEXED_FILTERS must be true or false");
  }

  return {
    tenantId: required("AZURE_TENANT_ID", isGuid),
    clientId: required("AZURE_CLIENT_ID", isGuid),
    clientSecret: required("AZURE_CLIENT_SECRET"),
    siteId: required("SHAREPOINT_SITE_ID", isSiteId),
    warrantiesListId: required("SHAREPOINT_WARRANTIES_LIST_ID", isGuid),
    productsListId: required("SHAREPOINT_PRODUCTS_LIST_ID", isGuid),
    columnSchema,
    allowUnindexedFilters: allowUnindexedFilters === "true",
  };
}

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Invalid SharePoint response");
  }
  return value as Record<string, unknown>;
}

function requiredText(fields: Record<string, unknown>, key: string): string {
  const value = fields[key];
  if (typeof value !== "string" || !value.trim()) throw new Error(`Invalid SharePoint field ${key}`);
  return value.trim();
}

function dateOnly(fields: Record<string, unknown>, key: string): string {
  const value = requiredText(fields, key);
  const date = value.slice(0, 10);
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}(?:T.+)?$/.test(value) || !Number.isFinite(Date.parse(value))
      || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error(`Invalid SharePoint date ${key}`);
  }
  return date;
}

export function createSharePointDataSource(
  config: SharePointConfig,
  request: typeof fetch = fetch,
): WarrantyDataSource {
  const { warranty: warrantyColumns, product: productColumns } =
    config.columnSchema === "csv" ? CSV_COLUMNS : STANDARD_COLUMNS;

  let cached: { value: string; renewAt: number } | undefined;
  let pendingToken: Promise<string> | undefined;

  async function requestToken(): Promise<string> {
    const startedAt = Date.now();
    const response = await request(
      `https://login.microsoftonline.com/${encodeURIComponent(config.tenantId)}/oauth2/v2.0/token`,
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        body: new URLSearchParams({
          grant_type: "client_credentials",
          scope: `${GRAPH_ORIGIN}/.default`,
          client_id: config.clientId,
          client_secret: config.clientSecret,
        }),
      },
    );
    if (!response.ok) throw new Error("Microsoft Entra token request failed");
    const { access_token: value, expires_in: seconds } = record(await response.json());
    if (typeof value !== "string" || !value || typeof seconds !== "number"
        || !Number.isFinite(seconds) || seconds <= 0) {
      throw new Error("Invalid Microsoft Entra token response");
    }
    cached = { value, renewAt: startedAt + Math.max(0, seconds - 60) * 1000 };
    return value;
  }

  async function accessToken(): Promise<string> {
    if (cached && Date.now() < cached.renewAt) return cached.value;
    pendingToken ??= requestToken().finally(() => { pendingToken = undefined; });
    return pendingToken;
  }

  async function findFields(
    listId: string,
    column: string,
    key: string,
    select: string,
  ): Promise<Record<string, unknown> | null> {
    const listPath = `/v1.0/sites/${config.siteId}/lists/${listId}/items`;
    let url = new URL(listPath, GRAPH_ORIGIN);
    url.searchParams.set("$filter", `fields/${column} eq '${key.replaceAll("'", "''")}'`);
    url.searchParams.set("$expand", `fields($select=${select})`);
    url.searchParams.set("$top", "2");

    const bearer = await accessToken();
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let match: Record<string, unknown> | null = null;
    const visited = new Set<string>();
    while (!visited.has(url.href)) {
      visited.add(url.href);
      const response = await request(url, {
        headers: {
          Authorization: `Bearer ${bearer}`,
          ...(config.allowUnindexedFilters ? { Prefer: "HonorNonIndexedQueriesWarningMayFailRandomly" } : {}),
        },
        redirect: "error",
        signal,
      });
      if (response.status === 401 && cached?.value === bearer) cached = undefined;
      if (!response.ok) throw new Error("Microsoft Graph list query failed");
      const page = record(await response.json());
      if (!Array.isArray(page.value)) throw new Error("Invalid Microsoft Graph list page");
      for (const item of page.value) {
        const fields = record(record(item).fields);
        if (match || requiredText(fields, column).toLowerCase() !== key.toLowerCase()) {
          throw new Error("Unexpected SharePoint lookup match");
        }
        match = fields;
      }

      const nextLink = page["@odata.nextLink"];
      if (nextLink === undefined) return match;
      if (typeof nextLink !== "string") throw new Error("Invalid Microsoft Graph next link");
      url = new URL(nextLink);
      if (url.origin !== GRAPH_ORIGIN || decodeURIComponent(url.pathname) !== listPath
          || url.username || url.password || url.hash) {
        throw new Error("Unexpected Microsoft Graph next link");
      }
    }
    throw new Error("Repeated Microsoft Graph next link");
  }

  return {
    async findWarranty(token): Promise<Warranty | null> {
      const fields = await findFields(config.warrantiesListId, warrantyColumns.token, token,
        Object.values(warrantyColumns).join(","));
      if (!fields) return null;
      const status = fields[warrantyColumns.status];
      if (status !== "Active" && status !== "Expired" && status !== "Pending" && status !== "Voided") {
        throw new Error("Invalid SharePoint warranty status");
      }
      if (status === "Pending" || status === "Voided") return null;
      return {
        status,
        warrantyNumber: requiredText(fields, warrantyColumns.number),
        sku: requiredText(fields, warrantyColumns.sku),
        activationDate: dateOnly(fields, warrantyColumns.activationDate),
        expirationDate: dateOnly(fields, warrantyColumns.expirationDate),
      };
    },

    async findProduct(sku): Promise<Product | null> {
      const fields = await findFields(config.productsListId, productColumns.sku, sku, Object.values(productColumns).join(","));
      if (!fields) return null;
      const coverage = fields[productColumns.coverage];
      if (coverage != null && typeof coverage !== "string") throw new Error("Invalid SharePoint coverage");
      return { productName: requiredText(fields, productColumns.name), coverageDetails: coverage ?? "" };
    },
  };
}
