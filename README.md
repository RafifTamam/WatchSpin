# WatchSpin

## Deskripsi Aplikasi

WatchSpin adalah aplikasi web untuk menyimpan wishlist film dan series, lalu memilih tontonan malam ini lewat **weighted card roulette**. Arsitektur aplikasi sepenuhnya static di sisi frontend: data wishlist disimpan per pengguna di `localStorage`, sedangkan pencarian TMDB memakai Vercel Serverless Function agar API key tetap aman di server.

## Fitur Utama

- Dua tampilan dengan counter real-time: **Wishlist** (Belum Ditonton + Sedang Ditonton) dan **Sudah Ditonton** (Selesai).
- Pencarian, filter kategori/genre/platform/status, serta sorting Terbaru, Prioritas, Abjad, dan Rating.
- Tambah dan edit tontonan lewat pencarian TMDB atau input manual.
- Rating pribadi 1–10, catatan, status tontonan, dan prioritas (Tinggi/Sedang/Rendah).
- Spin berbobot prioritas di browser: **Tinggi ×5**, **Sedang ×3**, **Rendah ×1**; item berstatus **Selesai** tidak ikut diputar.
- Animasi roulette 15 kartu dengan pemenang di kartu tengah, lengkap dengan aksi mulai tonton, putar ulang, dan hapus.
- Data tersimpan otomatis di browser dan tetap ada setelah reload.
- Tampilan responsif untuk desktop, tablet, dan seluler, termasuk dukungan `prefers-reduced-motion`.

## Teknologi

- **Frontend:** HTML, CSS, dan JavaScript vanilla tanpa framework.
- **Penyimpanan:** `localStorage` browser dengan key `watchspin_items_v1`; tidak ada database atau backend aplikasi.
- **TMDB API:** Vercel Serverless Function `api/tmdb/search.js` (Node.js 20+, ESM) sebagai proxy agar `TMDB_API_KEY` tidak terekspos ke browser.
- **Deployment:** Vercel static hosting untuk folder `public/` dan file-based routing untuk folder `api/`.

## Struktur Folder

```text
watchspin/
├── api/
│   └── tmdb/
│       └── search.js   # Serverless proxy TMDB
├── public/
│   ├── index.html      # Markup halaman
│   ├── styles.css      # Design system dan tampilan
│   └── app.js          # UI, localStorage, filter, dan spin
├── .env.example
├── package.json
├── vercel.json
└── README.md
```

Vercel otomatis menyajikan isi `public/` sebagai static files dan memetakan `api/tmdb/search.js` ke endpoint `/api/tmdb/search`. Konfigurasi `vercel.json` hanya mengatur clean URL dan batas durasi function.

## Cara Menjalankan Lokal

1. Pastikan Node.js 20 atau lebih baru sudah terpasang.
2. Pasang dependency (tidak ada dependency runtime):

   ```bash
   cd watchspin
   npm install
   ```

3. Salin `.env.example` menjadi `.env`, lalu isi API key TMDB bila ingin mengaktifkan pencarian otomatis:

   ```bash
   # Windows
   copy .env.example .env

   # macOS / Linux
   cp .env.example .env
   ```

4. Jalankan Vercel dev server:

   ```bash
   npx vercel dev
   ```

   Atau gunakan `npm run dev`. Buka alamat yang ditampilkan Vercel (default <http://localhost:3000>).

### Alternatif static server

Frontend juga bisa dijalankan tanpa Vercel, misalnya:

```bash
npx serve public
```

 Pada mode ini seluruh fitur CRUD, filter, dan spin tetap berjalan karena datanya lokal. Hanya pencarian TMDB yang tidak aktif karena endpoint `/api/tmdb/search` tidak tersedia; gunakan **Input Manual**.

## Deploy ke Vercel

1. Import folder/repository proyek ke Vercel.
2. Tambahkan environment variable `TMDB_API_KEY` di Project Settings (opsional).
3. Deploy tanpa build command. Vercel akan menyajikan `public/` dan membuat function dari `api/tmdb/search.js`.

## Penyimpanan Data

- Saat pertama kali dibuka dan key `watchspin_items_v1` belum ada, aplikasi mengisi 6 contoh tontonan populer agar tampilan dan spin bisa langsung dicoba.
- Jika pengguna menghapus semua item sehingga tersimpan array kosong `[]`, aplikasi **tidak** mengisi ulang data contoh.
- Data bersifat per browser/per perangkat. Menghapus site data browser akan mengembalikan aplikasi ke kondisi awal.
- Data contoh hanya disimpan di browser pengguna dan tidak dikirim ke server.

## API

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| GET | `/api/tmdb/search?query=...` | Proxy pencarian multi movie/series dari TMDB |

Tanpa `TMDB_API_KEY`, endpoint mengembalikan status 200 dengan `{ "results": [], "warning": "TMDB_API_KEY belum dikonfigurasi, gunakan Input Manual" }`.
