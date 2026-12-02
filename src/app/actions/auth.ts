"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/utils";

export interface AuthState {
  error: string | null;
  ok?: boolean;
}

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}

/** Daftar: email + password + nama. Supabase mengirim OTP konfirmasi email. */
export async function registerAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const fullName = str(fd, "full_name");
  const next = safeRedirectPath(str(fd, "next"));
  if (!email || !password || !fullName) return { error: "Semua kolom wajib diisi." };
  if (password.length < 8) return { error: "Kata sandi minimal 8 karakter." };

  const supabase = createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (error) return { error: mapAuthError(error.message) };
  redirect(`/verify?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`);
}

/** Verifikasi OTP email (tipe signup). */
export async function verifyAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const email = str(fd, "email").toLowerCase();
  const token = str(fd, "token");
  const next = safeRedirectPath(str(fd, "next"));
  if (!email || !token) return { error: "Email dan kode OTP wajib diisi." };
  const supabase = createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "signup" });
  if (error) return { error: mapAuthError(error.message) };
  redirect(next);
}

/** Masuk: email + password. */
export async function loginAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const next = safeRedirectPath(str(fd, "next"));
  if (!email || !password) return { error: "Email dan kata sandi wajib diisi." };
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: mapAuthError(error.message) };
  redirect(next);
}

/** Kirim OTP reset kata sandi. */
export async function requestResetAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const email = str(fd, "email").toLowerCase();
  if (!email) return { error: "Email wajib diisi." };
  const supabase = createClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${appUrl}/reset/confirm`,
  });
  if (error) return { error: mapAuthError(error.message) };
  return { ok: true, error: null };
}

/** Konfirmasi reset: verifikasi OTP recovery lalu set kata sandi baru. */
export async function confirmResetAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const email = str(fd, "email").toLowerCase();
  const token = str(fd, "token");
  const password = String(fd.get("password") ?? "");
  if (!email || !token || !password) return { error: "Semua kolom wajib diisi." };
  if (password.length < 8) return { error: "Kata sandi minimal 8 karakter." };
  const supabase = createClient();
  const { error: otpError } = await supabase.auth.verifyOtp({ email, token, type: "recovery" });
  if (otpError) return { error: mapAuthError(otpError.message) };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: mapAuthError(error.message) };
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  const supabase = createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

function mapAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Email atau kata sandi salah.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Email sudah terdaftar. Silakan masuk.";
  if (m.includes("token") || m.includes("otp") || m.includes("expired"))
    return "Kode OTP salah atau kedaluwarsa. Minta kode baru.";
  if (m.includes("rate") || m.includes("seconds")) return "Terlalu banyak percobaan. Tunggu sebentar.";
  if (m.includes("password")) return "Kata sandi tidak memenuhi syarat (minimal 8 karakter).";
  return "Terjadi kesalahan. Coba lagi.";
}