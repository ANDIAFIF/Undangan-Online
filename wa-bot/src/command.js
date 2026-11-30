export const MAX_NAME_LENGTH = 60;

/**
 * Ambil nama dari pesan ".undangan <nama>".
 * Hasil: { name } kalau valid, { error } kalau formatnya benar tapi namanya tidak valid,
 * atau null kalau pesannya bukan command ini.
 * @param {string | null | undefined} text
 */
export function parseCommand(text) {
  if (typeof text !== "string") return null;
  const match = /^\s*\.undangan(?:\s+([\s\S]*))?$/i.exec(text);
  if (!match) return null;

  const name = (match[1] || "").replace(/\s+/g, " ").trim();
  if (!name) return { error: "empty" };
  if (name.length > MAX_NAME_LENGTH) return { error: "too_long" };
  if (!/[\p{L}\p{N}]/u.test(name)) return { error: "invalid" };
  return { name };
}
