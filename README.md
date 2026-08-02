# MagangLokal 🎯

Cek status lamaran **MagangHub / Pemagangan Kemnaker** langsung dari PC kamu — **100% lokal & aman**. Login di browser resmi Kemnaker, data nggak pernah ninggalin mesin kamu. Beda sama situs pihak ketiga kayak MagangKita yang minta email + password kamu dikirim ke server mereka.

---

## ✨ Fitur

- Login ke **situs resmi Kemnaker** (SIAPkerja ID) di browser kamu sendiri — password cuma sampai Kemnaker, **nggak pernah lewat app ini**.
- Status lamaran muncul otomatis kayak dashboard profil MagangKita:
  - ✅ **Diterima** (banner hijau + posisi & perusahaan)
  - ⚠️ Diterima di Perusahaan Lain / Terdaftar
  - ❌ Dibatalkan / Tidak Diterima
- Daftar semua lamaran MagangHub: logo perusahaan, posisi, tanggal daftar, status.
- Sesi disimpan lokal — login **sekali doang**, berikutnya langsung muncul.
- Baca langsung dari **API resmi MagangHub** (`maganghub.kemnaker.go.id/be/v1`).

---

## 🛠️ Cara Pasang (untuk pemula — Windows)

### Langkah 1: Install Node.js

1. Buka [https://nodejs.org](https://nodejs.org)
2. Klik tombol hijau **LTS** (versi paling stabil)
3. Buka file yang ke-download, klik **Next** terus sampai selesai (default aja, nggak usah diubah-ubah)
4. Selesai. (Kalo nggak yakin udah kepasang, buka cmd/terminal terus ketik `node -v` — kalo muncul angka versi, berarti udah jalan.)

### Langkah 2: Download project ini

**Pilihan A — Download ZIP (paling gampang):**
1. Buka halaman GitHub repo ini
2. Klik tombol hijau **<> Code** → pilih **Download ZIP**
3. Extract file ZIP-nya ke folder mana aja, misal `C:\MagangLokal`

**Pilihan B — Pakai Git (buat yang udah biasa):**
```
git clone <URL-REPO-MU>
cd magang-lokal
```

### Langkah 3: Buka terminal di folder project

1. Masuk ke folder hasil extract (`C:\MagangLokal`)
2. Klik **kanan** di area kosong folder → pilih **Open in Terminal** (atau "Buka di Terminal")
   - Kalo nggak ada, klik baris alamat di Windows Explorer, ketik `cmd`, tekan Enter.

### Langkah 4: Install & jalankan

Di terminal yang kebuka, ketik satu per satu:

```
npm install
npm start
```

Tunggu sampai muncul tulisan:
```
Magang Lokal jalan di http://127.0.0.1:3000
```

### Langkah 5: Buka & login

1. Buka browser (Chrome/Edge) → ketik alamat: **http://127.0.0.1:3000**
2. Klik tombol **Login Langsung (API Resmi)**
3. Jendela browser baru kebuka ke **halaman login resmi Kemnaker** → login pakai akun SIAPkerja kamu (email + password **SIAPkerja**, bukan password app ini)
4. Habis login, balik ke tab app → **status lamaran kamu muncul otomatis** 🎉

> **Catatan:** setelah ini, tiap `npm start`, status langsung muncul — nggak perlu login ulang.

---

## ❓ Kalo Ada Masalah

| Masalah | Solusi |
|---|---|
| `'npm' is not recognized` / npm gak dikenal | Node.js belum ke-install. Ulangi Langkah 1. |
| Muncul error "Tidak bisa buka browser" | Belum ada Edge/Chrome di PC. Install [Chrome](https://www.google.com/chrome/), atau ketik `npx playwright install chromium` lalu jalankan ulang `npm start`. |
| Port 3000 sudah dipakai | Jalankan dengan port lain: `PORT=3001 npm start` (Windows PowerShell: `$env:PORT=3001; npm start`), buka `http://127.0.0.1:3001` |
| Halaman status kosong | Pastikan udah klik **Login Langsung (API Resmi)** dan login beneran sampai balik ke halaman app. Coba klik tombol lagi. |
| Login muncul terus / tidak kembali | Tutup browser yang kebuka, klik **Tutup Browser** di app, trus ulangi Login. |
| Status ada tapi label beda | Kirim screenshot ke pengembang — label status diambil dari API resmi, tinggal disesuaikan. |
| MacOS | Buka folder → klik kanan → **New Terminal at Folder**, jalankan `npm install` + `npm start` yang sama. |

---

## 🔒 Privasi & Keamanan

- ✅ **Password nggak pernah disimpan** app ini. Login terjadi di halaman resmi Kemnaker.
- ✅ **Data nggak ke mana-mana** — token sesi & data lamaran disimpan lokal di folder `.session/` dan `data/`.
- ✅ **Server cuma listen di `127.0.0.1`** — cuma PC kamu yang bisa akses.
- ⚠️ Folder `.session/` berisi sesi login kamu (setara cookie browser). **Jangan di-upload/share**, dan jangan di-commit ke GitHub (sudah otomatis di-`gitignore`).
- Kode-nya pendek & terbuka — silakan diaudit: `server.js` cuma (1) buka browser, (2) panggil API resmi Kemnaker.

---

## ⚙️ Cara Kerja (buat yang penasaran)

1. Kamu login ke **NACO / SIAPkerja** (sistem SSO resmi Kemnaker) di browser.
2. App ambil **token akses** dari sesi browser kamu (masih di PC kamu).
3. Token dipakai buat panggil API resmi:
   - `GET maganghub.kemnaker.go.id/be/v1/api/my-program-participants` → daftar lamaran + `id_status_seleksi`
   - `GET maganghub.kemnaker.go.id/be/v1/api/list/status-selection` → label status (`1=Terdaftar, 2=Diterima, 3=Tidak Diterima, 4=Diterima di Perusahaan Lain, 5=Dibatalkan`)
   - `GET maganghub.kemnaker.go.id/be/v1/api/users/me` → profil
4. Status ditampilkan. **Ini API yang sama yang dipakai MagangKita** — bedanya di sini token & data nggak ninggalin PC kamu.

> Sumber: hasil analisis langsung terhadap alur MagangKita (sesi login, JWT, dan endpoint API resmi yang mereka panggil).

---

## ⚖️ Disclaimer

- Buat ngecek **akun kamu sendiri** — ikuti ketentuan penggunaan resmi Kemnaker.
- Jangan dipakai buat akses akun orang lain atau narik data massal.
- App ini cuma alat bantu lihat data yang memang punya kamu di sistem resmi.

## 📄 License

MIT
