import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCommand } from "./command.js";
import { buildMessage } from "./template.js";
import { createRateLimiter } from "./rate-limit.js";
import { requestGuest } from "./api.js";

test("parseCommand mengenali .undangan <nama>", () => {
  assert.deepEqual(parseCommand(".undangan AFIF"), { name: "AFIF" });
  assert.deepEqual(parseCommand("  .Undangan   Bapak  Andi \n"), { name: "Bapak Andi" });
  assert.deepEqual(parseCommand(".undangan"), { error: "empty" });
  assert.deepEqual(parseCommand(".undangan   "), { error: "empty" });
  assert.deepEqual(parseCommand(".undangan !!!"), { error: "invalid" });
  assert.deepEqual(parseCommand(`.undangan ${"a".repeat(61)}`), { error: "too_long" });
  assert.equal(parseCommand("halo .undangan Afif"), null);
  assert.equal(parseCommand(".undangannya Afif"), null);
  assert.equal(parseCommand(null), null);
});

test("buildMessage memakai nama dan link", () => {
  const text = buildMessage("AFIF", "https://contoh.id/x?to=afif-abcd");
  assert.ok(text.startsWith("Assalamualaikum AFIF\n"));
  assert.ok(text.includes("\nhttps://contoh.id/x?to=afif-abcd\n"));
  assert.ok(text.endsWith("See you! 🤍"));
});

test("rate limiter: 3 per 10 menit, peringatan cuma sekali", () => {
  let t = 0;
  const rl = createRateLimiter({ now: () => t });
  assert.equal(rl.check("a"), "ok");
  assert.equal(rl.check("a"), "ok");
  assert.equal(rl.check("a"), "ok");
  assert.equal(rl.check("a"), "limited");
  assert.equal(rl.check("a"), "silent");
  assert.equal(rl.check("b"), "ok");
  t += 10 * 60 * 1000 + 1;
  assert.equal(rl.check("a"), "ok");
});

test("rate limiter: maksimal 15 per hari", () => {
  let t = 0;
  const rl = createRateLimiter({ now: () => t });
  for (let i = 0; i < 15; i++) {
    assert.equal(rl.check("a"), "ok");
    t += 11 * 60 * 1000;
  }
  assert.equal(rl.check("a"), "limited");
});

test("requestGuest mengirim token dan membaca link", async () => {
  let call;
  const fetchImpl = async (url, init) => {
    call = { url, init };
    return new Response(JSON.stringify({ ok: true, name: "AFIF", link: "https://x/y?to=z", existing: false }));
  };
  const res = await requestGuest({ appUrl: "http://127.0.0.1:3000/", token: "t", name: "AFIF", phone: null, fetchImpl });
  assert.equal(call.url, "http://127.0.0.1:3000/api/bot/guests");
  assert.equal(call.init.headers["x-bot-token"], "t");
  assert.deepEqual(res, { name: "AFIF", link: "https://x/y?to=z", existing: false });

  const failing = async () => new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  await assert.rejects(requestGuest({ appUrl: "http://a", token: "t", name: "x", phone: null, fetchImpl: failing }), /401/);
});
