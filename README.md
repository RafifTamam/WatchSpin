# WatchSpin v2

WatchSpin adalah aplikasi web pencatat wishlist film & series dengan pengacak tontonan **Weighted Card Roulette**. Pada versi v2, WatchSpin menghadirkan pengalaman multi-halaman lengkap dengan autentikasi cloud lintas perangkat berbasis **Supabase** serta **Mode Demo** lokal yang terisolasi tanpa perlu registrasi.

## Fitur Utama v2

- **Landing Page Interaktif (`/`)**
  - Preview langsung **Weighted Card Roulette** di panggung *Dark Theater* tanpa perlu login.
  - Deteksi sesi non-blocking yang otomatis menyesuaikan tombol CTA dan indikator profil bila pengguna sudah masuk.
- **Autentikasi Cloud (`/login`)**
  - Masuk dan daftar akun menggunakan **Email/Password** atau **Google OAuth (Gmail)** melalui Supabase Auth.
  - Validasi formulir instan dan pesan status/galat ramah dalam Bahasa Indonesia.
- **Aplikasi Utama (`/app`) dengan Arsitektur Storage Adapter**
  - **Mode Cloud (`CloudStorageAdapter`):** Sinkronisasi daftar tontonan lintas perangkat pada **Supabase PostgreSQL** yang dilindungi penuh oleh **Row Level Security (RLS)**.
  - **Mode Demo Terisolasi (`DemoStorageAdapter`):** Dapat diakses langsung melalui `/app?mode=demo` (atau otomatis saat belum login), menyediakan **6 data contoh** di `localStorage` (`watchspin_items_v1`), banner indikator **MODE DEMO**, serta tombol **Reset Demo** tanpa menyentuh data cloud.
- **Manajemen Koleksi & Weighted Spin**
  - **Pencarian Otomatis TMDB + Input Manual:** Tarik poster, kategori, dan genre langsung dari proxy TMDB API atau tambahkan tontonan secara manual.
  - **Tab Wishlist & Sudah Ditonton:** Pemisahan rapi antara antrean aktif (`Belum Ditonton`, `Sedang Ditonton`) dan arsip tamat (`Selesai`) lengkap dengan **rating pribadi 1–10** serta catatan ulasan.
  - **Filter & Sorting Lengkap:** Pencarian cepat, filter kategori (`Movie`/`Series`), genre, platform, dan status, serta pengurutan berdasarkan Terbaru, Prioritas, Judul A–Z, dan Rating.
  - **Weighted Card Roulette:** Animasi 15 kartu (pemenang berhenti presisi di kartu tengah/indeks 10) dengan bobot peluang **Tinggi ×5**, **Sedang ×3**, dan **Rendah ×1** (item berstatus `Selesai` otomatis dikecualikan).
  - **Light & Dark Mode Sinkron:** Tema terang/gelap tersimpan di `localStorage` (`watchspin_theme`) dan konsisten lintas halaman `/`, `/login`, dan `/app` termasuk dukungan `prefers-reduced-motion`.

## Teknologi

- **Frontend:** HTML5, CSS3 Custom Properties, dan Vanilla JavaScript (ES Modules) tanpa framework/bundler.
- **Auth & Database Cloud:** Supabase Auth (Email & Google OAuth) + Supabase PostgreSQL dengan Row Level Security (RLS).
- **Serverless API:** Vercel Serverless Functions (Node.js 20+, ESM) untuk injeksi konfigurasi publik (`/api/config`) dan proxy pencarian TMDB (`/api/tmdb/search`).

## Struktur Direktori

```text
watchspin/
├── api/
│   ├── config.js               # Endpoint konfigurasi publik Supabase (URL & Anon Key)
│   └── tmdb/
│       └── search.js           # Serverless proxy pencarian multi Movie/Series TMDB
├── public/
│   ├── index.html              # Landing Page (/) + preview Weighted Card Roulette
│   ├── landing.css             # Styling khusus Landing Page
│   ├── styles.css              # Design system utama, tema Light/Dark, & komponen /app
│   ├── app.js                  # Logika utama /app (CRUD, filter, roulette spin, sesi user)
│   ├── app/
│   │   └── index.html          # Markup Aplikasi Utama (/app)
│   ├── login/
│   │   ├── index.html          # Markup halaman Masuk & Daftar (/login)
│   │   └── login.css           # Styling halaman autentikasi
│   └── js/
│       ├── supabase-client.js  # Inisialisasi Supabase client & helper sesi auth
│       ├── storage-adapter.js  # CloudStorageAdapter & DemoStorageAdapter
│       ├── landing.js          # Preview roulette, sinkronisasi tema, & deteksi sesi di /
│       └── login.js            # Alur login, registrasi, Google OAuth, & validasi di /login
├── supabase/
│   └── schema.sql              # Skema tabel public.watchlist_items, trigger, & kebijakan RLS
├── .env.example                # Contoh konfigurasi environment variables
├── package.json                # Metadata proyek & skrip dev
├── vercel.json                 # Konfigurasi clean URLs, rewrites, & fungsi serverless Vercel
└── README.md
```

## Environment Variables & Keamanan

Salin `.env.example` menjadi `.env` untuk pengembangan lokal, atau tambahkan variabel berikut pada **Vercel Project Settings → Environment Variables**:

| Variabel | Sifat | Keterangan |
| --- | --- | --- |
| `TMDB_API_KEY` | **Rahasia (Server-only)** | API key v3 dari The Movie Database (TMDB) untuk pencarian otomatis. |
| `SUPABASE_URL` | Publik (via `/api/config`) | Project URL Supabase (`https://<project-ref>.supabase.co`). |
| `SUPABASE_ANON_KEY` | Publik (via `/api/config`) | Supabase `anon` / `publishable` key untuk inisialisasi client browser. |

### Catatan Keamanan Arsitektur

- `TMDB_API_KEY` **hanya** diakses di sisi server oleh `api/tmdb/search.js` dan tidak pernah dikirim ke browser maupun dimuat pada respons `/api/config`.
- Endpoint `GET /api/config` hanya mengirimkan `SUPABASE_URL` dan `SUPABASE_ANON_KEY`. Jangan pernah menempatkan `service_role` / secret key Supabase pada environment frontend ataupun di dalam kode sumber.
- Isolasi data antarpengguna ditegakkan langsung oleh PostgreSQL **Row Level Security (RLS)** (`auth.uid() = user_id`) pada tabel `public.watchlist_items`. Permintaan tanpa sesi login valid (role `anon`) tidak dapat membaca, menambah, mengubah, maupun menghapus data pengguna mana pun.

## Persiapan Database Supabase

1. Buat proyek baru di [Supabase](https://supabase.com/).
2. Buka menu **SQL Editor**, salin seluruh isi file `supabase/schema.sql`, lalu jalankan query tersebut untuk membuat tabel `public.watchlist_items`, indeks `user_id`, trigger `updated_at`, dan kebijakan RLS (`SELECT`, `INSERT`, `UPDATE`, `DELETE`).
3. Pada menu **Authentication → Providers**, pastikan provider **Email** aktif. Bila ingin mengaktifkan login Gmail, aktifkan provider **Google** dan tambahkan URL aplikasi (`http://localhost:3000/app` serta domain produksi `<domain-anda>/app`) ke **Authentication → URL Configuration → Redirect URLs**.

## Menjalankan Secara Lokal

1. Pastikan **Node.js 20+** sudah terpasang.
2. Masuk ke direktori proyek dan pasang konfigurasi lokal:

   ```bash
   npm install
   ```

3. Buat file `.env` dari `.env.example` lalu isi nilai `TMDB_API_KEY`, `SUPABASE_URL`, dan `SUPABASE_ANON_KEY`:

   ```bash
   # Windows (PowerShell / CMD)
   copy .env.example .env

   # macOS / Linux
   cp .env.example .env
   ```

4. Jalankan server pengembangan lokal menggunakan Vercel CLI:

   ```bash
   npm run dev
   # atau:
   npx vercel dev
   ```

5. Buka `http://localhost:3000` di browser:
   - `/` — Landing Page & preview roulette
   - `/login` — Halaman masuk & pendaftaran akun cloud
   - `/app` — Aplikasi utama (otomatis Mode Cloud saat login, atau Mode Demo saat belum login)
   - `/app?mode=demo` — Mode Demo lokal terisolasi

> **Catatan fallback:** Apabila variabel Supabase atau `TMDB_API_KEY` belum diisi, aplikasi tetap berjalan mulus dalam **Mode Demo** menggunakan `localStorage` dan fitur **Input Manual**.

## Endpoint Serverless API

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| `GET` | `/api/config` | Mengembalikan `{ supabaseUrl, supabaseAnonKey, configured }` tanpa mengekspos `TMDB_API_KEY`. |
| `GET` | `/api/tmdb/search?query=...` | Proxy pencarian film & series ke TMDB API (maksimal 12 hasil terpetakan). |
