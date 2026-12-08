# Virtual Office

Aplikasi kantor virtual 2D multipemain dengan Next.js, Phaser 3, Socket.IO, dan PostgreSQL.

## Struktur Monorepo

- `apps/web`: Aplikasi web Next.js (App Router), React, Tailwind CSS, dan REST API.
- `apps/realtime`: Server Socket.IO terpisah untuk posisi, status, dan obrolan ruangan.
- `packages/db`: Skema Prisma, migrasi, dan skrip data awal (*seed*).
- `packages/shared`: Tipe TypeScript, skema validasi Zod, dan konstanta bersama.
- `packages/domain`: Logika bisnis murni (koin, misi, papan peringkat) beserta unit test.

## Menjalankan Secara Lokal

1. Salin konfigurasi lingkungan:
   ```bash
   cp .env.example .env
   ```
2. Jalankan seluruh stack menggunakan Docker Compose:
   ```bash
   docker compose up --build
   ```
   Atau untuk pengembangan lokal tanpa Docker (membutuhkan PostgreSQL yang sudah berjalan sesuai `DATABASE_URL`):
   ```bash
   pnpm install
   pnpm db:generate
   pnpm db:migrate
   pnpm db:seed
   pnpm dev
   ```

## Fitur yang Sudah Tersedia

- **Fase 0 (Fondasi):** Monorepo `pnpm`, skema Prisma PostgreSQL, seed Lobi Utama, dan pemeriksaan kesehatan (`/api/health` dan `/health`).
- **Fase 1 (Akun & Hak Akses):**
  - Halaman masuk (`/login`) dan keluar (`POST /api/auth/logout`) dengan cookie `httpOnly` + bcrypt.
  - Undangan pengguna baru & tautan reset kata sandi sekali pakai berlaku 24 jam (`/invite`, `POST /api/auth/accept-invite`).
  - Panel Admin kelola pengguna (`/admin/users`) beserta pencatatan `AuditLog`.
  - Token berumur pendek untuk koneksi *realtime* (`POST /api/realtime-token`) dan pemutusan sesi otomatis bila akun dinonaktifkan.
- **Fase 2 (Multiplayer & Peta 2D):** Peta 2D Phaser 3 (`grid 32 px`, `/office`), gerak WASD/panah, validasi gerak & tabrakan server, interpolasi, status pemain, satu sesi per akun, dan interaksi objek tombol `E`.
- **Fase 3 (Avatar):** Sprite pixel art berlapis 4 arah dengan pratinjau langsung dan pembaruan *realtime* (`GET/PUT /api/me/avatar`).
- **Fase 4 (Koin & Misi):** Ledger transaksi *append-only* idempoten, batas harian mini game (100 koin), misi otomatis & manual dengan persetujuan Admin, serta koreksi koin Admin.
- **Fase 5 (Mini Game Kuis & Peringkat):** Kuis solo 5 soal (15 detik/soal dihitung server, kunci jawaban tidak dikirim sebelum dijawab), bank soal Admin, dan papan peringkat Asia/Jakarta.
- **Fase 6 (Hardening):** Header keamanan HTTP, skrip *load test* 50 bot (`scripts/load-test-realtime.mjs`), dan skrip backup PostgreSQL (`scripts/backup-db.sh`).
- **V2 (Fase 7–8 — Meeting, Proximity, Chat, & Toko):**
  - Obrolan teks per ruangan (`chat:send`/`chat:message`), Toko Item Avatar atomik (`/api/shop/*`), multi-ruangan berportal, dan Panel Admin 4 tab (`/admin/users`).
  - Rapat daring (`/meet/{code}`) dengan halaman *pre-join*, ruang tunggu tamu (*guest lobby* tanpa token sebelum disetujui), kontrol host, dan integrasi LiveKit.
  - Obrolan suara/video berbasis jarak (`<= 3` sambung, `> 4` putus, volume adaptif, isolasi zona privat divalidasi server di `/api/media-token`, status `Busy` memutus sambungan otomatis).

## Perintah Verifikasi

- `pnpm typecheck`: Memeriksa tipe TypeScript di seluruh paket.
- `pnpm lint`: Menjalankan pemeriksaan linter.
- `pnpm test`: Menjalankan seluruh unit test Vitest.
- `pnpm build`: Membangun seluruh paket dan aplikasi.
