/**
 * Teks balasan undangan. Ubah di sini kalau mau ganti kata-katanya.
 * @param {string} name
 * @param {string} link
 */
export function buildMessage(name, link) {
  return [
    `Assalamualaikum ${name}`,
    "",
    "Alhamdulillah, hari yang selama ini kami nantikan akhirnya semakin dekat. Dengan penuh kebahagiaan, kami ingin mengundang kamu untuk hadir di hari spesial kami.",
    "",
    "Berikut undangan online-nya, ya.",
    link,
    "",
    "Semoga bisa menyempatkan waktu untuk hadir dan menjadi bagian dari cerita bahagia kami.",
    "",
    "Mohon doa restunya. See you! 🤍",
  ].join("\n");
}

export const MESSAGES = {
  usage: "Format: .undangan <nama>\nContoh: .undangan Afif",
  tooLong: "Namanya kepanjangan, maksimal 60 huruf ya.",
  invalid: "Namanya belum valid, coba tulis ulang ya.\nContoh: .undangan Afif",
  limited: "Tunggu sebentar ya, coba lagi beberapa menit lagi.",
  failed: "Maaf, undangan belum bisa dibuat. Coba lagi nanti ya.",
};
