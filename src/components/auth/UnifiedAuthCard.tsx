"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { z } from "zod";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";

export type AuthMode = "login" | "signup" | "forgot";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

const signupSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name."),
    email: z.string().trim().email("Enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(8, "Confirm your password."),
    orgName: z.string().trim().max(80).optional(),
    acceptedTerms: z.boolean().refine((v) => v, {
      message: "Please accept the Terms of Service and Privacy Policy.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

const forgotSchema = z.object({
  email: z.string().trim().email("Enter your registered email address."),
});

export interface UnifiedAuthCardProps {
  initialMode?: AuthMode;
  redirectTo?: string;
  supabaseConfigured: boolean;
}

export function UnifiedAuthCard({
  initialMode = "login",
  redirectTo = "/staff",
  supabaseConfigured,
}: UnifiedAuthCardProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Signup fields
  const [fullName, setFullName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Forgot password field
  const [forgotEmail, setForgotEmail] = useState("");

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsed = loginSchema.safeParse({
      email: loginEmail,
      password: loginPassword,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Invalid login details.");
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase environment variables are not configured yet. Add credentials to .env.local to sign in."
      );
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      router.push(redirectTo);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsed = signupSchema.safeParse({
      fullName,
      email: signupEmail,
      password: signupPassword,
      confirmPassword,
      orgName: orgName || undefined,
      acceptedTerms,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Check your signup details.");
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase environment variables are not configured yet. Add credentials to .env.local to create an account."
      );
      return;
    }

    setLoading(true);
    try {
      const origin = window.location.origin;
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=/staff`,
          data: {
            full_name: parsed.data.fullName,
            pending_org_name: parsed.data.orgName ?? "",
          },
        },
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (data.session) {
        if (parsed.data.orgName) {
          const { error: orgError } = await supabase.rpc(
            "bootstrap_organization",
            {
              p_org_name: parsed.data.orgName,
              p_org_type: "clinic",
            }
          );
          if (orgError) {
            setErrorMsg(`Account created, but org setup failed: ${orgError.message}`);
            return;
          }
        }
        router.push("/staff");
        router.refresh();
        return;
      }

      setSuccessMsg(
        "Account created. Check your email inbox to confirm your address before signing in."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsed = forgotSchema.safeParse({ email: forgotEmail });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Enter a valid email.");
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase environment variables are not configured yet. Add credentials to .env.local to reset passwords."
      );
      return;
    }

    setLoading(true);
    try {
      const origin = window.location.origin;
      const { error } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email,
        {
          redirectTo: `${origin}/auth/callback?next=/reset-password`,
        }
      );

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setSuccessMsg(
        "Reset link sent if an account exists for that email address."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleOAuth() {
    setErrorMsg(null);
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase environment variables are not configured yet. Configure .env.local first."
      );
      return;
    }

    setLoading(true);
    try {
      const origin = window.location.origin;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      });
      if (error) {
        setErrorMsg(error.message);
      }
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
            Supabase environment variables are not configured. Copy{" "}
            <code className="font-mono text-mono-sm">.env.example</code> to{" "}
            <code className="font-mono text-mono-sm">.env.local</code> to enable
            authentication.
          </p>
        </div>
      ) : null}

      {/* Segmented Mode Switcher */}
      <div
        className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-surface-container-low border border-outline-variant"
        role="tablist"
        aria-label="Authentication mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          onClick={() => switchMode("login")}
          className={`min-h-10 px-2 py-1.5 rounded font-label text-label-md transition-colors duration-state-change ${
            mode === "login"
              ? "bg-surface-container-lowest text-on-surface border border-outline-variant"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          Login
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => switchMode("signup")}
          className={`min-h-10 px-2 py-1.5 rounded font-label text-label-md transition-colors duration-state-change ${
            mode === "signup"
              ? "bg-surface-container-lowest text-on-surface border border-outline-variant"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          Sign Up
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "forgot"}
          onClick={() => switchMode("forgot")}
          className={`min-h-10 px-2 py-1.5 rounded font-label text-label-md transition-colors duration-state-change ${
            mode === "forgot"
              ? "bg-surface-container-lowest text-on-surface border border-outline-variant"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          Reset
        </button>
      </div>

      {errorMsg ? (
        <div
          className="rounded-lg bg-error-container text-on-error-container border border-outline-variant px-4 py-3 flex items-start gap-2.5"
          role="alert"
        >
          <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-sm">{errorMsg}</p>
        </div>
      ) : null}

      {successMsg ? (
        <div
          className="rounded-lg bg-success-container text-on-success-container border border-outline-variant px-4 py-3 flex items-start gap-2.5"
          role="status"
        >
          <CheckCircle2 className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-sm">{successMsg}</p>
        </div>
      ) : null}

      {mode === "login" ? (
        <form onSubmit={handleLogin} className="flex flex-col gap-5" noValidate>
          <div>
            <h1 className="font-headline text-headline-md text-on-surface">
              Welcome back
            </h1>
            <p className="font-body text-body-md text-on-surface-variant mt-1">
              Sign in to manage your clinic or counter queues.
            </p>
          </div>

          <InputField
            id="login-email"
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="meera@citycareclinic.org"
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            required
          />

          <InputField
            id="login-password"
            label="Password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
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

          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                defaultChecked
                className="w-4 h-4 rounded border-outline-variant text-primary focus:ring-primary"
              />
              <span className="font-body text-body-sm text-on-surface">
                Remember me
              </span>
            </label>
            <button
              type="button"
              onClick={() => switchMode("forgot")}
              className="font-label text-label-md text-primary hover:underline"
            >
              Forgot password?
            </button>
          </div>

          <Button type="submit" size="lg" fullWidth disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Signing in...</span>
              </>
            ) : (
              "Login"
            )}
          </Button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-outline-variant" />
            <span className="px-3 font-body text-body-sm text-on-surface-variant">
              or
            </span>
            <div className="flex-grow border-t border-outline-variant" />
          </div>

          <Button
            type="button"
            variant="secondary"
            fullWidth
            onClick={handleGoogleOAuth}
            disabled={loading}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </Button>

          <p className="text-center font-body text-body-sm text-on-surface-variant">
            New to QFLOW?{" "}
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className="font-label text-label-md text-primary hover:underline"
            >
              Create an account.
            </button>
          </p>
        </form>
      ) : null}

      {mode === "signup" ? (
        <form onSubmit={handleSignup} className="flex flex-col gap-4" noValidate>
          <div>
            <h1 className="font-headline text-headline-md text-on-surface">
              Create an account
            </h1>
            <p className="font-body text-body-md text-on-surface-variant mt-1">
              Set up QFLOW for your clinic, temple, or service desk.
            </p>
          </div>

          <InputField
            id="signup-name"
            label="Full name"
            type="text"
            autoComplete="name"
            placeholder="Dr. Meera Nair"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />

          <InputField
            id="signup-email"
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="meera@citycareclinic.org"
            value={signupEmail}
            onChange={(e) => setSignupEmail(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              id="signup-pass"
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="8+ characters"
              value={signupPassword}
              onChange={(e) => setSignupPassword(e.target.value)}
              required
            />
            <InputField
              id="signup-confirm"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <InputField
            id="signup-org"
            label="Organization name (optional)"
            type="text"
            placeholder="e.g., City Care Clinic"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
          />

          <label className="flex items-start gap-2.5 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-outline-variant text-primary focus:ring-primary"
            />
            <span className="font-body text-body-sm text-on-surface-variant">
              I accept the QFLOW Terms of Service and Privacy Policy.
            </span>
          </label>

          <Button type="submit" size="lg" fullWidth disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Creating account...</span>
              </>
            ) : (
              "Create Account"
            )}
          </Button>

          <p className="text-center font-body text-body-sm text-on-surface-variant">
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="font-label text-label-md text-primary hover:underline"
            >
              Back to Login
            </button>
          </p>
        </form>
      ) : null}

      {mode === "forgot" ? (
        <form onSubmit={handleForgot} className="flex flex-col gap-5" noValidate>
          <div>
            <h1 className="font-headline text-headline-md text-on-surface">
              Reset your password
            </h1>
            <p className="font-body text-body-md text-on-surface-variant mt-1">
              Enter your registered email address and we will send you a
              password reset link.
            </p>
          </div>

          <InputField
            id="forgot-email"
            label="Registered email"
            type="email"
            autoComplete="email"
            placeholder="meera@citycareclinic.org"
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            required
          />

          <Button type="submit" size="lg" fullWidth disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Sending link...</span>
              </>
            ) : (
              "Send Reset Link"
            )}
          </Button>

          <p className="text-center font-body text-body-sm text-on-surface-variant">
            Remembered your password?{" "}
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="font-label text-label-md text-primary hover:underline"
            >
              Back to Login
            </button>
          </p>
        </form>
      ) : null}
    </div>
  );
}
