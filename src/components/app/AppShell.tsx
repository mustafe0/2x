import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { Heart, Home, LayoutGrid, MessageCircle, Shield, User } from "lucide-react";
import { LogoWordmark } from "@/components/brand/Logo";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/feed", label: "Feed", icon: LayoutGrid },
  { to: "/liked", label: "Liked", icon: Heart },
  { to: "/messages", label: "Messages", icon: MessageCircle },
  { to: "/profile", label: "Profile", icon: User },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { loading, user, profile, isStaff } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (loading || !user) return;
    if (profile && !profile.onboarding_completed) {
      void navigate({ to: "/onboarding", replace: true });
    }
  }, [loading, user, profile, navigate]);

  if (profile && profile.status !== "active") {
    return <AccountBlocked status={profile.status} reason={profile.suspension_reason} />;
  }

  if (pathname.startsWith("/admin")) return <>{children}</>;

  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <aside className="fixed left-0 top-0 z-30 hidden h-screen w-64 flex-col border-r border-border bg-card/60 px-4 py-6 md:flex">
        <LogoWordmark className="px-2" />
        <nav className="mt-8 flex flex-col gap-1">
          {nav.map((item) => {
            const active = pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-gradient-brand text-primary-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          {isStaff && (
            <Link
              to="/admin"
              className="mt-4 flex items-center gap-3 rounded-2xl border border-border px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <Shield className="h-5 w-5 shrink-0" />
              <span className="truncate">Admin</span>
            </Link>
          )}
        </nav>
      </aside>

      <header className="safe-top sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background/80 px-4 py-3 backdrop-blur md:hidden">
        <LogoWordmark />
        {isStaff && (
          <Link to="/admin" aria-label="Admin" className="text-muted-foreground">
            <Shield className="h-5 w-5" />
          </Link>
        )}
      </header>

      <main className="min-h-screen pb-24 md:ml-64 md:pb-10">{children}</main>

      <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-border bg-background/95 backdrop-blur md:hidden">
        {nav.map((item) => {
          const active = pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex min-h-[56px] flex-col items-center justify-center gap-1 text-[10px] font-medium",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <item.icon className={cn("h-5 w-5", active && "text-gradient-brand")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function AccountBlocked({ status, reason }: { status: string; reason: string | null }) {
  const { signOut } = useAuth();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="surface-card max-w-md rounded-3xl p-6 text-center">
        <h1 className="text-xl font-bold">
          {status === "banned" ? "This account is unavailable." : "Your account is suspended."}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {status === "banned"
            ? "Your account no longer has access to Tayto."
            : reason || "A moderator has temporarily paused your account."}
        </p>
        <button
          onClick={() => void signOut()}
          className="mt-6 w-full rounded-full bg-gradient-brand px-5 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
