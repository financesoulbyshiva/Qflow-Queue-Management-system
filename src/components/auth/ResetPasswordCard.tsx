"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { z } from "zod";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";

const resetSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(8, "Confirm your new password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export function ResetPasswordCard({
  supabaseConfigured,
  hasSession,
}: {
  supabaseConfigured: boolean;
  hasSession: boolean;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsed = resetSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Check your new password.");
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase environment variables are not configured yet. Add credentials to .env.local first."
      );
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setSuccessMsg("Password updated successfully. Redirecting to workspace...");
      setTimeout(() => {
        router.push("/staff");
        router.refresh();
      }, 1200);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 sm:p-8 flex flex-col gap-6">
      {!supabaseConfigured ? (
        <div
          role="status"
          className="rounded-lg bg-warning-container text-on-warning-container border border-outline-variant px-4 py-3 flex items-start gap-2.5"
        >
          <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-sm">
            Supabase environment variables are not configured yet. Configure{" "}
            <code className="font-mono text-mono-sm">.env.local</code> to reset
            passwords.
          </p>
        </div>
      ) : !hasSession ? (
        <div
          role="status"
          className="rounded-lg bg-warning-container text-on-warning-container border border-outline-variant px-4 py-3 flex items-start gap-2.5"
        >
          <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-sm">
            Open this page from the password reset link sent to your email so
            your recovery session is verified.
          </p>
        </div>
      ) : null}

      <div>
        <h1 className="font-headline text-headline-md text-on-surface">
          Set a new password
        </h1>
        <p className="font-body text-body-md text-on-surface-variant mt-1">
          Choose a strong password of at least 8 characters for your QFLOW
          account.
        </p>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-lg bg-error-container text-on-error-container border border-outline-variant px-4 py-3 flex items-start gap-2.5"
        >
          <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-sm">{errorMsg}</p>
        </div>
      ) : null}

      {successMsg ? (
        <div
          role="status"
          className="rounded-lg bg-success-container text-on-success-container border border-outline-variant px-4 py-3 flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-sm">{successMsg}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <InputField
          id="new-password"
          label="New password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="8+ characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          rightAdornment={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="p-1.5 rounded text-on-surface-variant hover:text-on-surface"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="w-5 h-5" />
              ) : (
                <Eye className="w-5 h-5" />
              )}
            </button>
          }
        />

        <InputField
          id="confirm-new-password"
          label="Confirm new password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Repeat new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />

        <Button
          type="submit"
          size="lg"
          fullWidth
          disabled={loading || !supabaseConfigured || !hasSession}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Updating password...</span>
            </>
          ) : (
            "Update Password"
          )}
        </Button>

        <p className="text-center font-body text-body-sm text-on-surface-variant">
          <Link href="/login" className="font-label text-label-md text-primary hover:underline">
            Back to Login
          </Link>
        </p>
      </form>
    </div>
  );
}
