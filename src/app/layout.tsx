import type { Metadata } from "next";
import localFont from "next/font/local";
import { RefreshFeedbackProvider } from "@/components/refresh-feedback";
import "./globals.css";

const jakarta = localFont({
  src: "../../public/fonts/plus-jakarta-sans-latin.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Barengan — Keuangan Bersama, Transparan",
    template: "%s · Barengan",
  },
  description:
    "Rencanakan kegiatan bersama, kumpulkan dana, catat pengeluaran, dan selesaikan patungan secara transparan. Bukan dompet digital — setiap rupiah tercatat dan dapat diaudit.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="min-h-screen">
        <RefreshFeedbackProvider>{children}</RefreshFeedbackProvider>
      </body>
    </html>
  );
}