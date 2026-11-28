import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile/profile-form";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { formatDate, initials } from "@/lib/utils";

export const metadata = { title: "Profil" };

export default async function ProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const supabase = createClient();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email ?? "";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <Card>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-5">
          <Avatar className="size-20">
            {profile.avatar_url ? (
              <AvatarImage src={profile.avatar_url} alt={profile.full_name} />
            ) : null}
            <AvatarFallback className="text-2xl">{initials(profile.full_name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-bold tracking-tight text-ink">
                {profile.full_name}
              </h1>
              {profile.system_role === "admin" ? (
                <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary-dark">
                  Admin
                </span>
              ) : null}
              {profile.status !== "active" ? (
                <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">
                  Nonaktif
                </span>
              ) : null}
            </div>
            <p className="mt-1 truncate text-sm text-ink-soft">{email}</p>
            <p className="mt-2 text-xs text-ink-soft">
              Anggota sejak {formatDate(profile.created_at)}
            </p>
          </div>
        </div>
      </Card>

      <ProfileForm profile={profile} email={email} />
    </div>
  );
}