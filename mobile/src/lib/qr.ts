const TOKEN_PATTERN = /^[a-f\d]{32}$/i;

export function normalizeManualInput(raw: string): string | null {
  const value = raw.trim();
  return TOKEN_PATTERN.test(value) ? value.toLowerCase() : null;
}

export function parseQrPayload(raw: string): string | null {
  const value = raw.trim();
  return normalizeManualInput(value.replace(/^ewarranty:\/\/w\//i, ""));
}
