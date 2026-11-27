import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";

const STEPS = [
  { n: "01", title: "Rencanakan", body: "Tentukan kegiatan, rincian budget, dan tanggal. Undang anggota lewat tautan." },
  { n: "02", title: "Kumpulkan dana", body: "Catat setoran tiap anggota. Verifikasi silang agar tidak ada yang memverifikasi dirinya sendiri." },
  { n: "03", title: "Catat pengeluaran", body: "Setiap pengeluaran dibagi menjadi tanggungan per anggota. Bukti tersimpan privat." },
  { n: "04", title: "Selesaikan", body: "Lihat saldo bersih dan rekomendasi transfer minimum sampai semua lunas." },
];

const PRINCIPLES = [
  "Bukan dompet digital — uang bergerak di luar aplikasi, di sini hanya tercatat.",
  "Ledger append-only: koreksi lewat reversal, bukan menghapus riwayat.",
  "Hanya transaksi terkonfirmasi yang dihitung ke saldo.",
  "Akses dikunci di database (RLS), bukan sekadar disembunyikan di tampilan.",
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-app items-center justify-between px-4">
          <Logo />
          <nav className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link href="/login">Masuk</Link></Button>
            <Button asChild size="sm"><Link href="/register">Daftar</Link></Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-app px-4 py-16 sm:py-24">
          <div className="max-w-2xl">
            <h1 className="text-balance text-4xl font-bold tracking-tight text-ink sm:text-5xl">
              Keuangan bersama, transparan sampai rupiah terakhir.
            </h1>
            <p className="mt-4 text-lg text-ink-soft">
              Barengan membantu kelompok merencanakan kegiatan, mengumpulkan dana, mencatat
              pengeluaran, dan menyelesaikan patungan — dengan saldo yang selalu bisa dipertanggungjawabkan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href="/register">Mulai gratis <ArrowRight /></Link></Button>
              <Button asChild variant="secondary" size="lg"><Link href="/login">Masuk</Link></Button>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto max-w-app px-4 py-14">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-soft">Cara kerja</h2>
            <div className="mt-6 grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s) => (
                <div key={s.n} className="bg-surface p-5">
                  <span className="text-xs font-semibold tabular-nums text-primary-dark">{s.n}</span>
                  <h3 className="mt-2 text-base font-semibold text-ink">{s.title}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-app px-4 py-14">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-soft">Prinsip yang kami pegang</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {PRINCIPLES.map((p) => (
              <li key={p} className="flex items-start gap-3 rounded-card border border-line bg-surface p-4">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary-dark" />
                <span className="text-sm text-ink">{p}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-app flex-col gap-2 px-4 py-6 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <Logo />
          <p>Setiap rupiah tercatat. Setiap saldo bisa diaudit.</p>
        </div>
      </footer>
    </div>
  );
}