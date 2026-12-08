import * as Sentry from "@sentry/react-native";
import { getWarranty } from "@/lib/warrantyApi";

jest.mock("@sentry/react-native", () => ({ captureMessage: jest.fn() }));

const token = "2b197e95df465c3a90960dc7a4e29363";
const certificate = {
  warrantyNumber: "WH-2026-000001",
  productName: "Ceramic Pro",
  status: "Active",
  activationDate: "2026-06-08",
  expirationDate: "2029-06-08",
  coverageDetails: "Abnormal coating loss with documented care.",
};

function respond(status: number, body: unknown, retryAfter?: string) {
  (fetch as jest.Mock).mockResolvedValueOnce({
    ok: status === 200,
    status,
    json: async () => body,
    headers: { get: () => retryAfter ?? null },
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn();
});

it("sends the lookup code in the POST body and returns the certificate", async () => {
  respond(200, certificate);
  await expect(getWarranty(token)).resolves.toEqual(certificate);
  expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/v1\/warranties\/lookup$/),
    expect.objectContaining({ method: "POST", body: JSON.stringify({ lookupToken: token }) }));
});

it.each([[400, "INVALID"], [404, "NOT_FOUND"]])("maps HTTP %s without monitoring it", async (status, kind) => {
  respond(status, {});
  await expect(getWarranty(token)).rejects.toMatchObject({ kind });
  expect(Sentry.captureMessage).not.toHaveBeenCalled();
});

it("honors Retry-After", async () => {
  respond(429, {}, "30");
  const start = Date.now();
  const error = await getWarranty(token).catch((value) => value);
  expect(error.kind).toBe("RATE_LIMITED");
  expect(error.retryAt).toBeGreaterThanOrEqual(start + 30_000);
});

it.each([200, 503])("handles invalid or unavailable responses (%s) and retries on user request", async (status) => {
  respond(status, {});
  await expect(getWarranty(token)).rejects.toMatchObject({ kind: "SERVER" });
  expect(Sentry.captureMessage).toHaveBeenCalledWith("Warranty lookup failed: SERVER", {
    level: "warning", tags: { api_route: "/v1/warranties/lookup" },
  });
  respond(200, certificate);
  await expect(getWarranty(token)).resolves.toEqual(certificate);
});

it("maps network failure to OFFLINE", async () => {
  (fetch as jest.Mock).mockRejectedValueOnce(new TypeError("Network request failed"));
  await expect(getWarranty(token)).rejects.toMatchObject({ kind: "OFFLINE" });
});

it("maps the timeout to TIMEOUT and distinguishes cancellation", async () => {
  const abort = Object.assign(new Error("Aborted"), { name: "AbortError" });
  (fetch as jest.Mock).mockRejectedValueOnce(abort);
  await expect(getWarranty(token)).rejects.toMatchObject({ kind: "TIMEOUT" });
  expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);

  const controller = new AbortController();
  controller.abort();
  (fetch as jest.Mock).mockRejectedValueOnce(abort);
  await expect(getWarranty(token, controller.signal)).rejects.toBe(abort);
  expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);
});
