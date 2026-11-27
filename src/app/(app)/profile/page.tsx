import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile/profile-form";
import { getCurrentProfile } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Profil" };

export default async function ProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const supabase = createClient();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email ?? "";
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-bold tracking-tight text-ink">Profil</h1>
      <p className="mt-1 text-sm text-ink-soft">{email}</p>
      <div className="mt-6">
        <ProfileForm profile={profile} />
      </div>
    </div>
  );
}