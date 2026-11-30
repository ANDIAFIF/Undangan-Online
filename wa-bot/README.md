# Bot WhatsApp `.undangan <nama>`

Siapa pun yang mengirim `.undangan Afif` ke nomor WhatsApp yang ditautkan akan menerima teks undangan dengan link personal. Tamu otomatis masuk ke database website utama dan muncul di `/admin/tamu` dengan catatan "via WhatsApp bot".

- Pemilik nomor juga bisa mengetik `.undangan Budi` di chat teman. Balasan undangan dikirim ke chat itu.
- Grup, status, dan saluran diabaikan.
- Orang lain dibatasi 3 command per 10 menit dan 15 per hari. Pemilik nomor tidak dibatasi.
- Kirim ulang nama yang sama dari nomor yang sama akan memakai link lama, tidak membuat tamu dobel.
- Kata-kata balasan ada di `src/template.js`.

Bot memakai Baileys (WhatsApp Web tidak resmi) sebagai perangkat tertaut. Jangan dipakai untuk kirim pesan massal, karena WhatsApp bisa membatasi nomornya.

## Cara kerja

```
WhatsApp ⇄ wa-bot (undangan-wa.service)
              │ POST http://127.0.0.1:3000/api/bot/guests  (header x-bot-token)
              ▼
           app Next.js (undangan.service) → PostgreSQL
```

## Environment (`/opt/undangan/wa-bot.env`)

| Nama | Isi |
|---|---|
| `BOT_TOKEN` | Sama persis dengan `BOT_TOKEN` di `/opt/undangan/app/.env` (≥32 karakter) |
| `APP_URL` | `http://127.0.0.1:3000` |
| `WA_NUMBER` | Nomor WA format internasional tanpa `+`, contoh `6281234567890` (hanya untuk pairing pertama) |
| `AUTH_DIR` | `/opt/undangan/wa-bot-auth` (sesi login WA, rahasia, jangan dibagikan) |
| `COMMAND` | Opsional. Default `undangan`. Bisa beberapa, pisahkan koma: `undang,undangan` |
| `TEMPLATE` | Opsional. `utama` (default, "Assalamualaikum ...") atau `formal` ("Kepada Yth. ...") |

Bot untuk app2 (`.undang`, teks formal) punya salinan sendiri di branch `main`, folder `wa-bot/`.

## Perintah

```bash
npm ci          # install
npm test        # tes parser, template, rate limit
npm start       # jalankan bot (di VPS lewat systemd)
```

Login pertama: lihat `journalctl -u undangan-wa -f`, ambil `KODE PAIRING`, lalu di HP buka WhatsApp → Perangkat tertaut → Tautkan perangkat → Tautkan dengan nomor telepon.

Kalau sesi logout: `systemctl stop undangan-wa`, hapus isi `/opt/undangan/wa-bot-auth`, lalu start lagi untuk pairing ulang.
