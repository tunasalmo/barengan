"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { FolderKanban, LayoutDashboard, Menu, Plus, Users, X } from "lucide-react";
import { Logo } from "@/components/brand";
import { UnreadBell } from "@/components/notifications/unread-bell";
import { JoinViaCodeButton } from "@/components/plans/join-via-code-button";
import { UserMenu } from "@/components/user-menu";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/plans", label: "Plan", icon: FolderKanban },
  { href: "/groups", label: "Grup", icon: Users },
];

export function AppShell({
  children,
  profile,
  unreadCount,
}: {
  children: React.ReactNode;
  profile: Profile;
  unreadCount: number;
}) {
  const pathname = usePathname();
  const [desktopExpanded, setDesktopExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const updateViewport = () => setIsDesktop(media.matches);
    updateViewport();
    media.addEventListener("change", updateViewport);
    return () => media.removeEventListener("change", updateViewport);
  }, []);

  function toggleSidebar() {
    if (window.matchMedia("(min-width: 768px)").matches) {
      setDesktopExpanded((expanded) => !expanded);
    } else {
      setMobileOpen((open) => !open);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-app items-center justify-between gap-4 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={(isDesktop ? desktopExpanded : mobileOpen) ? "Tutup navigasi" : "Buka navigasi"}
              aria-controls="app-sidebar"
              aria-expanded={isDesktop ? desktopExpanded : mobileOpen}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-ink-soft hover:bg-background hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
            <Link href="/dashboard" aria-label="Barengan, ke Dashboard" className="shrink-0">
              <Logo />
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <UnreadBell userId={profile.id} initialCount={unreadCount} />
            <UserMenu profile={profile} />
          </div>
        </div>
      </header>

      {mobileOpen ? (
        <button
          type="button"
          aria-label="Tutup navigasi"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-x-0 bottom-0 top-16 z-20 bg-ink/40 md:hidden"
        />
      ) : null}

      <div className="mx-auto flex w-full max-w-app flex-1">
        <aside
          id="app-sidebar"
          aria-label="Navigasi utama"
          className={cn(
            "fixed bottom-0 left-0 top-16 z-30 flex w-72 flex-col border-r border-line bg-surface px-3 py-5 transition-transform md:sticky md:top-16 md:h-[calc(100vh-4rem)] md:shrink-0 md:translate-x-0 md:transition-[width]",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
            desktopExpanded ? "md:w-60" : "md:w-16",
          )}
        >
          <nav aria-label="Halaman" className="flex flex-col gap-1">
            {navigation.map(({ href, label, icon: Icon }) => {
              const isActive = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  aria-label={label}
                  aria-current={isActive ? "page" : undefined}
                  title={!desktopExpanded ? label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors hover:bg-background hover:text-ink",
                    isActive ? "bg-primary-soft text-primary-dark" : "text-ink-soft",
                    "md:justify-start",
                    !desktopExpanded && "md:justify-center md:px-0",
                  )}
                >
                  <Icon className="size-5 shrink-0" />
                  <span className={!desktopExpanded ? "md:sr-only" : undefined}>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="my-4 border-t border-line" />
          <p className={cn("mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-ink-soft", !desktopExpanded && "md:sr-only")}>
            Aksi cepat
          </p>
          <div className="flex flex-col gap-2">
            <Link
              href="/plans/new"
              title={!desktopExpanded ? "Buat Plan" : undefined}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex h-10 items-center gap-3 rounded-md bg-primary-dark px-3 text-sm font-semibold text-white hover:bg-primary-dark/90",
                !desktopExpanded && "md:justify-center md:px-0",
              )}
            >
              <Plus className="size-5 shrink-0" />
              <span className={!desktopExpanded ? "md:sr-only" : undefined}>Buat Plan</span>
            </Link>
            <JoinViaCodeButton
              compact={!desktopExpanded}
              onClick={() => setMobileOpen(false)}
            />
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-8">{children}</main>
      </div>
    </div>
  );
}
