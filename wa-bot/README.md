# Bot WhatsApp app2 `.undang <nama>`

Bot untuk website app2 (`https://undangan.afifoundputri.my.id`, branch `main`, VPS `/opt/undangan/app2`, port 3001). Siapa pun yang mengirim `.undang Bapak Andi` (atau `.undangan Bapak Andi`) ke nomor WhatsApp bot ini menerima teks undangan formal ("Kepada Yth. ...") dengan link personal. Tamu otomatis masuk ke database app2 (`undangan2`) dan muncul di `/admin/tamu` dengan catatan "via WhatsApp bot".

- Pemilik nomor juga bisa mengetik `.undang Budi` di chat teman. Balasan undangan dikirim ke chat itu.
- Grup, status, dan saluran diabaikan.
- Tidak ada batas jumlah command (isi `RATE_LIMIT=on` di env kalau mau dibatasi 3 per 10 menit dan 15 per hari).
- Kirim ulang nama yang sama dari nomor yang sama akan memakai link lama, tidak membuat tamu dobel.
- Kata-kata balasan ada di `src/template.js` (template `formal`).

Bot memakai Baileys (WhatsApp Web tidak resmi) sebagai perangkat tertaut. Jangan dipakai untuk kirim pesan massal, karena WhatsApp bisa membatasi nomornya.

## Cara kerja

```
WhatsApp (nomor kedua) ⇄ wa-bot (undangan2-wa.service)
                            │ POST http://127.0.0.1:3001/api/bot/guests  (header x-bot-token)
                            ▼
                         app2 Next.js (undangan2.service) → PostgreSQL undangan2
```

## Environment (`/opt/undangan/wa-bot2.env`)

| Nama | Isi |
|---|---|
| `BOT_TOKEN` | Wajib. Sama persis dengan `BOT_TOKEN` di `/opt/undangan/app2/.env` (≥32 karakter) |
| `WA_NUMBER` | Wajib untuk pairing pertama. Format internasional tanpa `+`, contoh `6281234567890` |
| `APP_URL` | Opsional. Default `http://127.0.0.1:3001` |
| `AUTH_DIR` | Opsional. Default `/opt/undangan/wa-bot2-auth` (sesi login WA, rahasia) |
| `COMMAND` | Opsional. Default `undang,undangan` |
| `TEMPLATE` | Opsional. Default `formal`; pilihan lain `utama` |

## Perintah

```bash
npm ci          # install
npm test        # tes parser, template, rate limit
npm start       # jalankan bot (di VPS lewat systemd undangan2-wa)
```

Login pertama: lihat `journalctl -u undangan2-wa -f`, ambil `KODE PAIRING`, lalu di HP nomor kedua buka WhatsApp → Perangkat tertaut → Tautkan perangkat → Tautkan dengan nomor telepon.

Kalau sesi logout: `systemctl stop undangan2-wa`, hapus isi `/opt/undangan/wa-bot2-auth`, lalu start lagi untuk pairing ulang.
