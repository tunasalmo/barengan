import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VerifyForm } from "@/components/auth/verify-form";

export default function VerifyPage({ searchParams }: { searchParams: { email?: string; next?: string } }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Verifikasi email</CardTitle>
        <CardDescription>
          Masukkan kode OTP yang kami kirim ke {searchParams.email ?? "email kamu"}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <VerifyForm email={searchParams.email ?? ""} next={searchParams.next ?? "/dashboard"} />
      </CardContent>
    </Card>
  );
}