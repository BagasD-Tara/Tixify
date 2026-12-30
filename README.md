# Tixify

**Tixify** adalah aplikasi mobile pemesanan tiket bioskop dan manajemen E-Tiket berbasis React Native & Expo. Aplikasi ini membantu pengguna menelusuri film yang sedang maupun akan tayang, menemukan bioskop terdekat melalui GPS, memilih jadwal serta kursi studio secara interaktif, menyimpan E-Tiket digital dengan QR Code, hingga mengatur pengingat tayang dan notifikasi push.

- **Masalah yang Diselesaikan:**
  - Mengurangi antrean loket dan ketidakpastian ketersediaan kursi dengan pemesanan kursi studio secara langsung dari ponsel.
  - Memudahkan pencarian lokasi bioskop terdekat beserta estimasi jaraknya tanpa perlu berpindah ke aplikasi peta lain.
  - Mengatasi kesulitan pemindaian QR Code tiket di pintu studio akibat layar terlalu redup melalui fitur **Mode Scan** kecerahan layar otomatis (100%).
  - Mencegah pengguna lupa jadwal tayang atau melewatkan promo film lewat pengingat lokal terjadwal dan notifikasi push cloud.
- **Target Pengguna:** Penonton bioskop, mahasiswa, dan pengguna smartphone Android/iOS (khususnya area Malang dan sekitarnya) yang menginginkan pengalaman pemesanan tiket bioskop yang cepat, praktis, dan terintegrasi.

---

## Tech Stack

- **Framework:** React Native `0.86` + Expo SDK `57` (`expo-router` v57 dengan `<Stack.Protected>`), React `19`, TypeScript `6`
- **Database & Autentikasi:**
  - **Supabase** (`@supabase/supabase-js`) — PostgreSQL dengan Row Level Security (RLS) untuk tabel `tickets` & `upcoming_films`, serta Supabase Auth (Email & Password)
  - **Expo SecureStore** (`expo-secure-store`) — Penyimpanan token sesi autentikasi terenkripsi & cache lokal E-Tiket per akun (`localStorage` pada Web)
- **Integrasi & API Native:**
  - **Studio Ghibli API** (`ghibliapi.vercel.app/films`) sebagai katalog film dinamis dengan *fallback* data lokal offline
  - **GPS & Lokasi:** `expo-location` (perhitungan jarak Haversine ke bioskop terdekat)
  - **Sensor Layar & QR E-Tiket:** `expo-brightness`, `react-native-qrcode-svg`, `react-native-svg`
  - **Notifikasi Lokal & Cloud Push:** `expo-notifications`, `expo-device`, Expo Push API & Firebase (`google-services.json`)
  - **UI & Interaksi:** `expo-image`, `expo-linear-gradient`, `expo-haptics`, `expo-clipboard`, `@expo/vector-icons`

---

## Akun Demo (Wajib Aktif)

| Role | Email / Username | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| Pengguna Reguler | `user@demo.com` | `Demo1234!` | Akses halaman utama **Sedang Tayang** (`/`), pemesanan kursi, E-Tiket, GPS bioskop terdekat, & notifikasi |
| Pengguna Pre-Sale (`Upcoming`) | `ayundarisu@gmail.com` | `Demo1234!` | Akses khusus Route Guard ke halaman **Segera Tayang 2026** (`/upcoming`) yang terhubung ke tabel `upcoming_films` |

> **Catatan:** Pastikan akun demo di atas sudah dibuat dan aktif pada menu **Authentication → Users** di Supabase Dashboard Anda (atau sesuaikan kredensialnya jika menggunakan password berbeda). Pengguna baru juga dapat langsung mendaftar melalui tab **Daftar** di halaman login aplikasi.

---

## Fitur Utama

1. **Autentikasi & Manajemen Profil**
   Login, registrasi, dan logout berbasis Supabase Auth dengan penyimpanan sesi aman via `expo-secure-store`, pemantauan sesi *real-time*, *Route Guard* (`<Stack.Protected>`) untuk pemisahan rute pengguna reguler (`/`) dan pengguna Pre-Sale (`/upcoming`), serta halaman Profil Akun.
2. **Katalog Film Dinamis, Pencarian & Filter Format**
   Menampilkan *hero banner* film unggulan dan daftar film sedang tayang dari API publik lengkap dengan *fallback* offline, *pull-to-refresh*, pencarian berdasarkan judul/genre/sutradara, serta filter format studio (`IMAX 2D`, `IMAX 3D`, `Dolby Atmos`, `Deluxe 2D`).
3. **Detail Film & Pemilihan Jadwal Tayang**
   Menyajikan banner sinematik, rating, durasi, sinopsis yang dapat diperluas, pemilih tanggal 6 hari ke depan, pergantian lokasi bioskop, pilihan jam tayang (`13:15` – `23:45`), dan tombol bagikan (*Share*).
4. **Pemilihan Kursi Studio Interaktif**
   Denah kursi bioskop visual (`Baris A–K`, 10 kursi per baris) dengan ilustrasi layar bioskop SVG, indikator status (*Dipilih*, *Tersedia*, *Terisi*), batas maksimal 8 kursi per transaksi, kalkulasi total harga otomatis, dan *haptic feedback*.
5. **E-Tiket Digital, QR Code & Mode Scan Kecerahan Layar**
   Sinkronisasi riwayat tiket per pengguna ke Supabase (`tickets` dengan RLS) dan cache lokal, lengkap dengan QR Code, barcode, kode booking, *switcher* multi-tiket, bagikan tiket, serta kontrol **Mode Scan (`expo-brightness`)** yang menaikkan kecerahan layar ke 100% dan mengembalikannya secara otomatis saat layar ditutup.
6. **Pencarian Bioskop Terdekat Berbasis GPS**
   Mengambil koordinat perangkat via `expo-location` dan mengurutkan daftar bioskop di Malang (Movimax Dinoyo, Cinema XXI Matos, CGV Malang City Point, Movimax Sarinah, Araya XXI) berdasarkan jarak terdekat menggunakan rumus **Haversine**, lalu langsung terhubung ke pemilihan kursi.
7. **Pengingat Tayang Lokal & Push Notification Cloud**
   Mendukung notifikasi lokal instan, timer tertunda (5/15/30 detik), alarm harian (preset & jam kustom 24 jam), pembatalan berdasarkan ID, pendaftaran `ExponentPushToken`, uji kirim Remote Push ke Expo Push API, log telemetri notifikasi, dan navigasi otomatis ke layar target saat notifikasi diketuk (*foreground*, *background*, maupun *cold-start*).

---

## Cara Menjalankan Lokal

1. **Salin dan konfigurasi file environment**
   ```bash
   cp .env.example .env
   ```
   Buka file `.env`, lalu isi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` dari dashboard proyek Supabase Anda.

2. **Instalasi dependency**
   ```bash
   npm install
   ```

3. **Migrasi & Seed data awal (Supabase SQL Editor)**
   Buka **SQL Editor** di Supabase Dashboard, lalu jalankan kedua script SQL berikut:
   - `supabase/tickets.sql` — Membuat tabel `tickets`, index, dan kebijakan Row Level Security (RLS) untuk menyimpan E-Tiket milik masing-masing pengguna.
   - `supabase/upcoming_films.sql` — Membuat tabel `upcoming_films` (RLS) sekaligus mengisi 3 data awal (*seed*) film **Segera Tayang 2026** untuk akun `ayundarisu@gmail.com`.

4. **Jalankan server pengembangan**
   ```bash
   npm start
   ```
   *(atau `npx expo start`)*
   - Scan QR Code dengan aplikasi **Expo Go** / Development Build di perangkat Android atau iOS.
   - Tekan `a` untuk Android Emulator, `i` untuk iOS Simulator, atau `w` (`npm run web`) untuk membuka di browser.
   - *Catatan:* Fitur native seperti GPS (`expo-location`), Mode Scan kecerahan layar (`expo-brightness`), dan Push Notification (`expo-notifications`) berjalan optimal di perangkat fisik Android/iOS.

---

## Download Aplikasi

Unduh build aplikasi **Tixify** melalui tautan EAS Build berikut:

- **Expo / EAS Build:** https://expo.dev/accounts/bagasdewantara/projects/tixify/builds/820ee6aa-3f5d-42c7-8ac6-e0bff5d1f812
