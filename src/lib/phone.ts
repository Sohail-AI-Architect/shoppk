// Pakistani mobile number helpers.
// Accepts: 03XXXXXXXXX, +923XXXXXXXXX, 923XXXXXXXXX, 3XXXXXXXXX (+ spaces/dashes).
// Stored/canonical form: 03XXXXXXXXX.

export function cleanPkPhone(input: string): string {
  return input.trim().replace(/[\s\-().]/g, "");
}

export function isValidPkPhone(input: string): boolean {
  return /^(?:(?:\+92)|92|0)?3\d{9}$/.test(cleanPkPhone(input));
}

export function normalizePkPhone(input: string): string {
  const raw = cleanPkPhone(input);
  if (!raw) return "";
  if (/^\+92\d{10}$/.test(raw)) return `0${raw.slice(3)}`;
  if (/^92\d{10}$/.test(raw)) return `0${raw.slice(2)}`;
  if (/^0\d{10}$/.test(raw)) return raw;
  if (/^3\d{9}$/.test(raw)) return `0${raw}`;
  return raw;
}

export const PK_PHONE_INVALID_MSG =
  "Enter a valid PK mobile number (e.g. 03001234567 or +923001234567)";
