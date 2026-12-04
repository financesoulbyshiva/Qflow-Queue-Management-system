import { BrandLogo } from "@/components/layout/BrandLogo";
import {
  UnifiedAuthCard,
  type AuthMode,
} from "@/components/auth/UnifiedAuthCard";
import { isSupabaseConfigured } from "@/lib/env";

interface LoginPageProps {
  searchParams: Promise<{ mode?: string; redirectTo?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const initialMode: AuthMode =
    params.mode === "signup"
      ? "signup"
      : params.mode === "forgot"
        ? "forgot"
        : "login";

  const redirectTo =
    params.redirectTo && params.redirectTo.startsWith("/")
      ? params.redirectTo
      : "/staff";

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-8 sm:py-12 bg-surface">
      <header className="w-full max-w-md mx-auto flex flex-col items-center text-center gap-2">
        <BrandLogo href="/" />
        <p className="font-body text-body-sm text-on-surface-variant">
          Less Waiting. Smarter Flow.
        </p>
      </header>

      <main className="w-full max-w-md mx-auto my-6">
        <UnifiedAuthCard
          initialMode={initialMode}
          redirectTo={redirectTo}
          supabaseConfigured={isSupabaseConfigured()}
        />
      </main>

      <footer className="w-full max-w-md mx-auto text-center">
        <p className="font-mono text-mono-sm text-on-surface-variant">
          QFLOW Platform · Staff &amp; Organization Access
        </p>
      </footer>
    </div>
  );
}
