# Roadmap Barengan

Catatan perencanaan fitur per fase. Status dan prioritas hidup di sini; bukan janji
waktu pengerjaan.

---

## Fase 0 — UX & penguatan (sebagian besar selesai)

Selesai:
- [x] Notifikasi & saldo realtime (Supabase Realtime + `RealtimeRefresh` di dashboard, notifikasi, detail plan). Butuh migrasi 07 untuk activate.
- [x] Konfirmasi dialog untuk aksi destruktif (keluar plan, transfer kepemilikan, keluarkan anggota, ubah status ke Batalkan/Selesai) — pengganti `window.confirm`.
- [x] Notifikasi lebih berguna: mark-read per item, klik judul membuka plan, badge unread di header.
- [x] Perbaikan bug link notifikasi 404 (migrasi 08 + trigger normalisasi).

Belum / opsional:
- [ ] Onboarding akun baru (alur "buat plan → undang → setoran pertama").
- [ ] Badge unread live di layout tanpa perlu refresh halaman (subscription langsung di layout).

## Fase 1 — Fitur inti (mayoritas tinggal UI; RPC/DB sudah siap)

1.1 Edit plan + atur target & pembagian
- Edit nama/deskripsi/kategori/tanggal (RPC `update_plan`).
- Ganti metode split: equal / custom / persentase (RPC `set_contribution_targets`, `create_custom_plan`).
- Ubah target nominal per anggota (jumlah harus tetap = target budget).
- UI: tombol "Edit" di halaman detail plan + dialog.

1.2 Riwayat & koreksi (reverse) transaksi
- Timeline per plan dari `activity_logs`.
- Tombol "Batalkan/Koreksi" untuk transaksi terkonfirmasi yang salah → pakai `reverses_id` + `protect_confirmed_rows`.
- Butuh: 1–2 RPC reversal baru (backend kecil) + UI timeline + tombol.

1.3 Transfer kepemilikan plan — SUDAH SELESAI (menu + konfirmasi + RPC `transfer_ownership`).

1.4 Tambah anggota via kode 8 digit (BARU, direkomendasikan dikerjakan)
- Jalur masuk alternatif selain tautan undangan panjang: kode numerik 8 digit.
- Migrasi: kolom `short_code` (8 digit, unik per plan) + index.
- RPC baru: `generate_join_code(plan_id)` (owner/bendahara membuat/rotasi kode) dan `join_via_code(code)` (validasi + menjadi anggota), mengikuti pola `join_via_invitation`.
- Aturan: kode unik, ada masa berlaku, `used_count`, satu pengguna tak bisa join dua kali.
- UI: tombol "Salin kode undangan" di detail plan (owner); halaman/input join isi 8 digit; pesan salah/kadaluwarsa.
- Independen → bisa dikerjakan kapan pun.

Opsional / tunda:
- 1.4b Grup (schema + RPC siap, belum ada UI) — prioritas menengah; naikkan bila target pengguna kelompok/org.

## Fase 2 — Laporan & akuntabilitas (nilai tertinggi untuk pembeda)

2.1 Laporan per plan
- Rekap pemasukan/pengeluaran per kategori.
- Saldo & pergerakan per anggota (bayar berapa, kurang bayar berapa).
- Visualisasi sederhana (bar kategori, ring proporsi penggunaan dana) — tetap tema datar.
- Sumber data cukup: `compute_balances`, `suggest_settlements`, `expense_splits`.

2.2 Export data
- CSV per plan (transaksi tersaring) + ringkasan tagihan per anggota. Opsional PDF nanti.

2.3 Dashboard ringkasan lintas plan
- Total dana terkumpul vs target, tunggakan per anggota (`compute_balances` lintas plan), plan yang perlu perhatian.

## Prioritas pengerjaan (value ÷ effort)

1. Fase 1.2 Riwayat + reversal (menutup janji audit; DB siap, kecil backend).
2. Fase 1.4 Join kode 8 digit (kecil, tinggi dampak onboarding).
3. Fase 1.1 Edit plan + target/split custom-persen (gap UI paling terlihat).
4. Fase 2.1 Laporan per plan (nilai tertinggi untuk beda dari catatan manual).
5. Fase 2.3 Ringkasan lintas plan (cepat, sering dipakai).
6. Export CSV (2.2) — gabungkan dengan laporan.
7. Grup (opsional), onboarding akun baru (sisa fase 0).