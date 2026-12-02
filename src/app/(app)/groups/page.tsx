import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { CreateGroupForm } from "@/components/groups/create-group-form";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { listMyGroups } from "@/lib/data";
import { coverPublicUrl } from "@/lib/avatar";
import { initials } from "@/lib/utils";

export const metadata = { title: "Grup" };

export default async function GroupsPage() {
  const rows = await listMyGroups();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Grup</h1>
          <p className="text-sm text-ink-soft">Kelola orang-orang yang sering merencanakan kegiatan bersama.</p>
        </div>
        <CreateGroupForm />
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-soft">Grup kamu</h2>
        {rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Belum ada grup"
            description="Buat grup untuk mengundang orang yang sering berkegiatan bersama."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map(({ group, role }) => {
              const photoUrl = coverPublicUrl(group.photo);
              return (
                <Card key={group.id}>
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar>
                          {photoUrl ? <AvatarImage src={photoUrl} alt="" /> : null}
                          <AvatarFallback>{initials(group.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <h3 className="break-words font-semibold text-ink">{group.name}</h3>
                          <p className="mt-1 text-xs text-ink-soft">{role === "admin" ? "Admin" : "Anggota"}</p>
                        </div>
                      </div>
                      {group.archived_at ? (
                        <span className="rounded-full bg-background px-2 py-1 text-xs text-ink-soft">Diarsipkan</span>
                      ) : null}
                    </div>
                    {group.description ? <p className="line-clamp-3 text-sm text-ink-soft">{group.description}</p> : null}
                    <div className="mt-auto pt-2">
                      <Button asChild size="sm" variant="secondary">
                        <Link href={`/groups/${group.id}`}>Buka grup <ArrowRight /></Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
