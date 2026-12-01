import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  fetchLatestWaWebVersion,
  isJidBroadcast,
  isJidGroup,
  isJidNewsletter,
  isJidStatusBroadcast,
  isPnUser,
  jidDecode,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import pino from "pino";
import { parseCommand, parseCommandList } from "./command.js";
import { buildMessage, botMessages, TEMPLATES } from "./template.js";
import { createRateLimiter } from "./rate-limit.js";
import { requestGuest } from "./api.js";

const config = {
  appUrl: process.env.APP_URL || "http://127.0.0.1:3001",
  token: process.env.BOT_TOKEN || "",
  waNumber: (process.env.WA_NUMBER || "").replace(/\D/g, ""),
  authDir: process.env.AUTH_DIR || "/opt/undangan/wa-bot2-auth",
  commands: ["undangan"],
  template: process.env.TEMPLATE || "formal",
  // app2: tanpa batas command. Isi RATE_LIMIT=on kalau suatu saat mau dibatasi lagi.
  rateLimit: process.env.RATE_LIMIT === "on",
};

const log = pino({ level: process.env.LOG_LEVEL || "info" });

if (!/^\d{10,15}$/.test(config.waNumber)) {
  const raw = process.env.WA_NUMBER;
  log.fatal(
    `WA_NUMBER tidak valid (terbaca: "${raw ?? ""}"). Isi nomor lengkap format 62..., contoh WA_NUMBER=6281234567890`,
  );
  process.exit(1);
}
if (config.token.length < 32) {
  log.fatal("BOT_TOKEN kosong atau kurang dari 32 karakter");
  process.exit(1);
}
try {
  config.commands = parseCommandList(process.env.COMMAND, "undang,undangan");
} catch (err) {
  log.fatal(err.message);
  process.exit(1);
}
if (!Object.hasOwn(TEMPLATES, config.template)) {
  log.fatal(`TEMPLATE tidak dikenal: ${config.template} (pilihan: ${Object.keys(TEMPLATES).join(", ")})`);
  process.exit(1);
}
const MESSAGES = botMessages(config.commands[0]);
log.info({ commands: config.commands, template: config.template, appUrl: config.appUrl, rateLimit: config.rateLimit }, "konfigurasi bot");

const limiter = createRateLimiter();

// Cegah satu pesan diproses dua kali (misal saat reconnect).
const seenIds = new Set();
function seen(id) {
  if (!id) return false;
  if (seenIds.has(id)) return true;
  seenIds.add(id);
  if (seenIds.size > 2000) seenIds.delete(seenIds.values().next().value);
  return false;
}

/** Ambil teks dari pesan, termasuk pesan sementara / sekali lihat. */
function messageText(message) {
  let m = message;
  for (let i = 0; i < 3 && m; i++) {
    const inner = m.ephemeralMessage?.message || m.viewOnceMessage?.message || m.viewOnceMessageV2?.message;
    if (!inner) break;
    m = inner;
  }
  return m?.conversation || m?.extendedTextMessage?.text || null;
}

/** Nomor HP (hanya angka) dari JID nomor telepon; null kalau WhatsApp cuma kasih LID. */
function phoneFromKey(key) {
  for (const jid of [key.remoteJid, key.remoteJidAlt]) {
    if (jid && isPnUser(jid)) return jidDecode(jid)?.user || null;
  }
  return null;
}

function maskPhone(phone) {
  return phone ? `${phone.slice(0, 4)}***${phone.slice(-2)}` : "lid";
}

// Balasan yang sudah dikirim disimpan sebentar: kalau HP penerima gagal membuka pesannya
// ("Menunggu pesan ini"), WhatsApp minta kirim ulang lewat getMessage.
const sentMessages = new Map();
function rememberSent(sent) {
  if (!sent?.key?.id || !sent.message) return;
  sentMessages.set(sent.key.id, sent.message);
  if (sentMessages.size > 1000) sentMessages.delete(sentMessages.keys().next().value);
}

// Pesan yang mirip command tapi formatnya salah, misal "undangan Budi" tanpa titik.
const NEAR_MISS = /^\W{0,3}(undang|undangan)\b/i;

async function handleMessage(sock, msg) {
  const jid = msg.key.remoteJid;
  if (!jid) return;
  if (isJidGroup(jid) || isJidStatusBroadcast(jid) || isJidBroadcast(jid) || isJidNewsletter(jid)) return;
  if (!msg.message) {
    // Pesan teman yang gagal didekripsi tiba tanpa isi; WhatsApp akan mengirim ulang otomatis.
    if (msg.messageStubType) {
      log.warn({ chat: maskPhone(phoneFromKey(msg.key)), stub: msg.messageStubParameters?.[0] }, "pesan masuk gagal dibuka (menunggu kirim ulang)");
    }
    return;
  }

  const text = messageText(msg.message);
  const cmd = parseCommand(text, config.commands);
  if (!cmd) {
    if (text && NEAR_MISS.test(text)) log.info({ chat: maskPhone(phoneFromKey(msg.key)) }, "pesan mirip command tapi formatnya salah (diabaikan)");
    return;
  }

  const fromMe = Boolean(msg.key.fromMe);
  const reply = async (text) => {
    const sent = await sock.sendMessage(jid, { text }, fromMe ? undefined : { quoted: msg });
    rememberSent(sent);
    return sent;
  };

  if (!fromMe && config.rateLimit) {
    const verdict = limiter.check(jid);
    if (verdict !== "ok") log.info({ chat: maskPhone(phoneFromKey(msg.key)), verdict }, "kena batas command");
    if (verdict === "silent") return;
    if (verdict === "limited") return reply(MESSAGES.limited);
  }

  if (cmd.error === "empty") return reply(MESSAGES.usage);
  if (cmd.error === "too_long") return reply(MESSAGES.tooLong);
  if (cmd.error) return reply(MESSAGES.invalid);

  // fromMe: pemilik nomor mengetik di chat teman -> tamu = teman itu (remoteJid).
  const phone = phoneFromKey(msg.key);
  try {
    const guest = await requestGuest({ appUrl: config.appUrl, token: config.token, name: cmd.name, phone });
    await reply(buildMessage(guest.name, guest.link, config.template));
    log.info({ chat: maskPhone(phone), fromMe, existing: guest.existing }, "undangan terkirim");
  } catch (err) {
    log.error({ chat: maskPhone(phone), err: err.message }, "gagal membuat undangan");
    await reply(MESSAGES.failed).catch(() => {});
  }
}

const APPEND_MAX_AGE_MS = 5 * 60 * 1000;

// Kode pairing WhatsApp cepat kedaluwarsa; kalau belum dipakai, bikin kode baru otomatis.
const PAIRING_REFRESH_MS = Number(process.env.PAIRING_REFRESH_SECONDS || 180) * 1000;

/** Nomor yang tersimpan di sesi login (kalau ada). */
function sessionNumber(creds) {
  const id = creds?.me?.id;
  return id ? jidDecode(id)?.user || null : null;
}

/** Hapus isi folder sesi supaya bisa pairing ulang dari nol. */
async function clearSession(reason) {
  log.warn(`${reason} -> sesi lama dihapus, minta kode pairing baru`);
  const entries = await readdir(config.authDir).catch(() => []);
  await Promise.all(entries.map((e) => rm(join(config.authDir, e), { recursive: true, force: true })));
}

/**
 * Versi WhatsApp Web yang dipakai saat login. Versi bawaan Baileys cepat basi dan
 * ditolak WhatsApp dengan status 405, jadi ambil versi terbaru langsung dari web.whatsapp.com.
 * Bisa dipaksa lewat env WA_VERSION, contoh WA_VERSION=2.3000.1056653580
 */
async function waVersion() {
  const forced = (process.env.WA_VERSION || "").split(".").map(Number);
  if (forced.length === 3 && forced.every(Number.isInteger)) return forced;
  for (const fetchVersion of [fetchLatestWaWebVersion, fetchLatestBaileysVersion]) {
    try {
      const { version, isLatest } = await fetchVersion();
      if (isLatest) {
        log.info(`Versi WhatsApp Web ${version.join(".")}`);
        return version;
      }
    } catch {}
  }
  log.warn("Gagal ambil versi WhatsApp Web terbaru, pakai versi bawaan Baileys");
  return undefined;
}

async function start() {
  let { state, saveCreds } = await useMultiFileAuthState(config.authDir);

  // Ganti nomor di WA_NUMBER -> sesi nomor lama tidak dipakai lagi.
  const saved = sessionNumber(state.creds);
  if (config.waNumber && saved && saved !== config.waNumber) {
    await clearSession(`Nomor di sesi (${maskPhone(saved)}) beda dengan WA_NUMBER (${maskPhone(config.waNumber)})`);
    ({ state, saveCreds } = await useMultiFileAuthState(config.authDir));
  }

  const version = await waVersion();

  const sock = makeWASocket({
    ...(version ? { version } : {}),
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, log.child({ level: "warn" })) },
    logger: log.child({ module: "baileys", level: "warn" }),
    browser: Browsers.ubuntu("Chrome"),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    getMessage: async (key) => sentMessages.get(key.id),
  });

  // Baileys cuma minta 1 batch (100) antrean offline. Nomor ramai (banyak grup) punya
  // antrean lebih panjang, dan pesan baru tertahan di belakangnya -> bot terlihat "tuli".
  // Minta batch berikutnya sampai WhatsApp bilang antrean habis.
  let offlineDone = false;
  let offlineTimer = null;
  sock.ws.on("CB:ib,,offline", (node) => {
    offlineDone = true;
    clearInterval(offlineTimer);
    const count = node?.content?.find?.((c) => c.tag === "offline")?.attrs?.count;
    log.info(`Antrean pesan offline selesai (${count ?? "?"} item), siap menerima command`);
  });
  function pumpOffline() {
    if (offlineDone || offlineTimer) return;
    let tries = 0;
    offlineTimer = setInterval(() => {
      if (offlineDone || closed || ++tries > 60) return clearInterval(offlineTimer);
      sock
        .sendNode({ tag: "ib", attrs: {}, content: [{ tag: "offline_batch", attrs: { count: "100" } }] })
        .catch(() => {});
    }, 5000);
  }

  let pairingRequested = false;
  let refreshTimer = null;
  let closed = false;

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    if (qr && !sock.authState.creds.registered && !pairingRequested) {
      pairingRequested = true;
      try {
        const code = await sock.requestPairingCode(config.waNumber);
        const minutes = Math.round(PAIRING_REFRESH_MS / 60000);
        log.info(`KODE PAIRING untuk ${maskPhone(config.waNumber)}: ${code}  -> WhatsApp > Perangkat tertaut > Tautkan dengan nomor telepon (kode baru otomatis tiap ${minutes} menit)`);
        refreshTimer = setTimeout(() => {
          if (!closed && !sock.authState.creds.registered) {
            log.info("Kode pairing belum dipakai, bikin kode baru...");
            sock.end(new Error("pairing-refresh"));
          }
        }, PAIRING_REFRESH_MS);
      } catch (err) {
        log.error({ err: err.message }, "gagal minta kode pairing, coba lagi dalam 10 detik");
        setTimeout(() => !closed && sock.end(new Error("pairing-retry")), 10_000);
      }
    }

    if (connection === "open") {
      clearTimeout(refreshTimer);
      log.info("Bot WhatsApp tersambung");
      pumpOffline();
    }

    if (connection === "close") {
      if (closed) return;
      closed = true;
      clearTimeout(refreshTimer);
      clearInterval(offlineTimer);
      const status = lastDisconnect?.error?.output?.statusCode;
      if (status === DisconnectReason.loggedOut) {
        await clearSession("Sesi WhatsApp logout / pairing ditolak");
      } else {
        log.warn({ status }, "koneksi putus, sambung ulang dalam 5 detik");
      }
      setTimeout(() => start().catch((e) => log.error({ err: e.message }, "gagal sambung ulang")), 5000);
    }
  });

  sock.ev.on("messages.upsert", ({ messages, type }) => {
    for (const msg of messages) {
      // Pesan yang masuk saat bot baru nyambung / antrean offline datang sebagai "append".
      // Ambil yang masih baru (5 menit terakhir), dari siapa pun; pesan lama hasil sinkron diabaikan.
      const sentAt = Number(msg.messageTimestamp || 0) * 1000;
      const fresh = type === "notify" || (type === "append" && Date.now() - sentAt < APPEND_MAX_AGE_MS);
      const jid = msg.key.remoteJid || "";
      if (!isJidGroup(jid) && !isJidStatusBroadcast(jid) && !isJidNewsletter(jid)) {
        // Jejak pesan pribadi (tanpa isi pesan) untuk melacak kenapa bot tidak membalas.
        const text = msg.message ? messageText(msg.message) : null;
        log.info(
          {
            type,
            fresh,
            fromMe: Boolean(msg.key.fromMe),
            chat: jid.split("@")[1] || "?",
            isi: msg.message ? (text == null ? "bukan-teks" : text.trim().startsWith(".") ? "diawali-titik" : "teks-biasa") : `kosong(stub ${msg.messageStubType ?? "-"})`,
          },
          "pesan pribadi masuk",
        );
      }
      if (!fresh || seen(msg.key.id)) continue;
      handleMessage(sock, msg).catch((err) => log.error({ err: err.message }, "error memproses pesan"));
    }
  });
}

start().catch((err) => {
  log.fatal({ err: err.message }, "bot gagal start");
  process.exit(1);
});
