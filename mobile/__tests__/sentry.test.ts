import * as Sentry from "@sentry/react-native";
import { initSentry } from "@/lib/sentry";

jest.mock("@sentry/react-native", () => ({ init: jest.fn() }));
jest.mock("@/lib/sentry", () => {
  process.env.EXPO_PUBLIC_SENTRY_DSN = "https://public@example.invalid/1";
  return jest.requireActual("@/lib/sentry");
});

it("filters request data and lookup codes from JavaScript error events", async () => {
  const code = "2b197e95df465c3a90960dc7a4e29363";
  initSentry();
  const options = (Sentry.init as jest.Mock).mock.calls[0][0];

  expect(options.enableAutoSessionTracking).toBe(true);
  expect(options.sendDefaultPii).toBe(false);
  expect(options.beforeBreadcrumb({ category: "fetch", data: { code } })).toBeNull();

  const result = await options.beforeSend({
    message: `Lookup failed for ${code}`,
    exception: { values: [{ value: `Lookup failed for ${code.toUpperCase()}` }] },
    request: { data: { lookupToken: code } },
    extra: { code },
    user: { id: code },
  });
  expect(JSON.stringify(result)).not.toMatch(new RegExp(code, "i"));
  expect(result.request).toBeUndefined();
  expect(result.message).toBe("Lookup failed for [lookup code]");
});
