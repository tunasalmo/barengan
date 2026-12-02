import { notFound } from "next/navigation";
import Link from "next/link";
import { NewPlanForm } from "@/components/plans/new-plan-form";
import { Button } from "@/components/ui/button";
import { getCurrentProfile, getGroupDetails } from "@/lib/data";

export const metadata = { title: "Buat Plan" };

export default async function NewPlanPage({ searchParams }: { searchParams: { group?: string } }) {
  const groupId = searchParams.group;
  const [groupDetails, profile] = groupId
    ? await Promise.all([getGroupDetails(groupId), getCurrentProfile()])
    : [null, null];
  if (groupId && (!groupDetails || !profile || !groupDetails.members.some(
    (member) => member.user_id === profile.id && member.left_at === null,
  ))) notFound();

  if (groupDetails?.group.archived_at) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Grup diarsipkan</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Plan baru tidak dapat ditambahkan ke grup {groupDetails.group.name} yang sudah diarsipkan.
        </p>
        <Button asChild variant="secondary" className="mt-4">
          <Link href={`/groups/${groupDetails.group.id}`}>Kembali ke grup</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold tracking-tight text-ink">Buat Plan</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Tentukan nama dan rincian budget. Total budget dihitung otomatis dari rincian.
      </p>
      <div className="mt-6">
        <NewPlanForm groupId={groupDetails?.group.id} groupName={groupDetails?.group.name} />
      </div>
    </div>
  );
}