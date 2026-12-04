import { BrandLogo } from "@/components/layout/BrandLogo";
import { ResetPasswordCard } from "@/components/auth/ResetPasswordCard";
import { isSupabaseConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const configured = isSupabaseConfigured();
  let hasSession = false;

  if (configured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      hasSession = Boolean(user);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-8 sm:py-12 bg-surface">
      <header className="w-full max-w-md mx-auto flex flex-col items-center text-center gap-2">
        <BrandLogo href="/" />
        <p className="font-body text-body-sm text-on-surface-variant">
          Less Waiting. Smarter Flow.
        </p>
      </header>

      <main className="w-full max-w-md mx-auto my-6">
        <ResetPasswordCard
          supabaseConfigured={configured}
          hasSession={hasSession}
        />
      </main>

      <footer className="w-full max-w-md mx-auto text-center">
        <p className="font-mono text-mono-sm text-on-surface-variant">
          QFLOW Platform · Account Recovery
        </p>
      </footer>
    </div>
  );
}
