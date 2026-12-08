import * as Sentry from "@sentry/react-native";

const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const LOOKUP_PATH = "/v1/warranties/lookup";
const TIMEOUT_MS = 8_000;

export interface Warranty {
  warrantyNumber: string;
  productName: string;
  status: "Active" | "Expired";
  activationDate: string;
  expirationDate: string;
  coverageDetails: string;
}

export type ApiErrorKind = "OFFLINE" | "TIMEOUT" | "NOT_FOUND" | "RATE_LIMITED" | "SERVER" | "INVALID";

export class ApiError extends Error {
  constructor(
    public kind: ApiErrorKind,
    message: string,
    public retryAt = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request(lookupToken: string, signal?: AbortSignal): Promise<Warranty> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(cancel, TIMEOUT_MS);
  signal?.addEventListener("abort", cancel);
  if (signal?.aborted) cancel();

  try {
    const res = await fetch(`${BASE_URL}${LOOKUP_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ lookupToken }),
      signal: controller.signal,
    });

    if (res.ok) {
      try {
        const warranty: Warranty = await res.json();
        if (
          warranty &&
          (warranty.status === "Active" || warranty.status === "Expired") &&
          [warranty.warrantyNumber, warranty.productName, warranty.activationDate,
            warranty.expirationDate, warranty.coverageDetails].every((field) => typeof field === "string")
        ) return warranty;
      } catch (error) {
        if (controller.signal.aborted) throw error;
      }
      throw new ApiError("SERVER", "The service returned an invalid response. Please try again.");
    }
    if (res.status === 404) throw new ApiError("NOT_FOUND", "This warranty is unavailable.");
    if (res.status === 400) throw new ApiError("INVALID", "Check the lookup code and try again.");
    if (res.status === 429) {
      const delay = Number(res.headers.get("Retry-After") ?? 30);
      const retryAt = Date.now() + (Number.isFinite(delay) && delay > 0 ? delay : 30) * 1000;
      throw new ApiError("RATE_LIMITED", "Too many requests. Try again after the limit resets.", retryAt);
    }
    throw new ApiError("SERVER", "The service is unavailable. Please try again.");
  } catch (error) {
    if (signal?.aborted) throw error;
    if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      throw new ApiError("TIMEOUT", "The request timed out. Please try again.");
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError("OFFLINE", "Could not reach the service. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

export async function getWarranty(lookupToken: string, signal?: AbortSignal): Promise<Warranty> {
  try {
    return await request(lookupToken, signal);
  } catch (error) {
    if (signal?.aborted || !(error instanceof ApiError)) throw error;
    if (error.kind === "TIMEOUT" || error.kind === "SERVER") {
      Sentry.captureMessage(`Warranty lookup failed: ${error.kind}`, {
        level: "warning",
        tags: { api_route: LOOKUP_PATH },
      });
    }
    throw error;
  }
}
