import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { friendlyError } from "@/lib/tayo";

const searchSchema = z.object({
  mode: z.enum(["signin", "signup"]).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { title: "Sign in to Navos" },
      { name: "description", content: "Sign in or create your Navos account to start meeting people nearby." },
      { property: "og:title", content: "Sign in to Navos" },
      { property: "og:description", content: "Sign in or create your Navos account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

const credentials = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(8, "Use at least 8 characters").max(72),
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const { loading, user, profile } = useAuth();
  const [tab, setTab] = useState<"signin" | "signup">(mode ?? "signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<null | "verify" | "reset">(null);

  useEffect(() => {
    if (loading || !user) return;
    void navigate({ to: profile?.onboarding_completed ? "/home" : "/onboarding", replace: true });
  }, [loading, user, profile, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = credentials.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]!.message);
      return;
    }
    if (tab === "signup" && fullName.trim().length < 2) {
      toast.error("Please enter your full name.");
      return;
    }
    setBusy(true);
    try {
      if (tab === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: fullName.trim() },
          },
        });
        if (error) throw error;
        if (!data.session) {
          setSent("verify");
          return;
        }
        toast.success("Welcome to Navos!");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error) throw error;
      }
    } catch (error) {
      toast.error(friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  async function forgotPassword() {
    const parsed = credentials.shape.email.safeParse(email);
    if (!parsed.success) {
      toast.error("Enter your email address first.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setSent("reset");
    } catch (error) {
      toast.error(friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <Shell>
        <h1 className="text-2xl font-bold">Check your email</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {sent === "verify"
            ? `We sent a confirmation link to ${email}. Open it to activate your Navos account.`
            : `We sent a password reset link to ${email}.`}
        </p>
        <Button variant="outline" className="mt-6 w-full rounded-full" onClick={() => setSent(null)}>
          Back
        </Button>
      </Shell>
    );
  }

  return (
    <Shell>
      <h1 className="text-2xl font-bold">
        {tab === "signup" ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {tab === "signup" ? "Navos is for adults 18 and over." : "Sign in to continue."}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-1 rounded-full bg-secondary p-1">
        {(["signin", "signup"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
              tab === t ? "bg-gradient-brand text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {t === "signin" ? "Sign in" : "Sign up"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4">
        {tab === "signup" && (
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              autoComplete="name"
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Amina Yusuf"
              required
            />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete={tab === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            required
          />
        </div>
        <Button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-gradient-brand text-primary-foreground hover:opacity-90"
        >
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {tab === "signup" ? "Create account" : "Sign in"}
        </Button>
      </form>

      {tab === "signin" && (
        <button
          type="button"
          onClick={forgotPassword}
          className="mt-4 w-full text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          Forgot your password?
        </button>
      )}

      <Link to="/" className="mt-6 block text-center text-xs text-muted-foreground">
        Back to home
      </Link>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center overflow-x-hidden bg-background px-5 py-10">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center">
          <Logo size="lg" />
        </div>
        <div className="surface-card mt-6 rounded-3xl p-6">{children}</div>
      </div>
    </div>
  );
}
