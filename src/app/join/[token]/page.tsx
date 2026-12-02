import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function JoinPage({ params }: { params: { token: string } }) {
  const supabase = createClient();
  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <Card className="w-full max-w-sm">
          <CardContent className="flex flex-col items-center gap-4 pt-6 text-center">
            <Logo />
            <h1 className="text-lg font-semibold text-ink">Bergabung ke plan</h1>
            <p className="text-sm text-ink-soft">Masuk atau daftar dulu untuk menerima undangan ini.</p>
            <div className="flex w-full gap-2">
              <Button asChild className="flex-1"><Link href={`/login?next=/join/${params.token}`}>Masuk</Link></Button>
              <Button asChild variant="secondary" className="flex-1">
                <Link href={`/register?next=${encodeURIComponent(`/join/${params.token}`)}`}>Daftar</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { data: result, error } = await supabase.rpc("join_via_invitation", { p_token: params.token });
  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <Card className="w-full max-w-sm">
          <CardContent className="flex flex-col items-center gap-4 pt-6 text-center">
            <Logo />
            <h1 className="text-lg font-semibold text-ink">Undangan tidak berlaku</h1>
            <p className="text-sm text-danger">Tautan kedaluwarsa, dicabut, atau sudah mencapai batas pemakaian.</p>
            <Button asChild variant="secondary"><Link href="/dashboard">Ke dashboard</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const r = result as { kind?: string; id?: string } | null;
  if (r?.kind === "plan" && r.id) redirect(`/plans/${r.id}`);
  if (r?.kind === "group" && r.id) redirect(`/groups/${r.id}`);
  redirect("/dashboard");
}