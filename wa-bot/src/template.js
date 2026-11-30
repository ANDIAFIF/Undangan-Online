/**
 * Teks balasan undangan. Pilih lewat env TEMPLATE (default "utama").
 * Ubah kata-katanya di sini.
 */
export const TEMPLATES = {
  utama: (name, link) =>
    [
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
    ].join("\n"),

  formal: (name, link) =>
    [
      "Kepada Yth.",
      "Bapak/Ibu/Saudara/i",
      name,
      "___________________",
      "",
      "Tanpa mengurangi rasa hormat, perkenankan kami mengundang Bapak/Ibu/Saudara/i, teman sekaligus sahabat, untuk menghadiri acara pernikahan anak kami.",
      "",
      "Berikut link undangan kami, untuk info lengkap dari acara, bisa kunjungi :",
      "",
      link,
      "",
      "Merupakan suatu kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan untuk hadir dan memberikan doa restu.",
      "",
      "Terima Kasih",
      "__________________",
    ].join("\n"),
};

/**
 * @param {string} name
 * @param {string} link
 * @param {keyof typeof TEMPLATES} template
 */
export function buildMessage(name, link, template = "utama") {
  const fn = TEMPLATES[template];
  if (!fn) throw new Error(`TEMPLATE tidak dikenal: ${template}`);
  return fn(name, link);
}

/** @param {string} command command utama tanpa titik, contoh "undangan" */
export function botMessages(command = "undangan") {
  return {
    usage: `Format: .${command} <nama>\nContoh: .${command} Afif`,
    tooLong: "Namanya kepanjangan, maksimal 60 huruf ya.",
    invalid: `Namanya belum valid, coba tulis ulang ya.\nContoh: .${command} Afif`,
    limited: "Tunggu sebentar ya, coba lagi beberapa menit lagi.",
    failed: "Maaf, undangan belum bisa dibuat. Coba lagi nanti ya.",
  };
}
