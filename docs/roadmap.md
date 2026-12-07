# Roadmap Barengan

Catatan perencanaan fitur per fase. Status dan prioritas hidup di sini; bukan janji
waktu pengerjaan.

---

## Fase 0 — UX & penguatan (selesai)

Selesai:
- [x] Notifikasi & saldo realtime (Supabase Realtime + `RealtimeRefresh` di dashboard, notifikasi, detail plan). Butuh migrasi 07 untuk activate.
- [x] Konfirmasi dialog untuk aksi destruktif (keluar plan, transfer kepemilikan, keluarkan anggota, ubah status ke Batalkan/Selesai) — pengganti `window.confirm`.
- [x] Notifikasi lebih berguna: mark-read per item, klik judul membuka plan, badge unread di header.
- [x] Perbaikan bug link notifikasi 404 (migrasi 08 + trigger normalisasi).
- [x] Saran pembagian pelunasan: penjelasan bahwa pembayaran tidak otomatis, jumlah & total transfer, peringatan bila ada pembayaran menunggu konfirmasi; anggota yang menjadi pembayar kini bisa mencatat transfernya sendiri (owner/bendahara tetap bisa mencatat untuk siapa pun).
- [x] Onboarding akun baru di dashboard (alur "buat plan → undang → setoran pertama", bisa disembunyikan).
- [x] Badge unread live di layout tanpa perlu refresh halaman (subscription Realtime ke notifikasi pengguna).

## Fase 1 — Fitur inti (selesai; GRP-06 ditunda)

1.1 Edit plan + atur target & pembagian
- [x] Edit nama/deskripsi/kategori/tanggal (RPC `update_plan`).
- [x] Ganti metode split: equal / custom / persentase (RPC `set_contribution_targets`).
- [x] Ubah target nominal per anggota; jumlah harus tetap = target budget.
- [x] UI tombol edit plan dan dialog pembagian di halaman detail.

1.2 Riwayat & koreksi (reverse) transaksi
- [x] Timeline per plan dari `activity_logs` (100 aktivitas terbaru).
- [x] Tombol koreksi transaksi terkonfirmasi untuk owner/bendahara; reversal memerlukan alasan dan transaksi asal tetap immutable.
- [x] RPC reversal mengunci transaksi asal dan mencegah reversal ganda.
- [x] Baris koreksi tampil sebagai nominal negatif, tidak dapat dikoreksi ulang; aksi koreksi hanya tersedia selama plan belum selesai/dibatalkan.
- Catatan: deploy migration `20261130000001_roadmap_fase1.sql` ke Supabase sebelum UI kode gabung/koreksi digunakan.

1.3 Transfer kepemilikan plan — SUDAH SELESAI (menu + konfirmasi + RPC `transfer_ownership`).

1.4 Tambah anggota via kode 8 digit (SELESAI)
- [x] Jalur join 8 digit, kode unik dan berlaku 7 hari; owner/bendahara dapat membuat/rotasi kode dari detail plan.
- [x] Input kode tersedia dari dashboard mobile dan desktop; validasi salah/kedaluwarsa, plan tertutup/penuh, dan redirect ke plan setelah join.
- Catatan: deploy migration `20261130000001_roadmap_fase1.sql` sebelum memakai kode gabung.

Opsional / tunda:
- [x] 1.4b Grup — UI GRP-01–05: overview, plan terkait grup dengan progres/filter, aktivitas terfilter, profil/role anggota, undangan, edit foto/detail, keluar/keluarkan, dan arsip.
- [x] Membuat plan dari grup tanpa otomatis menambahkan anggota grup sebagai anggota plan.
- [ ] GRP-06 Mengundang semua anggota grup ke plan baru dengan konfirmasi (ditunda ke Fase 2).
- Catatan: deploy migration `20261202000001_phase1_plan_editing.sql`, `20261202000002_phase1_group_management.sql`, `20261202000003_group_feature_core.sql`, dan `20261202000004_group_member_rpc_only.sql` untuk edit plan, foto, ringkasan/aktivitas grup, dan pengelolaan role.

## Fase 2 — Laporan & akuntabilitas (sedang berjalan)

2.1 Laporan per plan (selesai)
- [x] Ringkasan setoran terverifikasi, pengeluaran bersih per kategori, serta penggunaan budget keseluruhan dan per item.
- [x] Pergerakan per anggota: setoran, status target, pembayaran pribadi, tanggungan pengeluaran, dan saldo akhir dari `compute_balances`.
- [x] Visualisasi bar per kategori dan ring proporsi penggunaan anggaran.
- Catatan: pemasukan tidak memiliki kategori; setoran yang belum terverifikasi tidak dihitung sebagai pemasukan/saldo. Koreksi pengeluaran mengurangi kategori dan item budget transaksi asal.

2.2 Export data (belum dimulai)
- CSV per plan (transaksi tersaring) + ringkasan tagihan per anggota. Opsional PDF nanti.

2.3 Dashboard ringkasan lintas plan
- Total dana terkumpul vs target, tunggakan per anggota (`compute_balances` lintas plan), plan yang perlu perhatian.

## Fase 3 — UX lanjutan (hasil review aplikasi)

3.1 Setoran cepat "isi sisa target" (langkah berikutnya)
- Di dialog kontribusi, tombol "Isi sisa target" = `plan_members.target_amount` dikurangi kontribusi terkonfirmasi anggota tersebut; mengurangi salah ketik nominal.
- Tampilkan sisa kewajiban per anggota di tab Kontribusi.

3.2 Pengeluaran: catatan, kategori, dan kaitan item budget
- [x] Form pengeluaran menyimpan catatan, kategori, dan kaitan item budget; daftar pengeluaran menampilkan detail tersebut. Migrasi `20261207000001_expense_details.sql` memvalidasi kategori dan item budget terhadap plan.
- Catatan: kode sudah di-push. Terapkan migrasi `20261207000001_expense_details.sql` ke Supabase sebelum memakai fitur; tes pgTAP database belum dijalankan.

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

1. Fase 3.1 Setoran cepat isi sisa target (kecil, langsung terasa tiap setoran).
2. Fase 2.3 + 3.5 Ringkasan lintas plan & kewajiban pribadi (cepat, sering dipakai).
3. Fase 3.3 Filter/pencarian transaksi (makin penting seiring data bertambah).
4. Fase 3.4 Salin ringkasan tagihan (tanpa backend, dampak besar).
5. Fase 2.2 Export CSV — gabungkan dengan laporan.
6. Fase 3.6, 3.7, dan GRP-06.
