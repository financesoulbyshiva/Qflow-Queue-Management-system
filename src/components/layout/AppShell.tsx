"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Tv,
  QrCode,
  Menu,
  X,
  LogOut,
  BarChart3,
  SlidersHorizontal,
  Settings,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import {
  ConnectionStatusIndicator,
  OfflineBanner,
} from "@/components/ui/ConnectionStatus";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export interface AppShellProps {
  orgName: string;
  orgSlug: string;
  userName: string;
  userRole: string;
  children: ReactNode;
}

export function AppShell({
  orgName,
  orgSlug,
  userName,
  userRole,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const initials = userName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "QF";

  async function handleSignOut() {
    const supabase = createBrowserSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/login");
    router.refresh();
  }

  const navContent = (
    <div className="flex flex-col justify-between h-full">
      <div>
        <div className="h-16 px-5 border-b border-outline-variant flex items-center justify-between">
          <BrandLogo href="/" subtitle="Operations" />
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="lg:hidden p-1.5 rounded text-on-surface-variant hover:bg-surface-container"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Main navigation" className="p-3 space-y-1">
          <p className="px-3 pt-2 pb-1 font-label text-label-md text-on-surface-variant">
            Workspace
          </p>
          <Link
            href="/staff"
            onClick={() => setDrawerOpen(false)}
            aria-current={pathname === "/staff" ? "page" : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded font-label text-label-md transition-colors duration-state-change ${
              pathname === "/staff"
                ? "bg-primary text-on-primary"
                : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Operations</span>
          </Link>

          <div
            aria-disabled="true"
            className="flex items-center justify-between gap-2 px-3 py-2.5 rounded text-outline cursor-not-allowed font-label text-label-md"
            title="Scheduled for Phase 2"
          >
            <span className="flex items-center gap-3">
              <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Analytics</span>
            </span>
            <span className="font-mono text-mono-sm">P2</span>
          </div>
          <div
            aria-disabled="true"
            className="flex items-center justify-between gap-2 px-3 py-2.5 rounded text-outline cursor-not-allowed font-label text-label-md"
            title="Scheduled for Phase 2"
          >
            <span className="flex items-center gap-3">
              <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Queues &amp; Counters</span>
            </span>
            <span className="font-mono text-mono-sm">P2</span>
          </div>
          <div
            aria-disabled="true"
            className="flex items-center justify-between gap-2 px-3 py-2.5 rounded text-outline cursor-not-allowed font-label text-label-md"
            title="Scheduled for Phase 2"
          >
            <span className="flex items-center gap-3">
              <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Settings</span>
            </span>
            <span className="font-mono text-mono-sm">P2</span>
          </div>

          <p className="px-3 pt-5 pb-1 font-label text-label-md text-on-surface-variant">
            Public Views
          </p>
          <Link
            href={`/display/${orgSlug}`}
            onClick={() => setDrawerOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface font-label text-label-md transition-colors duration-state-change"
          >
            <Tv className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Public Display</span>
          </Link>
          <Link
            href={`/q/${orgSlug}`}
            onClick={() => setDrawerOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface font-label text-label-md transition-colors duration-state-change"
          >
            <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Visitor Join (QR)</span>
          </Link>
        </nav>
      </div>

      <div className="p-4 border-t border-outline-variant flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-label text-label-md shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="font-label text-label-md text-on-surface truncate">
              {userName}
            </p>
            <p className="font-body text-body-sm text-on-surface-variant truncate capitalize">
              {userRole}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="p-2 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 min-h-screen bg-surface-container-low border-r border-outline-variant">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer with backdrop */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-on-surface/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full bg-surface-container-low border-r border-outline-variant">
            {navContent}
          </aside>
        </div>
      ) : null}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-surface border-b border-outline-variant px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-outline-variant bg-surface-container-lowest text-on-surface"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="font-label text-label-lg text-on-surface truncate">
                {orgName}
              </p>
              <p className="font-mono text-mono-sm text-on-surface-variant truncate">
                /{orgSlug}
              </p>
            </div>
          </div>

          <ConnectionStatusIndicator />
        </header>

        <OfflineBanner />

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
