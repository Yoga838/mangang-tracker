# Magang Lokal

Cek status lamaran magang / MagangHub Kemnaker **100% lokal**. Login di browser resmi Kemnaker, data gak pernah ninggalin PC sendiri.

## Kenapa ada
- Situs pihak ketiga kayak MagangKita minta email+password SIAPkerja, trus server mereka yang login ke akun kamu. Risiko.
- Tool ini kebalikannya: **browser kamu** yang login ke situs resmi, password nggak pernah lewat kode ini.
- Cocok buat ngecek status lamaran ("Diterima / Ditolak / Lolos Seleksi") buat diri sendiri atau temen yang mau jalanin di mesin masing-masing.

## Cara kerja
1. `node server.js` → buka `http://127.0.0.1:3000`.
2. Klik **Login Langsung (API Resmi)** → browser asli (Edge/Chrome) kebuka ke login resmi Kemnaker (NACO/SIAPkerja). Kamu login sendiri di situ — password nggak pernah lewat app ini.
3. Habis login, app baca **token akses** dari browser dan panggil API resmi MagangHub (`maganghub.kemnaker.go.id/be/v1/api/my-program-participants`) → status lamaran muncul kayak dashboard profil MagangKita (Diterima / Diterima di Perusahaan Lain / Dibatalkan, dll).
4. Sesi disimpen di `.session/` — run berikutnya langsung muncul tanpa login ulang.
5. **Mode Lanjutan (Capture)** di bawah: semua respons dari `api.kemnaker.go.id`, `maganghub.kemnaker.go.id`, `siapkerja.kemnaker.go.id` di-rekam (intercept Playwright) buat debugging. Raw data bisa dibuka di sana.
5. Buka halaman **Pemagangan** (skillhub.kemnaker.go.id/magang) juga — status **ACC/Diterima** (yang ditampilin MagangKita) datanya dari API Pemagangan (pi.kemnaker.go.id/magang/v1/), bukan dari dashboard MagangHub yang cuma nunjukin submitted/canceled.

## Install & jalan
```
npm install
npm start
```
Buka `http://127.0.0.1:3000`.

Syarat:
- Node.js 18+
- Microsoft Edge (default, udah kepasang di Windows) atau Chrome. Kalo dua-duanya nggak ada, `npx playwright install chromium`.

## Yang disimpen lokal
| Path | Isi |
|---|---|
| `.session/` | Profil browser + cookie sesi SIAPkerja (untuk run berikutnya, biar gak login ulang) |
| `data/captured.jsonl` | Rekaman respons API (JSON) yang ke-intercept |

Dua folder itu di-`gitignore`, jangan di-push ke GitHub. Kalau mau bersihin sesi: hapus folder `.session/`.

## Sumber data (hasil analisis langsung)
Ini resep yang dipakai MagangKita — ditemukan dari sesi login asli:

- **Bukan scraping HTML.** Mereka pake API resmi Laravel backend MagangHub: `https://maganghub.kemnaker.go.id/be/v1/api/*`
- **Auth**: login ke akun Kemnaker (NACO — `account.kemnaker.go.id`) pakai email+password SIAPkerja kamu, dapet **JWT access token**, dikirim sebagai `Authorization: Bearer <token>`.
- **Endpoint status**:
  - `GET /be/v1/api/my-program-participants` → daftar peserta program magang + `id_status_seleksi`
  - `GET /be/v1/api/list/status-selection` (publik) → mapping status: `1=Terdaftar, 2=Diterima, 3=Tidak Diterima, 4=Diterima di Perusahaan Lain, 5=Dibatalkan`
  - `GET /be/v1/api/users/me` → profil
- Dashboard resmi (Next.js) render dari API lain yang cuma nunjukin `submitted`/`canceled` — makanya status **Diterima** gak muncul di UI resmi, padahal datanya udah ada di API `/be`.

## Batasan (jujur)
- **Nggak bisa bikin akun atau cek akun orang lain.** Status cuma ada di balik login masing-masing.
- Endpoint "status" beda-beda per program (MagangHub nasional vs Pemagangan SIAPkerja). Tool ini nggak hardcode endpoint — dia rekam semua API call, jadi apapun yang kepanggil ke-rekam. Status auto-detect dari field bernama `status`/`hasil` + teks "Diterima/Ditolak/Lolos".
- Halaman dashboard MagangHub di-render server (Next.js), jadi API-nya nggak keliatan dari browser. Solusi: tombol **Rekam Ulang Dashboard** — HTML halaman di-scan teksnya (RSC payload ikut ke-scan).\n- Status **Diterima/ACC** yang ada di MagangKita tapi gak di dashboard MagangHub: sumbernya API Pemagangan (magang/v1) yang dipake app skillhub.kemnaker.go.id/magang. App-nya SPA, jadi API call-nya ke-capture otomatis pas kamu buka halaman itu — cukup klik **Buka Pemagangan (SkillHub)** habis login.
- Kalau status belum ketemu otomatis, buka **Capture API** dan cari JSON yang relevan secara manual.

## Keamanan
- Server cuma listen di `127.0.0.1` — jangan di-expose ke jaringan.
- Kode pendek dan terbuka, audit aja: `server.js` cuma dua hal — buka browser + rekam respons HTTP ke domain Kemnaker.
- `MK_HEADLESS=1 npm start` kalo mau mode headless (browser nggak muncul).

## Disclaimer
Buat cek akun sendiri, sesuai ToS resmi Kemnaker. Jangan buat narik data massal atau akun orang lain.

## License
MIT
