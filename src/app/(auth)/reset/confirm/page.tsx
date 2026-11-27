import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmResetForm } from "@/components/auth/confirm-reset-form";

export default function ResetConfirmPage({ searchParams }: { searchParams: { email?: string } }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Atur ulang kata sandi</CardTitle>
        <CardDescription>Masukkan kode OTP dan kata sandi baru.</CardDescription>
      </CardHeader>
      <CardContent>
        <ConfirmResetForm email={searchParams.email ?? ""} />
      </CardContent>
    </Card>
  );
}