import { normalizeManualInput, parseQrPayload } from "@/lib/qr";

const token = "2b197e95df465c3a90960dc7a4e29363";

it("parses raw and app QR codes", () => {
  expect(parseQrPayload(token)).toBe(token);
  expect(parseQrPayload(`ewarranty://w/${token.toUpperCase()}`)).toBe(token);
});

it.each(["", "SN-2025-0001", "WIFI:S:home;T:WPA;P:secret;;", `https://example.com/w/${token}`])(
  "rejects unrelated QR payload %s",
  (raw) => expect(parseQrPayload(raw)).toBeNull(),
);

it("normalizes manual codes without accepting app URLs or whitespace inside a code", () => {
  expect(normalizeManualInput(`  ${token.toUpperCase()}  `)).toBe(token);
  expect(normalizeManualInput(`ewarranty://w/${token}`)).toBeNull();
  expect(normalizeManualInput(`${token.slice(0, 12)} ${token.slice(12)}`)).toBeNull();
});
