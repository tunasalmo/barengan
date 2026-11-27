import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Masuk</CardTitle>
        <CardDescription>Lanjutkan mengelola keuangan bersama.</CardDescription>
      </CardHeader>
      <CardContent>
        <LoginForm next={searchParams.next ?? "/dashboard"} />
      </CardContent>
    </Card>
  );
}