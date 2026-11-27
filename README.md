# Barengan

Pengelolaan keuangan bersama: **rencanakan → kumpulkan dana → catat pengeluaran → lunasi → laporan**.
Bukan dompet digital dan bukan payment gateway — uang bergerak di luar aplikasi; di sini hanya tercatat,
diverifikasi silang, dan diaudit.

Mengacu pada `prd_barengan_v1.2.md` (MVP = Phase 1 + Phase 2).

## Stack

- Next.js 14 (App Router) + TypeScript, deploy target Vercel
- Supabase: Postgres (RLS + RPC), Auth (email + password + OTP), Storage, Realtime
- Tailwind CSS + komponen gaya shadcn (Radix), Zod untuk validasi input
- Vitest untuk tes logika domain

## Menjalankan

```bash
npm install
cp .env.example .env.local   # isi nilai Supabase & SMTP (lihat di bawah)
npm run dev
```

Variabel lingkungan (`.env.local`, tidak di-commit):

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (hanya server; jangan pernah ke klien)
- `NEXT_PUBLIC_APP_URL` (mis. `http://localhost:3000`)
- `NEXT_PUBLIC_OTP_LENGTH` (default 6)
- SMTP untuk Auth email (dikonfigurasi di dashboard Supabase / `supabase/config.toml`).

### Database

Migrasi ada di `supabase/migrations/` (schema → RLS → fungsi/RPC → storage), seed di `supabase/seed.sql`.

```bash
supabase link --project-ref <ref>
supabase db push          # terapkan migrasi ke proyek Supabase
supabase db reset         # lokal: migrasi + seed
supabase test db          # jalankan tes pgTAP (supabase/tests/*.sql)
```

> Catatan lingkungan: pada mesin ini shell berjalan elevated (admin) sehingga Postgres/Supabase
> lokal tidak dapat dijalankan. Migrasi, seed, dan tes pgTAP sudah divalidasi statis (parser SQL
> `pglast`), tetapi eksekusi runtime memerlukan proyek Supabase remote milik kamu.

## Tes

```bash
npm test          # Vitest: logika domain (money, split, settlement)
npm run typecheck # tsc --noEmit
npm run build     # build produksi
```

- `src/lib/domain/*` adalah cermin murni dari logika SQL (`recompute_equal_targets`,
  `suggest_settlements`, format Rupiah) supaya bisa diuji tanpa database.
- `supabase/tests/01_rls.sql`, `02_plan_flow.sql`, `03_balances.sql`, `04_financial.sql` = tes pgTAP
  untuk RLS, alur plan/undangan, invarian saldo/ledger, dan RPC keuangan (idempotency, larangan
  verifikasi/konfirmasi diri, equal split, reversal). Jalankan dengan `supabase test db`.

## Aturan keuangan yang keras (PRD §8)

- Nominal = integer Rupiah bulat (`bigint`), bukan float.
- Ledger **append-only**: koreksi lewat reversal (`reverses_id`), bukan menghapus/mengubah baris terkonfirmasi.
- Hanya transaksi **terkonfirmasi** yang dihitung ke saldo.
- Tidak boleh memverifikasi/mengonfirmasi transaksi diri sendiri.
- Σ saldo bersih per plan = 0.
- Semua operasi keuangan lewat RPC Postgres atomik + idempotency key.
- Otorisasi di database (RLS di semua tabel public); tabel tanpa policy = tanpa akses.

### Deviasi sadar dari PRD §8.4 (tanda settlement)

PRD §8.4 menuliskan tanda settlement yang, bila diikuti apa adanya, membuat saldo tidak kembali
ke nol setelah transfer rekomendasi dilakukan. Implementasi memakai tanda yang konsisten secara
akuntansi:

```
saldo(member) = target kontribusi
              − kontribusi paid
              − sisa kas kotor (bila member adalah pemegang dana)
              − settlement paid yang DITERIMA (to_member)
              + settlement paid yang DIBAYAR (from_member)
```

Dengan tanda ini, setelah debitur membayar kreditur sesuai rekomendasi, saldo kedua pihak menuju 0
dan Σ saldo tetap 0. Alasan lengkap ada di komentar SQL pada migrasi fungsi (`compute_balances`).
Suku pemegang dana memakai sisa kas **kotor** agar refund tidak dihitung ganda; nilai `fund_remaining`
yang ditampilkan UI adalah kas bersih di tangan.

## Desain (anti-AI-slop, PRD §11)

- Tanpa gradient blob, glassmorphism, emoji dekoratif, atau klaim palsu.
- Status selalu **ikon + teks**, tidak hanya warna.
- Border hairline (`#E2E8F0`), sudut kartu konsisten, bayangan tipis.
- Angka memakai `tabular-nums`; format `Rp1.500.000` (`Intl.NumberFormat("id-ID")`).
- Warna utama hijau `#16A34A`; tombol primary `#15803D` demi kontras teks putih (AA).
- Font Plus Jakarta Sans self-host (`next/font/local`) agar build tidak bergantung jaringan.
- Bahasa antarmuka: Indonesia.

## Struktur

```
src/
  app/
    (auth)/        login, register, verify (OTP), reset, reset/confirm
    (app)/         dashboard, plans, plans/new, plans/[id], notifications, profile
    join/[token]/  terima undangan
    actions/       server actions (auth, plans, misc)
  components/      UI kit + komponen domain (plan, auth, status, money)
  lib/
    domain/        money, split, settlement (+ tes Vitest)
    supabase/      client browser/server/admin + middleware
    data.ts        query server-only
    types.ts       cermin skema
supabase/
  migrations/      01 schema, 02 RLS, 03 fungsi/RPC, 04 storage, 05 transaksi keuangan
  tests/           pgTAP
  seed.sql         kategori & template
```

## Keamanan

- `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di server (`src/lib/supabase/admin.ts`); ada guard
  yang menolak pemakaian di sisi klien.
- Middleware memvalidasi sesi via `auth.getUser()` (bukan `getSession()`).
- Bucket `proofs` privat (bukti bayar), akses dibatasi anggota plan lewat policy storage. Bukti (JPG/PNG/PDF ≤5 MB) diunggah dari dialog setoran/pengeluaran/transfer ke `plans/{planId}/...`, lalu ditampilkan lewat tombol yang membuka signed URL 1 jam (otorisasi tetap di RLS Storage).
- Tidak ada kredensial di repo; `.env.example` hanya placeholder.