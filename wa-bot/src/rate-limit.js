/**
 * Batas command per pengirim, disimpan di memori (reset saat bot restart).
 * check() -> "ok" | "limited" (kirim peringatan sekali) | "silent" (sudah diperingatkan, diam saja)
 */
export function createRateLimiter({
  shortMax = 3,
  shortWindowMs = 10 * 60 * 1000,
  dailyMax = 15,
  dayMs = 24 * 60 * 60 * 1000,
  now = () => Date.now(),
} = {}) {
  /** @type {Map<string, { hits: number[], warnedUntil: number }>} */
  const senders = new Map();

  return {
    /** @param {string} sender */
    check(sender) {
      const t = now();
      const rec = senders.get(sender) || { hits: [], warnedUntil: 0 };
      rec.hits = rec.hits.filter((h) => t - h < dayMs);

      const recent = rec.hits.filter((h) => t - h < shortWindowMs).length;
      if (recent >= shortMax || rec.hits.length >= dailyMax) {
        senders.set(sender, rec);
        if (t < rec.warnedUntil) return "silent";
        rec.warnedUntil = t + shortWindowMs;
        return "limited";
      }

      rec.hits.push(t);
      rec.warnedUntil = 0;
      senders.set(sender, rec);
      if (senders.size > 5000) senders.delete(senders.keys().next().value);
      return "ok";
    },
  };
}
