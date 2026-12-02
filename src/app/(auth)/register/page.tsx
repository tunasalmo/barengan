import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RegisterForm } from "@/components/auth/register-form";

export default function RegisterPage({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Buat akun</CardTitle>
        <CardDescription>Mulai rencanakan kegiatan bersama dalam satu menit.</CardDescription>
      </CardHeader>
      <CardContent>
        <RegisterForm next={searchParams.next ?? "/dashboard"} />
      </CardContent>
    </Card>
  );
}