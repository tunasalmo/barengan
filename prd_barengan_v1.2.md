# PRD — Barengan

**Product Requirements Document**

| Atribut | Nilai |
|---|---|
| Versi | 1.2 (revisi dari 1.1) |
| Kategori produk | Shared Finance & Expense Management |
| Platform | Responsive Web Application (Next.js di Vercel, backend Supabase) |
| Autentikasi | Email + password yang dibuat pengguna, diverifikasi dengan OTP email |
| Bahasa utama | Bahasa Indonesia |
| Mata uang | Rupiah (IDR), disimpan sebagai bilangan bulat |
| Zona waktu | Asia/Jakarta (WIB), disimpan UTC, ditampilkan sesuai preferensi pengguna |
| Status dokumen | Draft untuk review |

---

## 0. Ringkasan Perubahan

### 0.1 Perubahan v1.1 → v1.2 (arsitektur dan autentikasi)

| # | Perubahan | Bagian |
|---|---|---|
| 1 | **Autentikasi disederhanakan:** pengguna hanya memakai **email + password buatan sendiri**, dengan **OTP email** untuk verifikasi pendaftaran dan reset password. Tidak ada login sosial, nomor telepon, atau SMS. | §6.1 |
| 2 | **Stack diganti** dari Laravel/PHP/MySQL ke **Next.js (Vercel) + Supabase** (Postgres, Auth, Storage). Alasan: Vercel tidak ditujukan untuk menjalankan aplikasi PHP/Laravel, sedangkan Supabase menyediakan Auth OTP, Postgres, dan Storage dalam satu layanan. | §11 |
| 3 | **Otorisasi dipindah ke database** memakai Row Level Security (RLS) Postgres, sehingga aturan privasi plan tetap berlaku walau ada bug di lapisan aplikasi. | §9.5, §10 |
| 4 | **Operasi keuangan** (verifikasi, split, settlement) dijalankan sebagai fungsi Postgres atomik, bukan logika terpisah di klien. | §8.6, §9.5 |
| 5 | **Anggota tanpa akun dikeluarkan dari lingkup**: setiap anggota wajib punya akun (keputusan produk, menjawab Open Question #1 di v1.1). | §1.4, §15.3 |
| 6 | Ditambahkan **syarat operasional hosting**: SMTP kustom wajib untuk OTP, batasan paket gratis Vercel dan Supabase, region Singapura, dan konfigurasi lingkungan. | §11, §15.1 |

### 0.2 Perubahan v1.0 → v1.1

Revisi v1.1 menyempurnakan PRD tanpa mengubah visi produk. Perubahan utamanya:

| # | Masalah di v1.0 | Perbaikan di v1.1 |
|---|---|---|
| 1 | **Acceptance Criteria MVP tidak selaras dengan roadmap.** Kriteria MVP mencakup kontribusi, pengeluaran, utang-piutang, dan pelunasan, padahal di roadmap fitur tersebut ada di Phase 2. | Lingkup MVP didefinisikan ulang (§13) dan seluruh roadmap disejajarkan dengan acceptance criteria. |
| 2 | **Model keuangan ambigu.** Tidak jelas bagaimana kontribusi (dana kas) berinteraksi dengan pengeluaran dan saldo utang-piutang. | Ditambahkan konsep *Dana Kas* dan *Pemegang Dana*, rumus saldo bersih yang lengkap, dan contoh perhitungan (§8). |
| 3 | **Goals dan Plan tumpang tindih.** | Ditetapkan: Goal bukan entitas terpisah, melainkan tahap *Planning* di dalam Plan (§3, §6.5). |
| 4 | **Role kurang rinci.** Siapa yang boleh memverifikasi kontribusi atau mengubah budget tidak jelas. | Ditambahkan role di level plan dan matriks izin (§4). |
| 5 | **Fitur lintas phase tidak konsisten** (mis. Notifications ada di navigasi MVP tapi Phase 3; Percentage Split ada di §5.6 tapi Phase 3; Smart Settlement ada di §5.9 dan di "future"). | Dirapikan dan diberi prioritas P0/P1/P2 per requirement (§6, §12). |
| 6 | **Tidak ada metrik keberhasilan, non-goals, asumsi, risiko, dan open questions.** | Ditambahkan (§1, §15). |
| 7 | **Edge case belum dibahas** (anggota keluar, plan dibatalkan, pembulatan, edit setelah konfirmasi, undangan kedaluwarsa). | Ditambahkan aturan eksplisit (§8.6–8.9). |
| 8 | **Requirement tidak dapat diuji.** Banyak butir berbentuk daftar fitur tanpa ID atau kriteria. | Setiap requirement diberi ID dan prioritas; acceptance criteria ditulis dalam format Given/When/Then (§13). |
| 9 | **Spesifikasi data dan NFR terlalu umum.** | Ditambahkan field kunci, constraint, target performa, keamanan, privasi (UU PDP), aksesibilitas, dan retensi data (§9, §10). |
| 10 | **Guest/landing page, undangan, upload file, dan Admin belum didefinisikan.** | Ditambahkan (§6.1, §6.4, §6.9, §6.13). |

---

## 1. Product Overview

Barengan adalah aplikasi pengelolaan keuangan bersama yang membantu sekelompok orang merencanakan kegiatan, menentukan anggaran, membagi kontribusi, mencatat pengeluaran, dan menyelesaikan utang-piutang secara transparan.

Barengan bukan sekadar kalkulator *split bill*. Aplikasi ini mendukung seluruh siklus kegiatan bersama: **rencana → pengumpulan dana → pelaksanaan → pencatatan pengeluaran → pelunasan → laporan akhir**.

### 1.1 Problem Statement

- Sulit menentukan jumlah uang yang perlu disiapkan setiap anggota.
- Tidak ada pencatatan kontribusi yang terpusat.
- Anggota sulit mengetahui siapa yang sudah atau belum membayar.
- Pengeluaran aktual tidak selalu sesuai anggaran awal.
- Perhitungan utang-piutang dan pelunasan membingungkan.
- Informasi keuangan tersebar di chat grup dan catatan pribadi, sehingga rawan sengketa dan salah hitung.

### 1.2 Product Goals

1. Mempermudah perencanaan keuangan bersama.
2. Memberikan transparansi anggaran dan kontribusi setiap anggota.
3. Mengotomatisasi pembagian biaya dan perhitungan saldo.
4. Mempermudah pencatatan kontribusi dan pengeluaran aktual.
5. Mengurangi kompleksitas pelunasan utang-piutang.
6. Menyediakan laporan yang mudah dipahami seluruh anggota.

### 1.3 Success Metrics

Target awal bersifat hipotesis dan perlu divalidasi setelah beta.

| Metrik | Definisi | Target 3 bulan setelah rilis MVP |
|---|---|---|
| Activation rate | % pengguna baru yang membuat atau bergabung ke minimal 1 plan dalam 7 hari | ≥ 50% |
| Plan completion | % plan berstatus *Completed* dari plan yang dimulai | ≥ 40% |
| Multi-member plan | % plan dengan ≥ 3 anggota aktif | ≥ 60% |
| Verifikasi kontribusi | Median waktu dari kontribusi diajukan hingga diverifikasi | ≤ 24 jam |
| Akurasi keuangan | Jumlah insiden selisih saldo (Σ saldo bersih ≠ 0) | 0 |
| Retensi | % pengguna yang kembali membuat/ikut plan kedua dalam 60 hari | ≥ 30% |
| Kualitas | Bug keuangan severity tinggi yang lolos ke produksi | 0 |

### 1.4 Non-Goals (di luar lingkup MVP)

- Memproses atau menyimpan dana pengguna (Barengan **bukan** dompet, bank, atau payment gateway).
- Verifikasi pembayaran otomatis dan integrasi QRIS.
- Aplikasi mobile native.
- Dukungan multi-mata-uang.
- Pembayaran bunga, denda, atau cicilan berbunga.
- Fitur sosial seperti feed publik atau chat internal.
- Login sosial (Google, Apple, dll.), login via nomor telepon/SMS, dan *magic link*; satu-satunya metode masuk adalah email + password.
- Anggota tanpa akun (setiap anggota harus register dan verifikasi email).

### 1.5 Asumsi

- Aplikasi di-hosting di **Vercel** (frontend + server Next.js) dan **Supabase** (Postgres, Auth, Storage, Realtime).
- Pengguna hanya memiliki satu identitas: **email + password**. OTP dikirim ke email tersebut.
- Semua pembayaran terjadi di luar aplikasi (transfer bank, e-wallet, tunai). Aplikasi hanya **mencatat**.
- Setiap anggota memiliki akun terdaftar dan terverifikasi. Anggota tanpa akun tidak didukung.
- Satu plan menggunakan satu mata uang, yaitu IDR.
- Pemegang dana kas (jika ada) dipercaya oleh anggota plan; aplikasi tidak menjamin dana.

---

## 2. Target Users & Persona

| Segmen | Kebutuhan utama |
|---|---|
| Teman/kelompok liburan | Patungan budget trip, bagi biaya selama perjalanan |
| Pasangan/keluarga | Pengeluaran rutin bersama dan transparan |
| Penghuni kos/kontrakan | Iuran bulanan, belanja bersama |
| Komunitas/organisasi | Iuran anggota, pelaporan ke anggota |
| Panitia acara | Anggaran acara, kontribusi, laporan pertanggungjawaban |
| Kelompok pembelian kolektif | Pembagian biaya barang dan ongkir |

**Persona utama**

- **Rina (28), koordinator trip** — membuat plan, menagih teman, ingin tahu siapa yang belum bayar tanpa mengejar satu per satu. Berperan sebagai Plan Owner dan sering menjadi Pemegang Dana.
- **Dimas (26), anggota** — ingin tahu berapa yang harus ia bayar, kapan, dan ke mana. Ingin bukti bahwa setorannya tercatat.
- **Bu Sari (45), bendahara arisan/komunitas** — butuh laporan yang bisa diekspor dan dipertanggungjawabkan.

---

## 3. Konsep Domain & Glosarium

| Istilah | Definisi |
|---|---|
| **Plan Template** | Template bawaan sistem (mis. Liburan ke Bali). Dikelola Admin; tidak berubah ketika dipakai pengguna. |
| **Plan** | Kegiatan nyata yang dibuat pengguna, dari template atau dari nol. Satu-satunya wadah transaksi keuangan. |
| **Group** | Kumpulan orang yang dapat mengelola satu atau beberapa plan. Satu grup dapat memiliki banyak plan; plan boleh tanpa grup. |
| **Goal** | Bukan entitas terpisah. Goal adalah *target budget dan tanggal* di dalam Plan pada tahap *Planning*. |
| **Dana Kas** | Kumpulan kontribusi terkonfirmasi anggota yang dipakai membayar pengeluaran plan. |
| **Pemegang Dana** | Anggota plan yang secara fisik menerima/memegang kontribusi (bisa Owner atau Bendahara). Bisa kosong jika plan tidak memakai dana kas. |
| **Kontribusi** | Setoran anggota ke Dana Kas. Bukan pengeluaran. |
| **Pengeluaran** | Biaya aktual yang dibayar dari Dana Kas atau dari kantong pribadi anggota. |
| **Tanggungan (Split)** | Bagian biaya sebuah pengeluaran yang menjadi kewajiban seorang anggota. |
| **Saldo Bersih** | Selisih hak dan kewajiban anggota (lihat §8.4). |
| **Settlement** | Pembayaran antar anggota untuk menyelesaikan saldo bersih. Dicatat sebagai transaksi tersendiri. |
| **OTP (One-Time Password)** | Kode numerik sekali pakai yang dikirim ke email pengguna untuk memverifikasi pendaftaran atau mereset password. Kedaluwarsa singkat dan hanya berlaku sekali. |
| **RLS (Row Level Security)** | Fitur Postgres yang membatasi baris data yang boleh dibaca/diubah tiap pengguna, ditegakkan di level database. |
| **Konfirmasi** | Persetujuan pihak berwenang bahwa uang benar-benar diterima. Hanya data terkonfirmasi yang masuk perhitungan resmi. |

---

## 4. User Roles & Permissions

### 4.1 Role

| Role | Level | Deskripsi |
|---|---|---|
| Guest | Sistem | Belum login. Melihat landing page dan template publik. |
| User | Sistem | Pengguna terdaftar. Membuat plan, bergabung via undangan. |
| Admin | Sistem | Mengelola pengguna, kategori, template, dan moderasi. **Tidak** otomatis dapat melihat data keuangan plan privat. |
| Plan Owner | Plan | Pembuat plan; otomatis menjadi anggota. Penuh atas plan. Dapat dipindahkan (transfer ownership). |
| Plan Treasurer (Bendahara) | Plan | Opsional, ditunjuk Owner. Dapat memverifikasi kontribusi dan settlement. |
| Plan Member | Plan | Anggota biasa. |

### 4.2 Matriks Izin Level Plan

✓ = diizinkan, ◐ = diizinkan dengan syarat, ✗ = tidak.

| Aksi | Owner | Treasurer | Member |
|---|:-:|:-:|:-:|
| Lihat overview, anggota, budget, laporan (plan privat) | ✓ | ✓ | ✓ |
| Ubah nama, deskripsi, deadline, visibilitas | ✓ | ✗ | ✗ |
| Ubah target budget / rincian budget | ✓ | ◐ (jika diizinkan Owner) | ✗ (dapat mengusulkan) |
| Undang / keluarkan anggota | ✓ | ✗ | ✗ |
| Tunjuk Bendahara / Pemegang Dana | ✓ | ✗ | ✗ |
| Catat kontribusi sendiri | ✓ | ✓ | ✓ |
| Verifikasi kontribusi orang lain | ✓ | ✓ | ✗ |
| Verifikasi kontribusi **sendiri** | ✗ | ✗ | ✗ (wajib oleh pihak lain) |
| Tambah pengeluaran | ✓ | ✓ | ✓ (sesuai pengaturan plan) |
| Edit/hapus pengeluaran | ✓ | ◐ (milik sendiri) | ◐ (milik sendiri, sebelum terkunci) |
| Catat settlement | ✓ | ✓ | ✓ (sebagai pembayar) |
| Konfirmasi settlement | ◐ (hanya sebagai penerima atau penengah) | ◐ | ◐ (hanya sebagai penerima) |
| Ubah status plan | ✓ | ✗ | ✗ |
| Ekspor laporan | ✓ | ✓ | ✓ |
| Keluar dari plan | ◐ (setelah transfer ownership) | ◐ | ◐ (aturan §8.7) |

**Prinsip:** tidak ada pengguna yang boleh memverifikasi atau mengonfirmasi transaksi keuangannya sendiri (*separation of duties*). Jika Owner adalah satu-satunya pihak lain, kontribusi Owner diverifikasi Bendahara atau ditandai "dikonfirmasi sendiri" dengan label jelas dan tercatat di audit trail.

---

## 5. Application Structure & Navigation

Navigasi utama setelah login:

1. **Home** — dashboard, ringkasan, plan aktif, rekomendasi template.
2. **My Plans** — seluruh plan yang dibuat atau diikuti.
3. **Groups** — daftar grup dan anggota.
4. **Transactions** — kontribusi, pengeluaran, pelunasan lintas plan (hanya baca; aksi dilakukan di dalam plan).
5. **Notifications** — pemberitahuan dan tindakan tertunda.
6. **Profile** — profil, keamanan, preferensi, logout.

### Sitemap

```text
BARENGAN
│
├── Public (Guest)
│   ├── Landing Page
│   ├── Template Gallery (publik)
│   └── Terms, Privacy Policy
│
├── Authentication
│   ├── Login
│   ├── Register
│   ├── Forgot / Reset Password
│   └── Verify Email
│
├── Home
│   ├── Dashboard (Quick Summary)
│   ├── My Active Plans
│   ├── Featured Plans / Template Catalog
│   └── Recent Activities
│
├── My Plans
│   ├── All / Active / Completed / Archived
│   ├── Create Plan (Template | Custom)
│   ├── Join Plan (via kode/tautan)
│   └── Plan Detail
│       ├── Overview
│       ├── Members
│       ├── Budget
│       ├── Contributions
│       ├── Expenses
│       ├── Settlements
│       ├── Reports
│       ├── Activity History
│       └── Settings (Owner)
│
├── Groups
│   ├── Group List
│   ├── Create Group
│   └── Group Detail (anggota, plan, undangan)
│
├── Transactions
│   ├── Contributions
│   ├── Expenses
│   └── Settlements
│
├── Notifications
│
├── Profile
│   ├── Edit Profile
│   ├── Security
│   └── Settings (notifikasi, bahasa, zona waktu)
│
└── Admin (role Admin)
    ├── Users
    ├── Categories
    ├── Plan Templates
    └── Moderation & Audit Log
```

---

## 6. Functional Requirements

Prioritas: **P0** = wajib MVP, **P1** = penting, rilis setelah MVP, **P2** = diinginkan. Kolom *Phase* mengacu pada §12.

### 6.1 Authentication & Landing

**Prinsip:** pengguna cukup membuat **email dan password sendiri**. Email dibuktikan kepemilikannya dengan **kode OTP** yang dikirim ke inbox. Tidak ada metode login lain.

**Alur utama**

```text
REGISTER                          LOGIN                       LUPA PASSWORD
Isi nama, email, password         Email + password            Isi email
→ OTP dikirim ke email            → masuk ke Home             → OTP dikirim ke email
→ Masukkan kode OTP                                           → Masukkan OTP
→ Akun aktif, otomatis login                                  → Buat password baru
```

**Alur Register**
1. Pengguna mengisi nama lengkap, email, password, konfirmasi password, dan menyetujui Terms & Privacy.
2. Sistem membuat akun berstatus *belum terverifikasi* dan mengirim OTP ke email.
3. Pengguna memasukkan OTP di halaman verifikasi (input kode, tombol *Kirim ulang*, penghitung mundur).
4. OTP valid: akun terverifikasi, sesi dibuat, pengguna diarahkan ke Home (atau kembali ke halaman undangan jika datang dari tautan undangan).
5. OTP salah/kedaluwarsa: pesan jelas dan opsi kirim ulang.

**Alur Login**
- Pengguna memasukkan email dan password. Akun yang belum terverifikasi diarahkan ke halaman verifikasi OTP dan dapat meminta kode baru.
- Login **tidak** meminta OTP pada setiap masuk. OTP dipakai untuk verifikasi pendaftaran, reset password, dan (opsional, P2) tindakan sensitif.

**Alur Lupa Password**
1. Pengguna memasukkan email.
2. Sistem selalu menampilkan pesan netral ("Jika email terdaftar, kode telah dikirim") agar tidak membocorkan apakah email terdaftar.
3. Pengguna memasukkan OTP, lalu membuat password baru.
4. Semua sesi lama dicabut dan pengguna diminta login ulang (atau otomatis login sesuai kebijakan keamanan yang dipilih).

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| AUTH-01 | Register dengan nama lengkap, email, password, konfirmasi password, dan persetujuan Terms & Privacy | P0 | 1 |
| AUTH-02 | Validasi: format email, email dinormalisasi (huruf kecil, trim) dan unik, password minimal 8 karakter (disarankan kombinasi huruf dan angka, tolak password yang sangat umum), konfirmasi cocok. Validasi di klien dan server | P0 | 1 |
| AUTH-03 | **Verifikasi email dengan OTP**: kode numerik dikirim ke email saat register; akun belum terverifikasi tidak dapat membuat plan, bergabung ke plan, atau melihat data plan | P0 | 1 |
| AUTH-04 | OTP: sekali pakai, kedaluwarsa **maksimal 10 menit** (dikonfigurasi di Supabase), panjang kode mengikuti konfigurasi proyek (6 atau 8 digit; UI tidak boleh mengasumsikan panjang tetap, ambil dari konfigurasi) | P0 | 1 |
| AUTH-05 | Kirim ulang OTP dengan jeda minimal 60 detik; batas jumlah kirim per email per jam; kode lama menjadi tidak valid saat kode baru dikirim (atau sesuai perilaku Supabase, didokumentasikan) | P0 | 1 |
| AUTH-06 | Batas percobaan salah OTP (mis. 5 kali), setelah itu pengguna harus meminta kode baru | P0 | 1 |
| AUTH-07 | Login dengan email + password, show/hide password, pesan error generik ("Email atau password salah") | P0 | 1 |
| AUTH-08 | "Ingat saya": menentukan durasi sesi (mis. 30 hari dengan *refresh token*) dibanding sesi singkat tanpa opsi tersebut | P1 | 1 |
| AUTH-09 | Lupa password dengan OTP email; pesan netral untuk email tidak terdaftar; password baru wajib berbeda dari yang lama; semua sesi lain dicabut setelah reset | P0 | 1 |
| AUTH-10 | Rate limiting login, register, kirim OTP, dan reset (per IP dan per email) beserta penguncian sementara; CAPTCHA (mis. Cloudflare Turnstile) diaktifkan pada register dan kirim OTP untuk mencegah penyalahgunaan kuota email | P0 | 1 |
| AUTH-11 | Redirect setelah login ke Home; jika berasal dari tautan undangan, kembali ke undangan itu (parameter `next` hanya boleh berupa path internal, untuk mencegah *open redirect*) | P0 | 1 |
| AUTH-12 | Ubah email akun: wajib verifikasi OTP ke email **baru** (dan sebaiknya konfirmasi ke email lama) | P1 | 3 |
| AUTH-13 | Logout dari perangkat ini dan dari semua perangkat | P1 | 3 |
| AUTH-14 | Email OTP berbahasa Indonesia, berisi kode, masa berlaku, dan peringatan "jangan bagikan kode ini"; tampil dari domain pengirim sendiri (SPF, DKIM, DMARC terkonfigurasi) | P0 | 1 |
| AUTH-15 | Step-up OTP untuk tindakan sensitif (ubah password, ubah email, hapus akun, transfer ownership) | P2 | 3 |
| AUTH-16 | Landing page untuk Guest: value proposition, cara kerja, galeri template publik, CTA daftar | P1 | 1 |

**Catatan implementasi (Supabase Auth)**
- Gunakan `signUp` (email + password), lalu `verifyOtp` dengan tipe `signup` untuk memverifikasi kode. Reset password memakai `resetPasswordForEmail` lalu `verifyOtp` tipe `recovery`, kemudian `updateUser` untuk password baru.
- Template email Supabase harus diubah agar menampilkan **kode** (`{{ .Token }}`), bukan hanya tautan konfirmasi. Mengubah template memerlukan **SMTP kustom** (lihat §11.3).
- Konfirmasi email wajib diaktifkan (*Confirm email = on*).
- Sesi dikelola dengan paket `@supabase/ssr` (cookie HttpOnly) agar sesi tersedia di server Next.js.
- Aturan kekuatan password dan panjang OTP diatur di dashboard Supabase dan **harus** sama dengan validasi di UI.
- Login sosial, magic link, dan SMS dinonaktifkan di konfigurasi proyek.

### 6.2 Home Page

**A. Welcome Section** — sapaan, tombol *Create Plan*, akses cepat notifikasi dan profil.

**B. Quick Summary** — setiap angka harus punya definisi dan tidak mencampur konsep (lihat §8.10):

| Kartu | Definisi |
|---|---|
| Plan aktif | Jumlah plan berstatus Planning, Collecting, atau In Progress tempat pengguna menjadi anggota |
| Total kontribusi saya | Σ kontribusi *terkonfirmasi* milik pengguna pada plan aktif |
| Pengeluaran yang saya bayar | Σ pengeluaran yang pengguna talangi dari kantong pribadi pada plan aktif |
| Kewajiban saya | Σ saldo bersih negatif pengguna lintas plan aktif |
| Piutang saya | Σ saldo bersih positif pengguna lintas plan aktif |

Jika pengguna berada di beberapa plan, kewajiban dan piutang **tidak** dikompensasi lintas plan secara otomatis; tampilkan per plan dan total terpisah.

**C. My Active Plans** — card: nama, gambar, kategori, target budget, jumlah anggota, progress kontribusi, deadline, status.

**D. Featured Plans / Katalog Template** — kategori:

| Kategori | Contoh template |
|---|---|
| Travel & Vacation | Liburan ke Bali, Trip ke Bandung |
| Food & Hangout | Makan Bersama, Nongkrong |
| Event & Celebration | Birthday Party, Graduation Party |
| Living & Household | Patungan Kos, Belanja Bulanan |
| Shopping Together | Beli Barang Kolektif |
| Transportation | Sewa Mobil, Patungan Bensin |
| Custom Plan | Rencana Bebas |

Setiap template menampilkan nama, deskripsi, cover, kategori, estimasi jumlah anggota, rentang budget, dan rekomendasi rincian biaya. Tampilkan label "Estimasi, bukan harga tetap" dan tanggal terakhir pembaruan template.

**E. Use Template Flow**

1. Pengguna memilih template dan melihat detail serta estimasi.
2. Memilih **Use This Plan**.
3. Mengubah nama, deskripsi, budget, tanggal, dan rincian biaya (nilai awal disalin dari template).
4. Menentukan grup atau anggota yang diundang (boleh dilewati dan dilakukan nanti).
5. Sistem membuat plan baru dengan status *Planning* dan menyimpan `template_id` sebagai referensi.
6. Template asli tidak berubah, dan perubahan template di kemudian hari **tidak** memengaruhi plan yang sudah dibuat (data disalin, bukan ditautkan).

**F. Create Custom Plan** — membuat plan dari awal tanpa template.

**G. Recent Activities** — aktivitas relevan terbaru (anggota bergabung, kontribusi, pengeluaran, konfirmasi), hanya dari plan yang boleh dilihat pengguna.

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| HOME-01 | Welcome section, Quick Summary, My Active Plans | P0 | 1 |
| HOME-02 | Katalog template dengan filter kategori dan pencarian | P0 | 1 |
| HOME-03 | Use Template Flow dan Create Custom Plan | P0 | 1 |
| HOME-04 | Recent Activities | P1 | 2 |
| HOME-05 | Empty state untuk pengguna baru: panduan 3 langkah (buat plan, undang, catat) | P0 | 1 |

### 6.3 Group Management

Group adalah wadah orang. Satu grup dapat memiliki banyak plan, dan plan dapat dibuat tanpa grup.

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| GRP-01 | Buat grup (nama, deskripsi, foto) dan edit oleh admin grup | P0 | 1 |
| GRP-02 | Undang anggota via tautan atau kode undangan | P0 | 1 |
| GRP-03 | Lihat daftar anggota; admin grup dapat mengeluarkan anggota | P0 | 1 |
| GRP-04 | Keluar dari grup (tidak otomatis keluar dari plan yang sudah berjalan) | P0 | 1 |
| GRP-05 | Arsipkan grup (plan tetap dapat diakses oleh anggotanya) | P1 | 2 |
| GRP-06 | Membuat plan dari grup otomatis mengundang seluruh anggota grup (dengan konfirmasi) | P1 | 2 |

Aturan: mengeluarkan anggota dari grup tidak menghapus keanggotaannya di plan yang sedang berjalan. Pengeluaran anggota dari plan hanya diatur oleh §8.7.

### 6.4 Invitation & Join Flow

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| INV-01 | Undangan lewat tautan unik atau kode; dapat dibatasi (kedaluwarsa, jumlah pemakaian) dan dicabut oleh Owner | P0 | 1 |
| INV-02 | Default masa berlaku tautan 7 hari; kode tidak dapat ditebak (≥ 128 bit entropi untuk tautan) | P0 | 1 |
| INV-03 | Penerima yang belum punya akun diarahkan register dan verifikasi OTP, lalu otomatis kembali ke undangan; token undangan tetap valid selama proses ini | P0 | 1 |
| INV-04 | Plan privat: bergabung memerlukan persetujuan Owner jika diaktifkan di pengaturan | P1 | 2 |
| INV-05 | Anggota baru yang bergabung **setelah** ada pengeluaran: sistem menanyakan apakah ia ikut menanggung pengeluaran sebelumnya (default: tidak) | P1 | 2 |
| INV-06 | Anggota baru memengaruhi Equal Split: target kontribusi dihitung ulang dan Owner menerima peringatan serta ringkasan dampak sebelum disimpan | P0 | 1 |

### 6.5 Plan Management

Informasi plan: nama, deskripsi, kategori, cover, target budget, start date, target date (deadline), maksimum anggota (opsional), metode kontribusi, visibilitas (private/public), grup terkait (opsional), pengaturan *dana kas* (ya/tidak, Pemegang Dana).

**Status plan dan transisi**

| Status | Keterangan | Transisi yang diizinkan |
|---|---|---|
| Planning | Rencana dan budget disusun | → Collecting, → Cancelled |
| Collecting | Pengumpulan kontribusi | → In Progress, → Planning (jika belum ada kontribusi terkonfirmasi), → Cancelled |
| In Progress | Kegiatan berjalan; pengeluaran dicatat | → Completed, → Cancelled |
| Completed | Kegiatan dan pelunasan selesai | → In Progress (hanya Owner, tercatat, selama belum diarsipkan) |
| Cancelled | Plan dibatalkan | Final; memicu penyelesaian dana (§8.8) |

Aturan bisnis:

- Pengeluaran dapat dicatat pada *Collecting* dan *In Progress*. Pada *Planning* hanya diizinkan jika plan tidak memakai dana kas.
- Plan dapat berstatus **Completed** hanya jika tidak ada kontribusi/settlement berstatus pending, dan sisa dana kas telah ditetapkan penyelesaiannya (dikembalikan, dialihkan, atau didonasikan, lihat §8.8). Owner dapat memaksa selesai dengan konfirmasi eksplisit dan peringatan; kondisi tercatat di audit trail.
- Setiap perubahan status disimpan dengan pelaku, waktu, status lama/baru, dan alasan (wajib untuk Cancelled).
- Plan *Completed* dan *Cancelled* bersifat baca-saja kecuali settlement yang tertunda.

**Plan Detail** — tab Overview, Members, Budget, Contributions, Expenses, Settlements, Reports, Activity History, dan Settings. Overview menampilkan deskripsi, target budget, dana terkumpul (terkonfirmasi), progress, deadline, jumlah anggota, status, dan ringkasan pengeluaran.

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| PLN-01 | Buat plan (custom/template) dengan validasi: nama wajib, budget ≥ 0 dan bilangan bulat, deadline ≥ start date | P0 | 1 |
| PLN-02 | Plan Detail dengan tab sesuai izin role | P0 | 1 |
| PLN-03 | Perubahan status sesuai aturan transisi dan riwayat status | P0 | 1 |
| PLN-04 | Visibilitas privat: hanya anggota dan pengguna dengan undangan yang dapat mengakses; URL plan tidak menampilkan data bagi non-anggota (HTTP 403/404) | P0 | 1 |
| PLN-05 | Plan publik: hanya menampilkan informasi non-keuangan (nama, deskripsi, kategori, jumlah anggota); data keuangan tidak pernah publik | P2 | 4 |
| PLN-06 | Transfer ownership ke anggota lain | P1 | 2 |
| PLN-07 | Duplikasi plan (tanpa transaksi) | P2 | 3 |
| PLN-08 | Arsip plan | P1 | 2 |

### 6.6 Budget Planning (Goals)

Goal adalah bagian dari Plan: target budget, target tanggal, anggota, dan rincian estimasi. Contoh: empat orang ingin liburan dengan target Rp6.000.000 dalam tiga bulan.

**Budget Breakdown**

| Kebutuhan | Estimasi |
|---|---:|
| Transportasi | Rp2.000.000 |
| Penginapan | Rp1.500.000 |
| Konsumsi | Rp1.000.000 |
| Tiket wisata | Rp1.000.000 |
| Dana cadangan | Rp500.000 |
| **Total** | **Rp6.000.000** |

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| BDG-01 | Tambah, ubah, hapus item budget (kategori, nama, nominal); total dihitung otomatis | P0 | 1 |
| BDG-02 | Target budget plan = total item budget, atau dapat ditetapkan manual dengan selisih ditampilkan eksplisit | P0 | 1 |
| BDG-03 | Setiap perubahan budget setelah status *Collecting* dicatat (nilai lama, baru, pelaku, waktu, alasan) dan diberitahukan ke anggota | P0 | 1 |
| BDG-04 | Perubahan budget menghitung ulang target kontribusi dan menampilkan dampak per anggota sebelum disimpan | P0 | 1 |
| BDG-05 | Anggota dapat mengusulkan perubahan budget; Owner menyetujui atau menolak | P2 | 3 |
| BDG-06 | Perbandingan estimasi vs realisasi per item/kategori (item pengeluaran dipetakan ke kategori budget) | P1 | 3 |
| BDG-07 | Menyelesaikan atau membatalkan "goal" sama dengan mengubah status plan (§6.5) | P0 | 1 |

### 6.7 Contribution Calculator

| Metode | Cara kerja | Phase |
|---|---|---|
| Equal Split | Total target dibagi rata ke semua anggota | 1 (P0) |
| Custom Split | Nominal ditentukan per anggota; total harus = target | 1 (P0) |
| Percentage Split | Persentase per anggota; total harus = 100% | 3 (P1) |
| Flexible Contribution | Anggota menentukan nominal sendiri sesuai kesepakatan | 3 (P1) |

Contoh Equal Split: Rp6.000.000 / 4 anggota = Rp1.500.000 per anggota.

**Contribution Schedule** — rekomendasi setoran mingguan atau bulanan berdasarkan *sisa target kontribusi* dan *waktu yang tersedia*. Contoh: target Rp1.500.000/anggota, 3 bulan → Rp500.000/bulan. Jika sudah ada setoran terkonfirmasi, jadwal dihitung dari sisa: `Rekomendasi per periode = Sisa target ÷ Jumlah periode tersisa` (dibulatkan ke atas ke kelipatan Rp1.000, periode terakhir menyerap selisih).

Aturan:

- Total target kontribusi harus dapat direkonsiliasi dengan target budget. Jika berbeda (Flexible), tampilkan **kekurangan** atau **kelebihan** alokasi secara eksplisit.
- Pembulatan mengikuti §8.9.
- Perubahan jumlah anggota atau budget menghasilkan **versi target kontribusi baru**. Setoran yang sudah terkonfirmasi tidak berubah; hanya sisa target yang dihitung ulang.

### 6.8 Contribution Management

Pembayaran dilakukan di luar aplikasi dan dicatat manual. Mengunggah bukti transfer **tidak** otomatis berarti dana diterima.

**Status kontribusi:** `Unpaid` → `Pending Verification` → `Paid` atau `Rejected`.
Status *Unpaid / Partially Paid / Paid / Overpaid* anggota diturunkan (*derived*) dari total setoran terkonfirmasi dibanding targetnya; sedangkan `Pending Verification`, `Paid`, dan `Rejected` adalah status per **setoran** (satu baris kontribusi).

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| CON-01 | Lihat target kontribusi pribadi dan seluruh anggota (sesuai izin) | P0 | 1 |
| CON-02 | Catat setoran: nominal, tanggal bayar, metode, catatan, bukti transfer (opsional) | P0 | 2 |
| CON-03 | Dukung setoran sebagian dan banyak setoran per anggota | P0 | 2 |
| CON-04 | Verifikasi oleh Owner/Bendahara (setuju/tolak dengan alasan wajib saat menolak) | P0 | 2 |
| CON-05 | Hanya setoran `Paid` yang dihitung sebagai dana terkumpul | P0 | 2 |
| CON-06 | Kelebihan setoran (*overpaid*) ditampilkan terpisah, tidak dibuang atau dibulatkan | P0 | 2 |
| CON-07 | Setoran yang ditolak dapat diajukan ulang sebagai setoran baru; data lama tetap tersimpan | P0 | 2 |
| CON-08 | Setoran yang telah dikonfirmasi tidak dapat diedit atau dihapus; koreksi dilakukan melalui *transaksi pembalik* (reversal) dengan audit trail | P0 | 2 |
| CON-09 | Notifikasi: setoran diajukan, diterima, ditolak | P1 | 3 |
| CON-10 | Ingatkan Owner jika ada setoran *Pending Verification* > 48 jam | P2 | 3 |

**Upload bukti:** format JPG/PNG/PDF, maksimum 5 MB per berkas, dipindai/divalidasi tipe MIME-nya, disimpan di **Supabase Storage bucket privat** dengan policy akses berdasarkan keanggotaan plan, dan diakses lewat *signed URL* berumur pendek (mis. 60 detik). Path berkas memuat `plan_id` agar policy dapat memeriksanya. Metadata EXIF dihapus.

### 6.9 Expense Management

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| EXP-01 | Tambah pengeluaran: nama, deskripsi, nominal (> 0, bulat), tanggal, kategori, plan | P0 | 2 |
| EXP-02 | **Sumber pembayaran:** *Dana Kas* atau *Kantong Pribadi anggota* (pilih anggota pembayar) | P0 | 2 |
| EXP-03 | Pilih anggota penanggung dan metode pembagian: rata, custom nominal, persentase | P0 | 2 |
| EXP-04 | Validasi: Σ tanggungan = nominal pengeluaran (selisih pembulatan dialokasikan sesuai §8.9) | P0 | 2 |
| EXP-05 | Unggah struk/bukti (aturan berkas sama dengan §6.8) | P1 | 2 |
| EXP-06 | Edit/hapus sesuai izin (§4.2). Pengeluaran yang sudah masuk settlement terkonfirmasi **terkunci**; koreksi lewat transaksi pembalik | P0 | 2 |
| EXP-07 | Pengeluaran melebihi sisa Dana Kas: tampilkan peringatan dan jelaskan bahwa selisih menjadi kewajiban (bukan ditolak) | P1 | 2 |
| EXP-08 | Pengeluaran berulang (*recurring*) | P2 | 3 |
| EXP-09 | Soft delete: pengeluaran yang dihapus tetap ada di audit log dan tidak dihitung | P0 | 2 |

### 6.10 Debt & Settlement Management

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| SET-01 | Hitung saldo bersih setiap anggota (§8.4) secara real time dari transaksi terkonfirmasi | P0 | 2 |
| SET-02 | Tampilkan "siapa berutang kepada siapa" | P0 | 2 |
| SET-03 | **Rekomendasi pelunasan** dengan algoritma meminimalkan jumlah transfer (§8.5) | P1 | 2 |
| SET-04 | Catat pembayaran settlement: pembayar, penerima, nominal, tanggal, bukti | P0 | 2 |
| SET-05 | Pelunasan sebagian dan banyak pembayaran | P0 | 2 |
| SET-06 | Penerima mengonfirmasi atau menolak (dengan alasan) | P0 | 2 |
| SET-07 | Riwayat settlement tidak dapat dihapus; koreksi lewat reversal | P0 | 2 |
| SET-08 | Rekomendasi tidak mengubah transaksi asli; settlement adalah transaksi tersendiri | P0 | 2 |
| SET-09 | Rekomendasi dihitung ulang ketika transaksi baru dikonfirmasi, tanpa membatalkan settlement yang sudah dicatat | P0 | 2 |

**Status settlement:** `Unpaid`, `Pending Confirmation`, `Partially Paid`, `Paid`, `Rejected`. `Partially Paid` dan `Unpaid` adalah status *tagihan/rekomendasi*; `Pending Confirmation`, `Paid`, dan `Rejected` adalah status per *pembayaran*.

### 6.11 Reports & Analytics

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| RPT-01 | Ringkasan keuangan plan: estimasi budget, kontribusi terkonfirmasi, pengeluaran aktual, sisa dana, over/under budget | P0 | 2 |
| RPT-02 | Pengeluaran per kategori dan per anggota; grafik (Chart.js) | P1 | 3 |
| RPT-03 | Selisih budget vs realisasi per item | P1 | 3 |
| RPT-04 | Riwayat transaksi dan ringkasan utang-piutang | P0 | 2 |
| RPT-05 | Ekspor CSV | P1 | 3 |
| RPT-06 | Ekspor PDF (laporan akhir, berisi nama plan, periode, anggota, ringkasan, daftar transaksi, saldo akhir, waktu cetak) | P1 | 3 |

Laporan wajib membedakan **dana terkumpul**, **pengeluaran**, dan **kewajiban anggota** agar tidak terjadi penghitungan ganda (§8.10). Setiap angka pada laporan harus dapat ditelusuri ke transaksi sumbernya.

### 6.12 Notifications

Kanal: in-app (P0 dasar) dan email (P1). Jenis: undangan, anggota baru, perubahan budget, kontribusi diajukan/diterima/ditolak, deadline mendekat (H-7, H-3, H-1), pengeluaran baru, permintaan pelunasan, pembayaran menunggu konfirmasi/dikonfirmasi/ditolak, plan selesai atau dibatalkan.

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| NTF-01 | Notifikasi in-app untuk peristiwa inti (undangan, verifikasi kontribusi, konfirmasi settlement) | P0 | 2 |
| NTF-02 | Notifikasi lengkap sesuai daftar di atas | P1 | 3 |
| NTF-03 | Preferensi notifikasi per jenis dan kanal; notifikasi keuangan penting tidak dapat dimatikan sepenuhnya | P1 | 3 |
| NTF-04 | Notifikasi memiliki tautan langsung ke halaman terkait dan status dibaca/belum dibaca | P0 | 2 |
| NTF-05 | Pengingat kontribusi terjadwal | P2 | 4 |

### 6.13 Profile, Settings & Admin

| ID | Requirement | Prioritas | Phase |
|---|---|---|---|
| PRF-01 | Lihat/edit profil, ubah foto, ubah password (memerlukan password lama) | P0 | 1 |
| PRF-02 | Preferensi notifikasi, bahasa, zona waktu | P1 | 3 |
| PRF-03 | Riwayat aktivitas akun dan daftar sesi aktif dengan opsi *logout dari semua perangkat* | P1 | 3 |
| PRF-04 | Ajukan penghapusan akun, dengan aturan di §9.4: akun dengan saldo belum lunas tidak dapat dihapus sebelum diselesaikan atau dianonimkan | P1 | 3 |
| ADM-01 | Admin mengelola kategori dan plan template (CRUD, aktif/nonaktif, versi) | P0 | 1 |
| ADM-02 | Admin mengelola pengguna (nonaktifkan/blokir, reset sesi) dengan audit log | P1 | 2 |
| ADM-03 | Moderasi konten publik (template/plan publik) dan laporan penyalahgunaan | P2 | 4 |
| ADM-04 | Akses Admin ke data keuangan plan privat dilarang kecuali untuk investigasi insiden yang tercatat dan disetujui | P0 | 1 |

---

## 7. Plan, Track, Settle — Alur Pengguna Utama

```text
PLAN                         TRACK                          SETTLE
Pilih template/custom   →    Catat kontribusi           →   Hitung saldo bersih
Susun budget                 Verifikasi (Owner/Bendahara)   Rekomendasi pelunasan
Undang anggota               Catat pengeluaran              Catat & konfirmasi pembayaran
Pilih metode kontribusi      Pantau progress & budget       Tutup plan + laporan akhir
```

---

## 8. Business Logic & Calculation

### 8.1 Prinsip Dasar

1. **Semua nominal disimpan sebagai bilangan bulat Rupiah** (tanpa float/decimal). Tidak ada sen.
2. **Ledger bersifat append-only.** Transaksi terkonfirmasi tidak diubah; koreksi menggunakan transaksi pembalik.
3. **Hanya transaksi terkonfirmasi** yang masuk perhitungan resmi. Transaksi *pending* ditampilkan sebagai informasi terpisah.
4. **Invarian:** Σ saldo bersih seluruh anggota dalam satu plan selalu = 0. Jika tidak, sistem mencatat error kritis dan memblokir pembuatan rekomendasi pelunasan.

### 8.2 Equal Contribution & Progress

```text
Target Kontribusi per Anggota = Target Budget ÷ Jumlah Anggota
Progress (%)  = Kontribusi Terkonfirmasi ÷ Target Budget × 100
```

- Hanya kontribusi berstatus `Paid` yang dihitung.
- Tampilan progress dibatasi 100%, tetapi **kelebihan dana** ditampilkan terpisah.
- Jika target budget = 0, progress ditampilkan "—" (bukan 0% atau error).

### 8.3 Remaining Budget & Dana Kas

```text
Sisa Budget   = Target Budget − Total Pengeluaran Aktual
Sisa Dana Kas = Kontribusi Terkonfirmasi − Pengeluaran yang dibayar dari Dana Kas − Pengembalian Dana
```

- Jika pengeluaran melebihi target, tampilkan **Over Budget** dengan nilai selisih; jangan disembunyikan atau diset 0.
- *Sisa Budget* mengukur perencanaan; *Sisa Dana Kas* mengukur uang tunai yang tersedia. Keduanya ditampilkan dengan label berbeda.

### 8.4 Saldo Bersih Anggota

Definisi per anggota *i*:

```text
Net_i = Kontribusi Terkonfirmasi_i
      + Pengeluaran Pribadi yang Dibayar_i
      − Total Tanggungan_i
      − (Sisa Dana Kas, hanya jika i adalah Pemegang Dana)
      + Settlement Diterima_i − Settlement Dibayar_i   (sebagai penyesuaian setelah pelunasan)
```

Penjelasan:

- **Saldo positif**: anggota berhak menerima pembayaran.
- **Saldo negatif**: anggota masih berkewajiban membayar.
- **Saldo nol**: seimbang.
- Kontribusi dihitung sebagai *kredit di muka* anggota; pengeluaran yang dibayar dari Dana Kas **tidak** dihitung lagi sebagai pembayaran pribadi (mencegah penghitungan ganda).
- Pemegang Dana memegang uang kas fisik, sehingga sisa dana kas dicatat sebagai kewajibannya kepada anggota.
- Jika plan tidak memakai dana kas, suku kontribusi dan sisa dana kas bernilai 0 dan rumus menyusut menjadi `Pengeluaran Pribadi − Tanggungan` (model *split bill* klasik).

**Contoh perhitungan.** Anggota A (Pemegang Dana), B, C, D. Setiap anggota menyetor Rp1.500.000 (total Rp6.000.000). Pengeluaran dari Dana Kas: Rp5.000.000, dibagi rata. B juga menalangi makan siang Rp400.000, dibagi rata.

| | Tanggungan | Kontribusi | Talangan pribadi | Sisa kas dipegang | **Saldo bersih** |
|---|---:|---:|---:|---:|---:|
| A | 1.350.000 | 1.500.000 | 0 | −1.000.000 | **−850.000** |
| B | 1.350.000 | 1.500.000 | 400.000 | 0 | **+550.000** |
| C | 1.350.000 | 1.500.000 | 0 | 0 | **+150.000** |
| D | 1.350.000 | 1.500.000 | 0 | 0 | **+150.000** |
| **Σ** | 5.400.000 | 6.000.000 | 400.000 | −1.000.000 | **0** ✓ |

Rekomendasi pelunasan: A membayar B Rp550.000, C Rp150.000, dan D Rp150.000 (3 transfer, total Rp850.000). Dari Rp1.000.000 sisa kas yang A pegang, Rp150.000 adalah hak A sendiri.

### 8.5 Algoritma Rekomendasi Pelunasan

Tujuan: meminimalkan jumlah transfer, bukan mengubah catatan.

1. Hitung saldo bersih seluruh anggota; abaikan yang bernilai 0.
2. Pisahkan menjadi *kreditor* (positif) dan *debitor* (negatif).
3. Urutkan keduanya menurun berdasarkan nilai absolut (dengan tie-break deterministik berdasarkan ID anggota).
4. Ulangi: pasangkan debitor terbesar dengan kreditor terbesar, transfer `min(|debitor|, kreditor)`, kurangi saldo keduanya.
5. Berhenti ketika semua saldo = 0.

Hasil memerlukan paling banyak *n − 1* transfer. Algoritma greedy ini cukup untuk MVP dan bersifat deterministik. Minimisasi optimal (NP-hard secara umum) tidak diwajibkan. Rekomendasi hanya saran; anggota boleh melunasi dengan cara lain, dan sistem tetap mencatat berdasarkan pembayaran aktual.

### 8.6 Aturan Keuangan

- Kontribusi *pending* tidak dihitung sebagai dana terkumpul.
- Pembagian custom/persentase wajib tervalidasi (Σ = total).
- Pembulatan Rupiah konsisten (§8.9).
- Transaksi terkonfirmasi tidak dapat diubah; koreksi melalui reversal dengan audit trail.
- Perubahan budget tercatat dan dapat dilihat seluruh anggota.
- Pelunasan sebagian mengurangi sisa kewajiban secara akurat.
- Operasi keuangan bersifat **idempoten**: setiap permintaan tulis membawa *idempotency key* agar klik ganda/retry tidak membuat transaksi duplikat.
- Perubahan saldo dilakukan dalam *database transaction* melalui **fungsi Postgres (RPC)** dengan penguncian baris (`SELECT … FOR UPDATE`) atau optimistic locking untuk mencegah *race condition* (mis. dua verifikasi bersamaan). Karena klien Supabase tidak mendukung transaksi lintas-pemanggilan, setiap operasi keuangan **harus** berupa satu panggilan RPC atau satu route server yang memanggil satu fungsi atomik.
- Tidak ada pengguna yang dapat memverifikasi transaksinya sendiri (§4.2).

### 8.7 Anggota Keluar atau Dikeluarkan

| Kondisi | Aturan |
|---|---|
| Saldo bersih = 0, tanpa transaksi pending | Dapat keluar; riwayat tetap tersimpan atas namanya |
| Saldo ≠ 0 atau ada transaksi pending | Tidak dapat keluar sebelum diselesaikan; Owner dapat menandai "keluar dengan kewajiban" sehingga saldo tetap tercatat |
| Dikeluarkan oleh Owner | Tunduk pada aturan yang sama; data keuangannya tidak dihapus |
| Owner ingin keluar | Wajib transfer ownership terlebih dahulu |
| Anggota yang keluar | Tidak lagi dimasukkan dalam pembagian *Equal Split* untuk pengeluaran **baru**, tetapi tetap tercatat pada transaksi lama |

### 8.8 Plan Dibatalkan atau Sisa Dana

- **Dibatalkan:** semua kontribusi terkonfirmasi yang belum terpakai menjadi *kewajiban pengembalian* oleh Pemegang Dana kepada pemberi kontribusi, proporsional. Pengeluaran yang sudah terjadi tetap dibagi sesuai tanggungan.
- **Sisa dana saat selesai:** wajib dipilih salah satu: (a) dikembalikan proporsional terhadap kontribusi, (b) dikembalikan rata, (c) dialihkan ke plan lain, atau (d) disumbangkan/ditandai sebagai dana kelompok. Keputusan dan pelaku dicatat.
- Pengembalian dicatat sebagai settlement bertipe *refund*.

### 8.9 Pembulatan

- Semua pembagian menggunakan bilangan bulat Rupiah.
- Sisa hasil bagi (*remainder*) dialokasikan Rp1 demi Rp1 ke anggota secara **deterministik** (urutan ID anggota, atau dirotasi per transaksi agar adil). Σ hasil harus **persis** sama dengan total.
- Contoh: Rp100.000 ÷ 3 → Rp33.334, Rp33.333, Rp33.333.
- Percentage Split: hitung dengan `floor`, lalu bagikan sisa ke persentase terbesar (*largest remainder method*).
- Tidak ada pembulatan pada tampilan yang membuat Σ baris ≠ total.

### 8.10 Definisi Angka agar Tidak Terjadi Penghitungan Ganda

| Konsep | Sumber | Dipakai di |
|---|---|---|
| Dana terkumpul | Σ kontribusi `Paid` | Progress, Sisa Dana Kas |
| Pengeluaran aktual | Σ nominal pengeluaran tidak terhapus | Sisa Budget, laporan |
| Tanggungan anggota | Σ expense_splits | Saldo bersih |
| Saldo bersih | Rumus §8.4 | Utang-piutang, rekomendasi |
| Settlement | Pembayaran antar anggota | Penyesuaian saldo |

Kontribusi **bukan** pengeluaran dan **bukan** settlement. Ketiganya tidak boleh dijumlahkan menjadi satu angka tanpa label.

### 8.11 Edge Cases yang Wajib Ditangani

| Kasus | Perilaku yang diharapkan |
|---|---|
| Anggota hanya 1 | Equal Split = seluruh budget; rekomendasi pelunasan kosong |
| Budget 0 | Diizinkan; progress "—" |
| Pengeluaran melebihi Dana Kas | Diizinkan dengan peringatan; selisih menjadi kewajiban anggota |
| Setoran melebihi target | Ditandai *overpaid*; menjadi kredit, dapat dikembalikan atau dikompensasi |
| Bukti transfer ditolak lalu diajukan ulang | Dua catatan terpisah, riwayat terjaga |
| Edit pengeluaran setelah ada settlement terkonfirmasi | Diblokir; gunakan reversal |
| Dua pengguna mengonfirmasi transaksi yang sama bersamaan | Hanya satu berhasil; yang lain mendapat pesan "sudah diproses" |
| Undangan kedaluwarsa/dicabut/penuh | Pesan jelas dan opsi meminta undangan baru |
| Plan mencapai batas maksimum anggota | Undangan baru ditolak dengan pesan yang jelas |
| Anggota menghapus akun | Dianonimkan sebagai "Mantan anggota", transaksi tetap ada |
| Zona waktu berbeda | Waktu disimpan UTC; batas hari mengikuti zona waktu plan |

---

## 9. Data Requirements

### 9.1 Tabel Utama

| Tabel | Fungsi | Field kunci (selain `id`, `created_at`, `updated_at`; semua `id` bertipe `uuid`) |
|---|---|---|
| `auth.users` | Akun, dikelola Supabase Auth (email, hash password, status verifikasi). **Tidak** dimodifikasi langsung oleh aplikasi | — |
| `profiles` | Profil pengguna, relasi 1:1 ke `auth.users` | id (= `auth.users.id`, uuid), full_name, avatar_path, system_role (user/admin), status (active/suspended), timezone, deleted_at |
| `categories` | Kategori plan/transaksi | name, type, is_active |
| `plan_templates` | Template sistem | category_id, name, description, cover, est_members, est_budget_min/max, version, is_active |
| `plan_template_items` | Rincian biaya template | template_id, name, est_amount |
| `groups` | Grup | name, description, photo, owner_id, archived_at |
| `group_members` | Relasi user–grup | group_id, user_id, role, joined_at, left_at |
| `plans` | Plan | owner_id, group_id (nullable), template_id (nullable), name, category_id, target_budget, start_date, target_date, status, visibility, split_method, uses_cash_fund, fund_holder_id (nullable), max_members |
| `plan_members` | Keanggotaan plan | plan_id, user_id, role (owner/treasurer/member), status (active/left/removed), joined_at, left_at, target_amount |
| `plan_budgets` | Rincian budget | plan_id, category_id, name, est_amount, sort_order |
| `contributions` | Setoran | plan_id, member_id, amount, paid_at, method, proof_path, status, verified_by, verified_at, reject_reason, reverses_id, idempotency_key |
| `expenses` | Pengeluaran | plan_id, name, amount, spent_at, category_id, budget_item_id (nullable), payer_type (fund/member), payer_member_id (nullable), receipt_path, created_by, deleted_at, reverses_id |
| `expense_splits` | Tanggungan | expense_id, member_id, amount |
| `settlements` | Pelunasan | plan_id, from_member_id, to_member_id, amount, type (settlement/refund), status, paid_at, proof_path, confirmed_by, confirmed_at, reject_reason, reverses_id, idempotency_key |
| `invitations` | Undangan | plan_id/group_id, token_hash, expires_at, max_uses, used_count, revoked_at, created_by |
| `notifications` | Notifikasi | user_id, type, data (JSON), read_at |
| `activity_logs` | Audit trail | plan_id, actor_id, action, entity_type, entity_id, old_values, new_values, ip, user_agent, created_at |
| `plan_status_history` | Riwayat status | plan_id, from_status, to_status, actor_id, reason |

### 9.2 Catatan Desain

- `plan_templates` dipisah dari `plans`. Rincian template **disalin** ke `plan_budgets` saat plan dibuat (snapshot), sehingga perubahan template tidak memengaruhi plan.
- `plans.group_id` opsional (satu grup, banyak plan; plan tanpa grup diizinkan).
- Kolom nominal bertipe `bigint` dengan `CHECK (amount >= 0)` (Rupiah penuh; Postgres tidak punya tipe unsigned). Tanpa `float`/`numeric`.
- `profiles` dibuat otomatis oleh *trigger* pada `auth.users` saat register; kolom `users.*` pada bagian lain PRD merujuk ke `profiles.id`.
- Enum (status, role, metode split) memakai tipe `enum` Postgres atau `CHECK` constraint.
- `contributions`, `expenses`, `settlements` bersifat **append-only** untuk data terkonfirmasi; kolom `reverses_id` merujuk ke transaksi yang dikoreksi.
- `activity_logs` tidak dapat diubah atau dihapus oleh aplikasi (hanya insert).
- Foreign key dengan `ON DELETE RESTRICT` untuk data keuangan; gunakan *soft delete* untuk entitas yang dihapus pengguna.
- Constraint dan index: `UNIQUE(plan_id, user_id)` pada `plan_members`; `UNIQUE(idempotency_key)` pada tabel transaksi; index komposit `(plan_id, status)` dan `(plan_id, member_id)`; `CHECK(amount > 0)`.
- Verifikasi invarian: Σ `expense_splits.amount` = `expenses.amount` divalidasi di aplikasi **dan** diuji otomatis; Σ saldo bersih = 0 per plan.
- Gunakan database transaction untuk semua operasi yang memengaruhi lebih dari satu tabel.

### 9.3 Retensi Data

| Data | Retensi |
|---|---|
| Data keuangan plan | Selama plan ada + 5 tahun setelah *Completed/Cancelled* (dapat disesuaikan kebijakan hukum) |
| Bukti transfer/struk | Selama plan ada; dihapus 12 bulan setelah plan selesai (dapat diunduh sebelumnya) |
| Activity log | Minimal 2 tahun |
| Token reset/undangan | Dihapus setelah kedaluwarsa |
| Akun dihapus | Data pribadi dianonimkan dalam 30 hari; data transaksi dipertahankan tanpa identitas pribadi |

### 9.4 Penghapusan Akun

Akun yang masih memiliki saldo belum lunas, transaksi pending, atau berstatus Owner pada plan aktif tidak dapat dihapus. Pengguna diarahkan menyelesaikan atau mentransfer kepemilikan. Setelah syarat terpenuhi, data pribadi dianonimkan dan transaksi tetap ada sebagai "Mantan anggota".

### 9.5 Supabase: RLS, Fungsi Atomik, dan Storage

**Row Level Security**
- RLS **wajib aktif** pada semua tabel di schema `public`. Tabel tanpa policy = tidak ada akses.
- Pola utama: pengguna hanya boleh membaca baris plan jika ia anggota aktif plan tersebut. Gunakan fungsi bantu `is_plan_member(plan_id)` dan `plan_role(plan_id)` bertipe `SECURITY DEFINER` (dengan `search_path` terkunci) agar policy tidak berulang dan tidak menimbulkan rekursi.
- Tabel `contributions`, `expenses`, `expense_splits`, `settlements`, `activity_logs`: **tidak ada** policy `UPDATE`/`DELETE` untuk peran `authenticated`. Penulisan hanya lewat fungsi RPC yang memeriksa role dan aturan bisnis.
- `profiles`: pengguna dapat membaca profil anggota satu plan/grup dengannya (nama dan foto saja), dan hanya mengubah profilnya sendiri.
- `plan_templates` dan `categories`: baca untuk semua pengguna login (dan Guest untuk template publik); tulis hanya Admin.

**Kunci dan klien**
- `anon key` dan `service_role key` berbeda fungsi: **`service_role` tidak boleh dipakai di kode klien** maupun diberi awalan `NEXT_PUBLIC_`. Simpan hanya sebagai environment variable server di Vercel.
- Operasi yang memerlukan hak tinggi (mis. ekspor laporan, job terjadwal) dijalankan di server, dengan pemeriksaan otorisasi manual sebelum memakai `service_role`.

**Fungsi atomik (RPC)** minimal: `create_plan_from_template`, `submit_contribution`, `verify_contribution`, `reject_contribution`, `add_expense`, `reverse_transaction`, `record_settlement`, `confirm_settlement`, `change_plan_status`, `join_plan_via_invitation`, `compute_balances`, `suggest_settlements`. Setiap fungsi: memeriksa `auth.uid()` dan role, memakai idempotency key, menulis `activity_logs`, dan berjalan dalam satu transaksi.

**Trigger dan constraint pengaman**
- Trigger yang menolak `UPDATE`/`DELETE` pada baris keuangan berstatus terkonfirmasi.
- Trigger/constraint yang memastikan Σ `expense_splits.amount` = `expenses.amount` (deferred constraint trigger pada akhir transaksi).
- Constraint yang melarang verifikasi oleh pengguna yang sama dengan pembuat transaksi (`verified_by <> member user_id`), kecuali mode "dikonfirmasi sendiri" yang tercatat.

**Storage**
- Bucket `proofs` (bukti transfer dan struk) bersifat **privat**; bucket `avatars` dan `covers` boleh publik-baca bila tidak memuat data sensitif.
- Policy storage memeriksa keanggotaan plan berdasarkan segmen path (`plans/{plan_id}/...`), batas ukuran 5 MB, dan tipe MIME yang diizinkan.

**Migrasi dan lingkungan**
- Skema dikelola dengan **Supabase CLI migrations** di repositori Git; tidak ada perubahan skema manual di dashboard produksi.
- Tiga lingkungan: *local* (Supabase lokal via Docker), *staging* (proyek Supabase terpisah + Vercel Preview), dan *production*.
- Region Supabase: **Singapura (`ap-southeast-1`)** dan fungsi Vercel di **`sin1`** agar latensi ke pengguna Indonesia rendah dan kedua layanan berdekatan.

---

## 10. Non-Functional Requirements

| Kategori | Requirement |
|---|---|
| **Security** | Hashing password dikelola Supabase Auth (bcrypt); sesi lewat cookie HttpOnly, Secure, SameSite; HTTPS wajib; rate limiting dan CAPTCHA pada endpoint auth; proteksi XSS (React escaping, CSP) dan CSRF (cookie SameSite + pemeriksaan *origin* pada Server Actions/route handler); header keamanan (CSP, HSTS); validasi input dengan skema (mis. Zod) di server; validasi tipe/ukuran upload; semua secret di environment variable Vercel dan tidak pernah di repositori; `service_role` hanya di server |
| **Authorization** | RBAC dua level (sistem dan plan) ditegakkan di **RLS Postgres** dan fungsi RPC; UI hanya menyembunyikan tombol, bukan sebagai pertahanan. Tes otomatis RLS (mis. pgTAP) untuk setiap tabel: anggota, non-anggota, Owner, Bendahara, Admin. Uji IDOR (mengakses plan/transaksi orang lain via ID) |
| **Privacy** | Plan privat hanya dapat diakses anggota. Mematuhi UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi: persetujuan eksplisit, hak akses/koreksi/hapus data, notifikasi insiden. Bukti transfer dapat memuat nomor rekening, jadi disimpan privat |
| **Performance** | LCP Home ≤ 2,5 detik pada 4G; API p95 ≤ 500 ms untuk operasi baca, ≤ 1 detik untuk operasi tulis keuangan; pagination (default 20/halaman) untuk daftar transaksi; query digabung (join/RPC) untuk mencegah N+1; index pada kolom yang dipakai policy RLS (`plan_id`, `user_id`); cold start fungsi serverless tidak boleh membuat halaman utama melebihi target |
| **Reliability** | Ketersediaan ≥ 99,5%; backup database terjadwal (paket Supabase berbayar menyediakan backup harian; PITR sebagai add-on) ditambah ekspor `pg_dump` berkala ke penyimpanan terpisah; uji restore berkala; proyek produksi tidak boleh berada di paket yang dapat *auto-pause* |
| **Data Integrity** | Transaksi database, idempotency, locking, constraint, pengujian invarian saldo (§8.1) |
| **Auditability** | Semua perubahan finansial dan status tercatat: siapa, kapan, apa, nilai lama/baru |
| **Responsive** | Desktop, tablet, mobile (≥ 360 px); navigasi bawah (*bottom nav*) pada mobile |
| **Accessibility** | Target WCAG 2.1 AA: kontras warna, navigasi keyboard, label form, teks alternatif; status tidak hanya dibedakan lewat warna |
| **Localization** | Bahasa Indonesia; format `Rp1.500.000`, tanggal `27 November 2026`; struktur teks siap untuk i18n |
| **Browser support** | Dua versi terakhir Chrome, Safari, Firefox, Edge; Safari iOS dan Chrome Android |
| **Observability** | Error tracking, structured logging (tanpa data sensitif), alert pada kegagalan job terjadwal, kegagalan pengiriman email OTP, dan pelanggaran invarian |
| **Testability** | Unit test (Vitest) untuk logika perhitungan keuangan (≥ 90%); tes database (pgTAP) untuk RLS, trigger, dan fungsi RPC; tes end-to-end (Playwright) untuk alur register → OTP → buat plan → kontribusi → pengeluaran → pelunasan (email OTP diuji lewat Mailpit/Inbucket di lingkungan lokal) |
| **Scalability** | Logika keuangan terpusat di fungsi database dan modul domain yang terpisah dari UI; tugas latar (email, ekspor, pengingat) lewat Supabase Edge Functions/`pg_cron` atau Vercel Cron; connection pooling (Supavisor) untuk fungsi serverless |

### 10.1 UI/UX Design Direction

**Gaya:** Modern Minimalist Fintech.

Prinsip:

- Dominasi putih dan abu terang; hijau sebagai identitas finansial.
- Tipografi modern dan mudah dibaca; angka Rupiah menggunakan *tabular numbers* agar rapi.
- Card dengan sudut membulat, progress bar untuk target budget, ikon sederhana dan konsisten.
- Dashboard dengan visualisasi data.
- Empty, loading, success, dan error state yang konsisten dan informatif.
- Aksi finansial yang tidak dapat dibatalkan memerlukan konfirmasi yang menampilkan nominal dan pihak terkait.
- Warna status: hijau (Paid/Confirmed), kuning (Pending), merah (Rejected/Over budget) selalu disertai ikon atau label teks.

**Palet warna**

| Elemen | Warna |
|---|---|
| Primary | `#16A34A` |
| Primary Dark | `#15803D` |
| Background | `#F8FAFC` |
| Surface | `#FFFFFF` |
| Text Primary | `#172033` |
| Text Secondary | `#64748B` |
| Warning | `#F59E0B` |
| Danger | `#EF4444` |

Catatan: teks putih pada `#16A34A` memiliki kontras sekitar 3,3:1 (tidak memenuhi AA untuk teks kecil); gunakan `#15803D` untuk tombol dengan teks putih berukuran normal, atau teks gelap pada latar `#16A34A`.

---

## 11. Technology Stack & Hosting

### 11.1 Stack

| Lapisan | Teknologi | Kegunaan |
|---|---|---|
| Framework web | **Next.js (App Router) + TypeScript** | UI, Server Components, Server Actions, route handler |
| Hosting aplikasi | **Vercel** | Deploy, preview per pull request, fungsi serverless (region `sin1`) |
| Database | **Supabase Postgres** | Data relasional, RLS, fungsi/trigger |
| Autentikasi | **Supabase Auth** (email + password, konfirmasi OTP email) | Register, login, verifikasi, reset |
| Penyimpanan file | **Supabase Storage** (bucket privat) | Bukti transfer, struk, foto |
| Realtime | Supabase Realtime | Notifikasi in-app dan pembaruan progress |
| Styling & komponen | Tailwind CSS + shadcn/ui | UI konsisten dan aksesibel |
| Validasi | Zod | Skema validasi bersama klien dan server |
| Grafik | Chart.js atau Recharts | Visualisasi data |
| Ekspor | `@react-pdf/renderer` (PDF), pembuat CSV di server | Laporan |
| Email transaksional | **SMTP kustom** (mis. Resend, Brevo, atau Amazon SES) | OTP dan notifikasi email |
| Tugas terjadwal | `pg_cron` / Supabase Edge Functions / Vercel Cron | Pengingat deadline, pembersihan token |
| Pengujian | Vitest, Playwright, pgTAP | Unit, E2E, database |
| Observability | Sentry (error), log Vercel/Supabase | Pemantauan |
| Migrasi | Supabase CLI | Versi skema di Git |

Catatan pemilihan: Laravel/PHP pada v1.0–1.1 diganti karena Vercel tidak mendukung PHP secara native; menjalankan Laravel di sana memerlukan runtime komunitas yang rapuh untuk aplikasi keuangan.

### 11.2 Arsitektur

```text
Browser ──► Vercel (Next.js: SSR, Server Actions, route handlers)
               │  cookie sesi (@supabase/ssr)
               ▼
           Supabase
             ├─ Auth      (email + password, OTP)
             ├─ Postgres  (RLS, RPC, trigger, pg_cron)
             ├─ Storage   (bucket privat + policy)
             └─ Realtime  (notifikasi)
               ▲
        SMTP kustom (Resend/Brevo/SES) ──► email OTP & notifikasi
```

Prinsip:
- **Aturan keuangan berada di database** (fungsi RPC, trigger, constraint), bukan hanya di UI atau route server, agar konsisten dan sulit dilanggar.
- Klien browser hanya memakai `anon key` dan tunduk pada RLS. Operasi berhak tinggi hanya di server.
- Modul domain TypeScript (mis. `balanceCalculator`, `splitAllocator`, `settlementPlanner`) dipakai untuk tampilan pratinjau, sedangkan hasil resmi dihitung/disimpan oleh fungsi database. Keduanya diuji dengan kasus yang sama (§13.2) agar hasil identik.

### 11.3 Syarat Konfigurasi dan Operasional

| Item | Ketentuan |
|---|---|
| **SMTP kustom (wajib)** | Layanan email bawaan Supabase hanya untuk uji coba: terbatas sangat kecil (sekitar 2 email/jam) dan hanya mengirim ke alamat anggota tim proyek. Template email juga tidak dapat diubah tanpa SMTP kustom. Karena OTP adalah inti login, **SMTP kustom harus dikonfigurasi sebelum uji pengguna pertama.** |
| **Domain pengirim** | Gunakan domain sendiri dengan SPF, DKIM, dan DMARC agar OTP tidak masuk spam |
| **Batas kirim email** | Setelah SMTP kustom aktif, atur batas email per jam di *Authentication → Rate Limits* sesuai volume pendaftaran dan batas penyedia SMTP; default awal biasanya rendah (puluhan per jam) dan akan menghambat lonjakan pendaftaran |
| **Template OTP** | Sunting template *Confirm signup* dan *Reset password* agar menampilkan `{{ .Token }}` dalam Bahasa Indonesia |
| **Panjang & masa berlaku OTP** | Atur *Email OTP expiration* ≤ 600 detik dan panjang kode; sinkronkan dengan UI (§6.1, AUTH-04) |
| **Redirect URL** | Daftarkan URL produksi, staging, dan preview Vercel di *Authentication → URL Configuration* |
| **Environment variable di Vercel** | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publik); `SUPABASE_SERVICE_ROLE_KEY` (rahasia, server saja); kunci SMTP/CAPTCHA |
| **Paket layanan** | Vercel *Hobby* dibatasi untuk penggunaan **non-komersial/personal**; jika Barengan dipakai komersial (termasuk berbayar atau bermonetisasi), perlu paket Pro. Supabase *Free* mem-**pause** proyek setelah sekitar 1 minggu tanpa aktivitas dan tidak menyertakan backup harian maupun PITR, sehingga **tidak layak untuk produksi** yang menyimpan data keuangan. Paket gratis boleh dipakai untuk pengembangan dan beta tertutup. Periksa syarat dan harga terbaru sebelum rilis, karena dapat berubah |
| **Pemantauan kuota** | Dashboard biaya dan peringatan penggunaan (email terkirim, database, storage, bandwidth, fungsi serverless) |

---

## 12. Development Roadmap

Roadmap disejajarkan dengan prioritas pada §6 dan acceptance criteria pada §13.

### Phase 1 — MVP: Plan & Budget (fondasi)

Tujuan: pengguna dapat membuat plan, menyusun budget, mengundang anggota, dan melihat target kontribusi.

- **Infrastruktur:** proyek Next.js di Vercel, proyek Supabase (staging dan produksi), migrasi di Git, SMTP kustom dan domain pengirim, pipeline CI.
- **Autentikasi:** register dengan OTP email, login email + password, logout, lupa password dengan OTP, rate limiting, CAPTCHA.
- Skema database inti dengan RLS dan tes RLS.
- Home dashboard dasar, katalog template, Use Template, Custom Plan.
- Plan management, status plan, privasi plan (RBAC).
- Group dan member management, undangan.
- Budget breakdown.
- Equal Split dan Custom Split; contribution schedule dasar.
- Admin: kelola kategori dan template.
- Audit log dasar.

### Phase 2 — Financial Core

Tujuan: siklus keuangan lengkap *plan → track → settle*.

- Pencatatan kontribusi dan verifikasi manual.
- Pengeluaran dan pembagian tanggungan (Dana Kas dan talangan pribadi).
- Perhitungan saldo bersih, utang-piutang, rekomendasi pelunasan.
- Pencatatan dan konfirmasi settlement.
- Notifikasi in-app inti.
- Ringkasan keuangan plan, Recent Activities, Activity History.

> **MVP rilis publik = Phase 1 + Phase 2.** Phase 1 saja belum memberi nilai inti produk (yang dijanjikan di §15).

### Phase 3 — Advanced

- Percentage Split dan Flexible Contribution.
- Budget vs actual, analytics dan grafik.
- Ekspor PDF dan CSV.
- Notifikasi lengkap (email, preferensi, pengingat deadline).
- Recurring expenses.
- Transfer ownership, arsip, duplikasi plan, penghapusan akun, ubah email dengan OTP, step-up OTP untuk tindakan sensitif.

### Phase 4 — Future Integration

- Pembayaran QRIS dan payment gateway.
- Verifikasi pembayaran otomatis.
- Pengingat kontribusi terjadwal.
- Aplikasi mobile.
- Rekomendasi budget berbasis AI.
- Plan publik dan Public Plan Discovery.

---

## 13. Acceptance Criteria

### 13.1 Kriteria Rilis MVP (Phase 1 + 2)

Seluruh item harus lulus pengujian sebelum rilis.

**Akun & akses**
- [ ] Pengguna dapat register dengan email dan password sendiri, memverifikasi akun dengan OTP email, login, logout, dan reset password dengan OTP.
- [ ] OTP kedaluwarsa, salah, atau sudah dipakai ditolak dengan pesan yang jelas; pengguna dapat meminta kode baru.
- [ ] Akun yang belum terverifikasi tidak dapat mengakses data plan.
- [ ] Email OTP terkirim dari domain pengirim kustom (bukan SMTP bawaan Supabase) dan tidak masuk spam pada uji Gmail, Outlook, dan Yahoo.
- [ ] RLS aktif pada seluruh tabel `public` dan lulus tes otomatis.
- [ ] Pengguna non-anggota tidak dapat mengakses data plan privat (UI, URL langsung, maupun API), diuji untuk semua modul.
- [ ] Anggota biasa tidak dapat melakukan aksi khusus Owner/Bendahara.

**Plan & budget**
- [ ] Home menampilkan Quick Summary, plan aktif, dan katalog template.
- [ ] Pengguna dapat membuat plan dari template maupun custom; template asli tidak berubah.
- [ ] Pengguna dapat mengundang anggota via tautan/kode dan anggota dapat bergabung.
- [ ] Budget breakdown dapat dibuat dan total dihitung otomatis.
- [ ] Sistem menghitung target kontribusi per anggota (Equal dan Custom) dengan Σ target tervalidasi.
- [ ] Perubahan budget/jumlah anggota menampilkan dampak dan tercatat di Activity History.

**Kontribusi & pengeluaran**
- [ ] Anggota dapat mencatat setoran (termasuk sebagian) dan mengunggah bukti.
- [ ] Owner/Bendahara dapat memverifikasi atau menolak; pengguna tidak dapat memverifikasi setorannya sendiri.
- [ ] Progress hanya menghitung kontribusi terkonfirmasi.
- [ ] Pengguna dapat mencatat pengeluaran dengan pembayar dan pembagian tanggungan; Σ tanggungan = nominal.

**Utang-piutang**
- [ ] Sistem menghitung saldo bersih; Σ saldo seluruh anggota = 0.
- [ ] Sistem menampilkan rekomendasi pelunasan.
- [ ] Pengguna dapat mencatat pelunasan (sebagian/penuh) dan penerima dapat mengonfirmasi atau menolak.
- [ ] Pengguna dapat melihat ringkasan keuangan plan (estimasi, terkumpul, terpakai, sisa, over budget).

**Integritas & audit**
- [ ] Transaksi terkonfirmasi tidak dapat diubah/dihapus; koreksi melalui reversal.
- [ ] Setiap perubahan transaksi penting dan status tercatat (siapa, kapan, nilai lama/baru).
- [ ] Permintaan ganda (double submit) tidak menghasilkan transaksi ganda.

### 13.2 Contoh Skenario Given/When/Then

**AC-00 Register dengan OTP**
- *Given* pengguna baru mengisi nama, email valid, dan password yang memenuhi aturan,
- *When* ia mengirim formulir pendaftaran,
- *Then* akun dibuat berstatus belum terverifikasi, OTP dikirim ke email, dan pengguna diarahkan ke halaman input kode; setelah kode benar dimasukkan sebelum kedaluwarsa, pengguna masuk ke Home dan dapat membuat plan.

**AC-00b OTP tidak valid**
- *Given* pengguna memasukkan kode yang salah atau sudah kedaluwarsa,
- *When* ia mengirim kode,
- *Then* akun tetap belum terverifikasi, muncul pesan jelas, dan tombol "Kirim ulang" tersedia setelah jeda 60 detik.

**AC-00c Enumerasi email**
- *Given* email belum terdaftar,
- *When* pengguna mengajukan lupa password,
- *Then* pesan yang tampil identik dengan untuk email yang terdaftar.

**AC-01 Equal Split**
- *Given* plan target Rp6.000.000 dengan 4 anggota dan metode Equal Split,
- *When* Owner membuka tab Contributions,
- *Then* target setiap anggota adalah Rp1.500.000 dan total target Rp6.000.000.

**AC-02 Pembulatan**
- *Given* pengeluaran Rp100.000 ditanggung 3 anggota secara rata,
- *When* pengeluaran disimpan,
- *Then* tanggungan adalah Rp33.334, Rp33.333, Rp33.333 dan Σ = Rp100.000.

**AC-03 Kontribusi pending**
- *Given* anggota mengunggah bukti setoran Rp500.000,
- *When* belum diverifikasi,
- *Then* status *Pending Verification* dan progress plan tidak bertambah.

**AC-04 Separation of duties**
- *Given* Owner mencatat setorannya sendiri,
- *When* Owner mencoba memverifikasinya,
- *Then* aksi ditolak dan setoran menunggu verifikasi Bendahara atau diberi label "dikonfirmasi sendiri" sesuai pengaturan.

**AC-05 Idempotensi**
- *Given* pengguna menekan tombol "Simpan Pengeluaran" dua kali dengan cepat,
- *When* kedua permintaan sampai ke server,
- *Then* hanya satu pengeluaran tercatat.

**AC-06 Rekomendasi pelunasan**
- *Given* saldo A −850.000, B +550.000, C +150.000, D +150.000,
- *When* rekomendasi dibuat,
- *Then* A→B 550.000, A→C 150.000, A→D 150.000, dan transaksi asli tidak berubah.

**AC-07 Over budget**
- *Given* target budget Rp6.000.000 dan pengeluaran aktual Rp6.500.000,
- *When* ringkasan dibuka,
- *Then* tampil "Over budget Rp500.000" dan Sisa Budget tidak ditampilkan sebagai nilai positif.

**AC-08 Akses tidak sah**
- *Given* pengguna X bukan anggota plan privat P,
- *When* X membuka URL detail plan P,
- *Then* respons 403/404 tanpa membocorkan nama atau data plan.

**AC-09 Koreksi transaksi terkonfirmasi**
- *Given* setoran berstatus Paid,
- *When* Owner memilih koreksi,
- *Then* sistem membuat transaksi pembalik dengan alasan dan setoran asli tetap terlihat di riwayat.

**AC-10 Anggota keluar dengan saldo**
- *Given* anggota memiliki saldo bersih ≠ 0,
- *When* ia memilih keluar dari plan,
- *Then* sistem menolak dan menjelaskan kewajiban yang harus diselesaikan.

---

## 14. Analytics & Instrumentasi

Event minimum yang dicatat (tanpa data sensitif seperti nominal per pengguna di tool analitik pihak ketiga):

`user_registered`, `email_verified`, `plan_created` (source: template/custom), `template_viewed`, `member_invited`, `member_joined`, `budget_updated`, `contribution_submitted`, `contribution_verified`, `expense_added`, `settlement_recorded`, `settlement_confirmed`, `plan_completed`, `report_exported`.

Dasbor internal: funnel register → plan pertama → undangan → kontribusi pertama → pengeluaran pertama → pelunasan; waktu verifikasi; tingkat penolakan kontribusi; plan terbengkalai (tanpa aktivitas > 30 hari).

---

## 15. Risks, Dependencies & Open Questions

### 15.1 Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Salah hitung saldo | Kehilangan kepercayaan | Unit test ekstensif, invarian Σ = 0, ledger append-only, audit log |
| Pemegang dana tidak jujur / sengketa | Konflik antar pengguna | Transparansi penuh, audit trail, bukti transfer, disclaimer bahwa Barengan bukan penyedia dana |
| Kebocoran bukti transfer (data pribadi) | Pelanggaran privasi/hukum | Storage privat, signed URL, retensi terbatas, hapus EXIF |
| Anggota enggan memakai (friksi onboarding) | Aktivasi rendah | Undangan via tautan, login minimal, template siap pakai |
| Beban verifikasi manual di Owner | Verifikasi lambat | Notifikasi, pengingat, delegasi ke Bendahara |
| OTP tidak sampai (SMTP bawaan terbatas, spam, kuota habis) | Pengguna tidak bisa daftar atau reset password; aktivasi runtuh | SMTP kustom + domain terautentikasi, pantau *delivery rate*, tombol kirim ulang, batas kirim disesuaikan, alert gagal kirim |
| Penyalahgunaan endpoint OTP (spam ke email orang lain, menguras kuota) | Biaya dan reputasi domain pengirim rusak | CAPTCHA, rate limit per IP/email, jeda kirim ulang |
| Kebocoran data akibat RLS salah atau `service_role` bocor | Data keuangan pengguna terekspos | RLS wajib + tes pgTAP, review kebijakan, `service_role` hanya server, rotasi kunci, secret scanning di CI |
| Paket gratis dipakai untuk produksi (Supabase pause, tanpa backup; batasan Hobby Vercel) | Downtime atau kehilangan data; pelanggaran ketentuan layanan | Naik ke paket berbayar sebelum rilis publik; backup `pg_dump` mandiri |
| Ketergantungan pada vendor (Vercel/Supabase) | Sulit pindah | Skema dan fungsi disimpan sebagai migrasi SQL standar Postgres; logika domain terpisah dari SDK |
| Logika keuangan terpecah antara TypeScript dan SQL | Hasil tampilan berbeda dengan data resmi | Satu sumber kebenaran di database; tes kasus identik untuk kedua sisi |
| Persepsi sebagai layanan keuangan teregulasi | Risiko regulasi | Tegaskan di Terms: hanya pencatatan; tidak memegang dana; tinjau dengan konsultan hukum sebelum fitur pembayaran |

### 15.2 Dependensi

- Layanan email transaksional (verifikasi, reset, notifikasi).
- Storage file privat.
- Kebijakan Privasi dan Terms & Conditions (legal review).
- Konten template (riset estimasi biaya yang realistis dan diperbarui berkala).

### 15.3 Open Questions

| # | Pertanyaan | Dampak keputusan |
|---|---|---|
| 1 | ~~Anggota tanpa akun~~ **Diputuskan:** tidak didukung; setiap anggota wajib register dan verifikasi OTP. Risiko: friksi onboarding bagi anggota yang enggan mendaftar, ditekan lewat alur undangan yang singkat | Selesai (v1.2) |
| 1a | Apakah OTP juga diminta pada **setiap login** (sebagai langkah kedua setelah password), atau hanya pada register dan reset password? PRD ini mengasumsikan **tidak** pada setiap login agar tidak menambah friksi | Menentukan alur login, biaya email, dan beban kuota SMTP |
| 1b | Penyedia email SMTP yang dipakai (Resend, Brevo, SES, lainnya) dan domain pengirim | Biaya, batas kirim, deliverability |
| 1c | Apakah Barengan akan bermonetisasi/komersial sejak awal? | Menentukan paket Vercel yang diperbolehkan (Hobby vs Pro) dan paket Supabase |
| 2 | Apakah dana kas wajib ada, atau plan boleh murni *split bill* tanpa kontribusi? (PRD ini mengasumsikan opsional) | Menentukan kompleksitas UI dan rumus |
| 3 | Siapa yang menjadi Pemegang Dana: harus satu orang atau boleh beberapa? | Model saldo dan pengembalian |
| 4 | Apakah anggota yang baru bergabung ikut menanggung pengeluaran sebelumnya? (default: tidak) | INV-05, perhitungan ulang |
| 5 | Apakah pengeluaran boleh ditambahkan oleh semua anggota, atau perlu persetujuan? | Beban verifikasi vs kecepatan |
| 6 | Perlukah kompensasi saldo lintas plan dalam satu grup? (default: tidak) | Kompleksitas saldo dan UI |
| 7 | Berapa lama batas waktu verifikasi sebelum otomatis diteruskan/diingatkan? | SLA dan notifikasi |
| 8 | Apakah dibutuhkan mode offline atau PWA untuk pencatatan saat bepergian? | Arsitektur frontend |
| 9 | Model bisnis (gratis, freemium, batas jumlah plan/anggota)? | Batas fitur dan Admin |

---

## 16. Future Development Considerations

1. **Shared Wallet** — saldo bersama yang dapat dipantau anggota (memerlukan kajian regulasi).
2. **QRIS Integration** — pembayaran kontribusi melalui QRIS dengan rekonsiliasi otomatis.
3. **AI Budget Recommendation** — rekomendasi anggaran berdasarkan jenis kegiatan dan riwayat.
4. **Recurring Goals** — target tabungan rutin bersama.
5. **Optimal Smart Settlement** — algoritma yang lebih optimal untuk meminimalkan jumlah transfer (baseline greedy sudah ada di §8.5).
6. **Public Plan Discovery** — menemukan plan publik yang dapat diikuti.
7. **Calendar Integration** — deadline kontribusi dan tanggal kegiatan di kalender.
8. **Advanced Notifications** — pengingat otomatis (WhatsApp/email/push).
9. **OCR Struk** — membaca nominal dan item dari foto struk, termasuk pembagian per item.
10. **Multi-currency** — untuk perjalanan luar negeri.

---

## 17. Product Definition

Barengan menggabungkan tiga aktivitas utama dalam pengelolaan keuangan bersama:

1. **Plan** — rencanakan kegiatan dan anggaran bersama.
2. **Track** — catat kontribusi dan pengeluaran.
3. **Settle** — selesaikan tagihan dan utang-piutang.

**Core Value Proposition:** Setiap anggota tahu kegiatan apa yang direncanakan, berapa budget yang dibutuhkan, berapa kontribusi yang harus disiapkan, bagaimana uang digunakan, dan apakah masih ada kewajiban pembayaran.

### Core Domain Distinction

- **Plan Template** — template bawaan sistem, misalnya Liburan ke Bali atau Camping. Dikelola Admin dan disalin (snapshot) saat dipakai.
- **Plan** — kegiatan nyata yang dibuat pengguna berdasarkan template atau dari nol. Satu-satunya wadah transaksi keuangan.
- **Group** — kumpulan orang yang dapat mengelola satu atau beberapa plan bersama.

Satu grup dapat memiliki banyak plan. Pengguna juga dapat membuat plan tanpa harus membuat grup baru untuk setiap kegiatan.
