import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage({ searchParams }: { searchParams: { next?: string; error?: string } }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Masuk</CardTitle>
        <CardDescription>Lanjutkan mengelola keuangan bersama.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {searchParams.error === "profile" ? (
          <p className="rounded-md border border-line bg-danger-soft px-3 py-2 text-sm text-danger">
            Sesi berakhir karena profil akun tidak dapat dimuat. Silakan masuk kembali.
          </p>
        ) : null}
        <LoginForm next={searchParams.next ?? "/dashboard"} />
      </CardContent>
    </Card>
  );
}