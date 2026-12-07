# Barengan

Aplikasi pengelolaan keuangan bersama untuk patungan, iuran, dan kas kelompok:
**rencanakan → kumpulkan dana → catat pengeluaran → lunasi → laporan**.

Barengan bukan dompet digital dan bukan payment gateway — uang bergerak di luar aplikasi
(transfer bank, e-wallet, tunai). Di sini transaksi hanya dicatat, diverifikasi silang
antar anggota, dan diaudit lewat ledger yang tidak bisa diubah sepihak.

## Fitur

- Auth email + password dengan verifikasi OTP dan reset password.
- Plan patungan: target per anggota (equal split), undangan via tautan, peran manager/anggota.
- Setoran, pengeluaran (kas bersama atau pribadi), dan transfer pelunasan antar anggota —
  semuanya dengan bukti bayar opsional (JPG/PNG/PDF, maksimal 5 MB).
- Profil dengan foto (unggah, ganti, hapus; JPG/PNG/WebP maksimal 2 MB) yang tampil di menu
  dan daftar anggota plan.
- Verifikasi silang: tidak bisa memverifikasi/mengonfirmasi transaksi diri sendiri.
- Rekomendasi pelunasan otomatis (siapa transfer ke siapa, berapa).
- Saldo real-time, notifikasi, dan ledger append-only (koreksi lewat reversal, bukan hapus).
- Antarmuka bahasa Indonesia, format Rupiah (`Rp1.500.000`).

## Stack

- Next.js 14 (App Router) + TypeScript — deploy target Vercel
- Supabase: Postgres (RLS + RPC atomik), Auth, Storage privat, Realtime
- Tailwind CSS + komponen gaya shadcn (Radix UI), Zod untuk validasi
- Vitest (tes logika domain) + pgTAP (tes database)

## Prasyarat

- Node.js 18.17+ atau 20+ (disarankan 20 LTS) dan npm
- Akun [Supabase](https://supabase.com) (free tier cukup untuk mencoba)
- Opsional: [Supabase CLI](https://supabase.com/docs/guides/cli) untuk menerapkan migrasi otomatis

## Panduan Instalasi

### 1. Clone dan pasang dependensi

```bash
git clone https://github.com/tunasalmo/barengan.git
cd barengan
npm install
```

### 2. Buat proyek Supabase

1. Buka [dashboard Supabase](https://supabase.com/dashboard) → **New project**.
2. Catat **Project URL** dan **anon key** (Settings → API), serta **service_role key**.
3. Simpan password database yang kamu buat (diperlukan bila memakai CLI).

### 3. Terapkan skema database

Migrasi ada di `supabase/migrations/` dan harus dijalankan **berurutan**:

| File | Isi |
|---|---|
| `20261127000001_schema.sql` | Tabel, enum, index |
| `20261127000002_rls.sql` | Row Level Security di semua tabel |
| `20261127000003_functions.sql` | Fungsi/RPC (plan, saldo, settlement) |
| `20261127000004_storage.sql` | Bucket privat `proofs` + policy storage |
| `20261127000005_financial.sql` | RPC keuangan + dukungan bukti bayar |
| `20261127000006_grants_fix.sql` | Perbaikan hak akses fungsi policy & `service_role` (wajib bila 02 versi lama sudah terlanjur diterapkan) |
| `20261127000007_realtime.sql` | Aktifkan Realtime (publication `supabase_realtime`) untuk notifikasi & saldo live |
| `20261127000008_notif_link.sql` | Perbaiki link notifikasi (hilangkan subpath non-route) + trigger normalisasi |
| `20261130000001_roadmap_fase1.sql` | Join plan dengan kode 8 digit + reversal transaksi |
| `20261202000001_phase1_plan_editing.sql` | Edit metadata plan + target kontribusi persentase |
| `20261202000002_phase1_group_management.sql` | Foto grup + validasi undangan untuk grup yang belum diarsipkan |
| `20261202000003_group_feature_core.sql` | Ringkasan plan grup, aktivitas grup, perubahan role anggota, dan pencegahan plan baru di grup arsip |
| `20261202000004_group_member_rpc_only.sql` | Batasi perubahan keanggotaan grup melalui RPC tervalidasi |
| `20261207000001_expense_details.sql` | Validasi kategori dan item budget pada pengeluaran; dukungan catatan, kategori, dan kaitan budget |

**Cara A — Supabase CLI (disarankan):**

```bash
npm install -g supabase
supabase login
supabase link --project-ref <project-ref>   # ref ada di URL dashboard proyek
supabase db push                            # menerapkan semua migrasi
```

**Cara B — SQL Editor manual:**

Buka SQL Editor di dashboard Supabase, lalu jalankan isi seluruh file migrasi di atas
satu per satu sesuai urutan. Terakhir jalankan `supabase/seed.sql`
(mengisi kategori dan template plan bawaan).

### 4. Konfigurasi Auth di dashboard Supabase

1. **Authentication → Providers → Email**: pastikan aktif.
   - Panjang kode OTP harus sama dengan `NEXT_PUBLIC_OTP_LENGTH` di env (default 6).
   - **Confirm email**: jika dimatikan, pendaftaran langsung membuat sesi dan halaman verifikasi OTP dilewati (middleware mengarahkan ke dashboard). Aktifkan bila ingin alur OTP dipakai.
2. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (ganti dengan domain produksi saat deploy).
   - Redirect URLs: tambahkan `http://localhost:3000/**`.
3. **SMTP** (Settings → Auth → SMTP): untuk produksi wajib pakai SMTP sendiri
   (mis. Resend, SendGrid, Postmark) agar email OTP/reset terkirim andal.
   Untuk uji coba lokal, email bisa dilihat dari dashboard (Authentication → Users)
   atau pakai SMTP testing seperti [Mailpit](https://mailpit.axllent.org/).

### 5. Siapkan variabel lingkungan

```bash
cp .env.example .env.local
```

Isi `.env.local`:

| Variabel | Keterangan |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL dari dashboard Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Rahasia** — hanya dipakai server, jangan pernah dibocorkan ke klien |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` untuk lokal |
| `NEXT_PUBLIC_OTP_LENGTH` | `6` atau `8`, samakan dengan setting Auth Supabase |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Opsional: Cloudflare Turnstile (captcha) |
| `TURNSTILE_SECRET_KEY` | Opsional: secret Turnstile, hanya server |

`.env.local` tidak di-commit (sudah masuk `.gitignore`). Jangan pernah mengisi
nilai asli ke `.env.example`.

### 6. Jalankan

```bash
npm run dev
```

Buka `http://localhost:3000`, daftar akun baru, verifikasi OTP, lalu buat plan pertamamu.

## Tes dan Pemeriksaan Kualitas

```bash
npm test           # Vitest: logika domain (money, split, settlement) — 21 tes
npm run typecheck  # tsc --noEmit
npm run build      # build produksi
```

Tes database (pgTAP) menguji RLS, alur plan/undangan, invarian saldo, RPC keuangan
(idempotency, larangan verifikasi diri, equal split, reversal), dan akses fitur grup:

```bash
supabase start     # butuh Docker; menjalankan Postgres lokal
supabase db reset  # migrasi + seed ke database lokal
supabase test db   # menjalankan supabase/tests/*.sql
```

## Deploy ke Vercel

1. Import repo ini di [vercel.com/new](https://vercel.com/new).
2. Tambahkan semua variabel lingkungan dari tabel di atas
   (ganti `NEXT_PUBLIC_APP_URL` dengan domain produksi).
3. Deploy — build command standar (`next build`) sudah sesuai.
4. Perbarui **Site URL** dan **Redirect URLs** di dashboard Supabase ke domain produksi,
   dan aktifkan SMTP produksi.

## Struktur Proyek

```
src/
  app/
    (auth)/        login, register, verify (OTP), reset, reset/confirm
    (app)/         dashboard, plans, groups, notifications, profile
    join/[token]/  terima undangan
    actions/       server actions (auth, plans, members, proofs, misc)
  components/      UI kit + komponen domain (plan, auth, status, money)
  lib/
    domain/        money, split, settlement (+ tes Vitest)
    supabase/      client browser/server/admin + middleware
    data.ts        query server-only
    proof.ts       unggah bukti ke Storage privat
    types.ts       cermin skema
supabase/
  migrations/      01 schema, 02 RLS, 03 fungsi/RPC, 04 storage, 05 keuangan
  tests/           pgTAP (RLS, alur plan, saldo, keuangan)
  seed.sql         kategori & template bawaan
```

## Aturan Keuangan

- Nominal = integer Rupiah bulat (`bigint`), bukan float.
- Ledger **append-only**: koreksi lewat reversal (`reverses_id`), bukan menghapus/mengubah
  baris terkonfirmasi. Hanya transaksi terkonfirmasi yang dihitung ke saldo.
- Tidak boleh memverifikasi/mengonfirmasi transaksi diri sendiri.
- Jumlah saldo bersih per plan selalu 0.
- Semua operasi keuangan lewat RPC Postgres atomik + idempotency key.
- Otorisasi di database: RLS aktif di semua tabel public; tabel tanpa policy = tanpa akses.

Catatan implementasi: tanda settlement memakai konvensi akuntansi yang konsisten
(settlement diterima mengurangi saldo, settlement dibayar menambah saldo) sehingga
setelah transfer rekomendasi dilakukan, saldo kedua pihak menuju 0. Penjelasan lengkap
ada di komentar SQL `compute_balances` pada migrasi fungsi.

## Keamanan

- `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di server (`src/lib/supabase/admin.ts`)
  dengan guard yang menolak pemakaian di sisi klien.
- Middleware memvalidasi sesi via `auth.getUser()` (bukan `getSession()`).
- Bucket `proofs` privat; akses dibatasi anggota plan lewat policy Storage.
  Bukti ditampilkan lewat signed URL berumur 1 jam — otorisasi tetap di RLS Storage.
- Tidak ada kredensial di repo; `.env.example` hanya placeholder kosong.