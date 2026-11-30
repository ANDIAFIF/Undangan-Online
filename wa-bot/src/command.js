export const MAX_NAME_LENGTH = 60;

/** "undang, undangan" -> ["undang", "undangan"] (tanpa titik, huruf kecil). */
export function parseCommandList(value, fallback = "undangan") {
  const list = String(value || fallback)
    .split(",")
    .map((c) => c.trim().replace(/^\.+/, "").toLowerCase())
    .filter(Boolean);
  if (list.length === 0 || list.some((c) => !/^[a-z0-9_-]+$/.test(c))) {
    throw new Error(`COMMAND tidak valid: ${value}`);
  }
  return list;
}

/**
 * Ambil nama dari pesan ".<command> <nama>".
 * Hasil: { name } kalau valid, { error } kalau formatnya benar tapi namanya tidak valid,
 * atau null kalau pesannya bukan salah satu command ini.
 * @param {string | null | undefined} text
 * @param {string[]} commands
 */
export function parseCommand(text, commands = ["undangan"]) {
  if (typeof text !== "string") return null;
  // Karakter tak terlihat (dari copy-paste / keyboard HP) dibuang dulu.
  const clean = text.replace(/[​-‏‪-‮⁠﻿]/g, "");
  const names = commands.map((c) => c.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")).join("|");
  // Titik boleh diikuti spasi (". undangan"), keyboard HP sering menambah spasi otomatis.
  const match = new RegExp(`^\\s*[.\\u3002\\uFF0E]\\s*(?:${names})(?:\\s+([\\s\\S]*))?$`, "i").exec(clean);
  if (!match) return null;

  const name = (match[1] || "").replace(/\s+/g, " ").trim();
  if (!name) return { error: "empty" };
  if (name.length > MAX_NAME_LENGTH) return { error: "too_long" };
  if (!/[\p{L}\p{N}]/u.test(name)) return { error: "invalid" };
  return { name };
}
