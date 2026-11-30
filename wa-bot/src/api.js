/**
 * Minta app Next.js membuat (atau mengambil ulang) tamu.
 * @param {{ appUrl: string, token: string, name: string, phone: string | null, fetchImpl?: typeof fetch }} opts
 * @returns {Promise<{ name: string, link: string, existing: boolean }>}
 */
export async function requestGuest({ appUrl, token, name, phone, fetchImpl = fetch }) {
  const res = await fetchImpl(`${appUrl.replace(/\/+$/, "")}/api/bot/guests`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-bot-token": token },
    body: JSON.stringify({ name, phone }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok || typeof data.link !== "string") {
    throw new Error(`API ${res.status}: ${data.error || "respon tidak valid"}`);
  }
  return { name: data.name, link: data.link, existing: Boolean(data.existing) };
}
