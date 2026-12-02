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
- [x] Saran pembagian pelunasan: penjelasan bahwa pembayaran tidak otomatis, jumlah & total transfer, peringatan bila ada pembayaran menunggu konfirmasi; anggota yang menjadi pembayar kini bisa mencatat transfernya sendiri (owner/bendahara tetap bisa mencatat untuk siapa pun).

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
- [x] Timeline per plan dari `activity_logs` (100 aktivitas terbaru).
- [x] Tombol koreksi transaksi terkonfirmasi untuk owner/bendahara; reversal memerlukan alasan dan transaksi asal tetap immutable.
- [x] RPC reversal mengunci transaksi asal dan mencegah reversal ganda.
- Baris koreksi tampil pada daftar transaksi tetapi tidak dapat dikoreksi ulang; aksi koreksi hanya tersedia selama plan belum selesai/dibatalkan.
- Catatan: deploy migration `20261130000001_roadmap_fase1.sql` ke Supabase sebelum UI kode gabung/koreksi digunakan.

1.3 Transfer kepemilikan plan — SUDAH SELESAI (menu + konfirmasi + RPC `transfer_ownership`).

1.4 Tambah anggota via kode 8 digit (SELESAI)
- [x] Jalur join 8 digit, kode unik dan berlaku 7 hari; owner/bendahara dapat membuat/rotasi kode dari detail plan.
- [x] Input kode di halaman Plan; validasi salah/kedaluwarsa, plan tertutup/penuh, dan redirect ke plan setelah join.
- Catatan: deploy migration `20261130000001_roadmap_fase1.sql` sebelum memakai kode gabung.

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

## Fase 3 — UX lanjutan (hasil review aplikasi)

3.1 Setoran cepat "isi sisa target"
- Di dialog kontribusi, tombol "Isi sisa target" = `plan_members.target_amount` dikurangi kontribusi terkonfirmasi anggota tersebut; mengurangi salah ketik nominal.
- Tampilkan sisa kewajiban per anggota di tab Kontribusi.

3.2 Pengeluaran: catatan, kategori, dan kaitan item budget
- Kolom `expenses.description`, `category_id`, `budget_item_id` sudah ada di schema dan RPC `record_expense` sudah menerima `p_note`, tetapi belum dipakai UI.
- Tambah isian catatan + pilihan kategori; opsional kaitkan ke item budget agar realisasi vs estimasi terlacak. Prasyarat laporan per kategori (2.1) dan RPT-03.

3.3 Filter & pencarian transaksi
- Daftar kontribusi/pengeluaran/transfer saat ini menampilkan semua baris; tambah filter status & anggota, pencarian nama, dan "muat lebih banyak" agar tetap nyaman saat transaksi banyak.

3.4 Bagikan ringkasan tagihan
- Tombol "Salin ringkasan" pada saran pelunasan/daftar anggota: teks siap tempel ke WhatsApp (nama plan, total, siapa membayar ke siapa). Tanpa backend, dampak besar untuk pemakaian split bill sehari-hari.

3.5 Kewajiban pribadi di dashboard
- Kartu "Kamu perlu membayar/menerima" lintas plan dari `compute_balances` (gabung dengan 2.3) + tautan langsung ke plan.

3.6 Ketahanan & aksesibilitas
- Skeleton/loading state saat `router.refresh()` dan perpindahan tab; pesan jelas bila koneksi realtime terputus.
- Tombol ikon (lihat bukti, menu anggota) diberi `aria-label`; fokus keyboard terlihat; target sentuh minimal 44px.
- Halaman error/404 khusus plan (id tidak ditemukan atau pengguna bukan anggota).

3.7 Plan berulang
- "Buat plan serupa" (salin budget & anggota) untuk acara rutin, alih-alih menyusun ulang dari nol.

## Prioritas pengerjaan (value ÷ effort)

1. Fase 1.4 UI join kode 8 digit (backend sudah ada; menutup onboarding alternatif).
2. Fase 1.1 Edit plan + target/split custom-persen (gap UI paling terlihat).
3. Fase 3.2 Catatan/kategori pengeluaran (prasyarat laporan; backend sudah menerima catatan dan kategori).
4. Fase 2.1 Laporan per plan (nilai tertinggi untuk beda dari catatan manual).
5. Fase 3.1 Setoran cepat isi sisa target (kecil, langsung terasa tiap setoran).
6. Fase 2.3 + 3.5 Ringkasan lintas plan & kewajiban pribadi (cepat, sering dipakai).
7. Fase 3.3 Filter/pencarian transaksi (makin penting seiring data bertambah).
8. Fase 3.4 Salin ringkasan tagihan (tanpa backend, dampak besar).
9. Fase 2.2 Export CSV — gabungkan dengan laporan.
10. Fase 3.6, 3.7, Grup (opsional), onboarding akun baru (sisa fase 0).