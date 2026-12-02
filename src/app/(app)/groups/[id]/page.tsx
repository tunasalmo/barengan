import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus, Users } from "lucide-react";
import { InviteButton } from "@/components/plans/invite-button";
import { GroupManagement } from "@/components/groups/group-management";
import { GroupSettingsSidebar } from "@/components/groups/group-settings-sidebar";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GroupPlans } from "@/components/groups/group-plans";
import { GroupActivity } from "@/components/groups/group-activity";
import { Amount } from "@/components/money";
import { PlanStatusBadge } from "@/components/status-badge";
import { getCurrentProfile, getGroupActivity, getGroupDetails, getGroupPlans } from "@/lib/data";
import { coverPublicUrl } from "@/lib/avatar";
import { initials } from "@/lib/utils";

export default async function GroupDetailPage({ params }: { params: { id: string } }) {
  const [details, profile] = await Promise.all([getGroupDetails(params.id), getCurrentProfile()]);
  if (!details || !profile) notFound();

  const currentMember = details.members.find((member) => member.user_id === profile.id && member.left_at === null);
  if (!currentMember) notFound();
  const [plans, activity] = await Promise.all([
    getGroupPlans(params.id),
    getGroupActivity(params.id),
  ]);
  const isOwner = details.group.owner_id === profile.id;
  const isAdmin = isOwner || currentMember.role === "admin";
  const isArchived = details.group.archived_at !== null;
  const photoUrl = coverPublicUrl(details.group.photo);
  const activeMembers = details.members.filter((member) => member.left_at === null);
  const activePlans = plans.filter((plan) =>
    !plan.archived_at && ["collecting", "in_progress"].includes(plan.status),
  );
  const draftPlans = plans.filter((plan) => !plan.archived_at && plan.status === "planning");
  const completedPlans = plans.filter((plan) => !plan.archived_at && plan.status === "completed");
  const latestPlans = plans.slice(0, 3);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Button asChild size="sm" variant="ghost" className="-ml-2 mb-2">
            <Link href="/groups"><ArrowLeft /> Semua grup</Link>
          </Button>
          <div className="flex items-center gap-3">
            <Avatar className="size-12">
              {photoUrl ? <AvatarImage src={photoUrl} alt={`Foto ${details.group.name}`} /> : null}
              <AvatarFallback>{initials(details.group.name)}</AvatarFallback>
            </Avatar>
            <h1 className="break-words text-2xl font-bold tracking-tight text-ink">{details.group.name}</h1>
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            <Users className="mr-1 inline size-4" />
            {activeMembers.length} anggota aktif · {activeMembers.filter((member) => member.role === "admin").length} admin
            {isArchived ? " · Diarsipkan" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isArchived ? (
            <Button asChild size="sm">
              <Link href={`/plans/new?group=${details.group.id}`}><Plus /> Buat plan</Link>
            </Button>
          ) : null}
          {isAdmin && !isArchived ? <InviteButton groupId={details.group.id} /> : null}
          {isAdmin && !isArchived ? (
            <GroupSettingsSidebar
              groupId={details.group.id}
              name={details.group.name}
              description={details.group.description}
              photoUrl={photoUrl}
            />
          ) : null}
        </div>
      </div>

      {details.group.description ? (
        <p className="max-w-3xl whitespace-pre-wrap text-sm text-ink-soft">{details.group.description}</p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">Ringkasan grup</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Anggota aktif" value={String(activeMembers.length)} detail={`${activeMembers.filter((member) => member.role === "admin").length} admin`} />
          <SummaryCard label="Plan aktif" value={String(activePlans.length)} detail={`${draftPlans.length} draft`} />
          <SummaryCard label="Plan selesai" value={String(completedPlans.length)} detail="Tidak termasuk plan diarsipkan" />
          <div className="rounded-card border border-line bg-surface p-4 shadow-card">
            <p className="text-xs text-ink-soft">Total target dana</p>
            <Amount value={plans.reduce((sum, plan) => sum + plan.target_budget, 0)} className="mt-1 block text-xl font-bold text-ink" />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Plan terbaru</CardTitle></CardHeader>
            <CardContent>
              {latestPlans.length === 0 ? (
                <p className="text-sm text-ink-soft">Belum ada plan dalam grup ini.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {latestPlans.map((plan) => (
                    <li key={plan.plan_id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-ink">{plan.name}</p>
                        <p className="mt-1 text-xs text-ink-soft">
                          Dana terkumpul <Amount value={plan.contributed_amount} /> / <Amount value={plan.target_budget} />
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {plan.archived_at ? (
                          <span className="rounded-full bg-background px-2 py-1 text-xs text-ink-soft">Diarsipkan</span>
                        ) : (
                          <PlanStatusBadge status={plan.status} />
                        )}
                        {plan.can_access ? (
                          <Button asChild size="sm" variant="ghost">
                            <Link href={`/plans/${plan.plan_id}`}>Buka</Link>
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Anggota grup</CardTitle>
              <span className="text-xs text-ink-soft">{activeMembers.length} aktif</span>
            </CardHeader>
            <CardContent>
              {activeMembers.length === 0 ? (
                <p className="text-sm text-ink-soft">Belum ada anggota aktif.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {activeMembers.slice(0, 5).map((member) => (
                    <li key={member.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                      <Avatar className="size-8">
                        {member.profile?.avatar_url ? <AvatarImage src={member.profile.avatar_url} alt="" /> : null}
                        <AvatarFallback>{initials(member.profile?.full_name ?? "A")}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                        {member.profile?.full_name ?? "Anggota"}
                      </span>
                      <span className="text-xs text-ink-soft">
                        {member.user_id === details.group.owner_id ? "Pemilik" : member.role === "admin" ? "Admin" : "Anggota"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      <GroupPlans plans={plans} />
      <GroupManagement
        groupId={details.group.id}
        isAdmin={isAdmin}
        isOwner={isOwner}
        currentUserId={profile.id}
        ownerId={details.group.owner_id}
        isArchived={isArchived}
        members={details.members}
      />
      <GroupActivity activity={activity} members={details.members} />
      {isArchived ? (
        <p className="text-sm text-ink-soft">
          Grup ini diarsipkan. Plan yang sudah berjalan tetap dapat diakses melalui halaman <Link href="/plans" className="underline">Plan</Link>.
        </p>
      ) : null}
    </div>
  );
}

function SummaryCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-card border border-line bg-surface p-4 shadow-card">
      <p className="text-xs text-ink-soft">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums text-ink">{value}</p>
      <p className="mt-1 text-xs text-ink-soft">{detail}</p>
    </div>
  );
}
