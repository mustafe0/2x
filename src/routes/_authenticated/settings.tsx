import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { unblockUser } from "@/lib/social";
import { friendlyError } from "@/lib/tayo";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { title: "Settings — Navos" },
      { name: "description", content: "Manage your Navos account, security and blocked users." },
      { property: "og:title", content: "Settings — Navos" },
      { property: "og:description", content: "Manage your Navos account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const blocked = useQuery({
    queryKey: ["blocked", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data } = await supabase.from("blocks").select("blocked_id").eq("blocker_id", user!.id);
      const ids = (data ?? []).map((b) => b.blocked_id);
      if (!ids.length) return [] as { id: string; full_name: string | null }[];
      const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      return (profiles ?? []) as { id: string; full_name: string | null }[];
    },
  });

  async function changePassword() {
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) toast.error(friendlyError(error));
    else {
      setPassword("");
      toast.success("Password updated.");
    }
  }

  async function logout() {
    await signOut();
    void navigate({ to: "/auth" });
  }

  async function deleteAccount() {
    if (!user || !confirm("Delete your account? This cannot be undone.")) return;
    const { error } = await supabase.from("profiles").update({ status: "deleted" }).eq("id", user.id);
    if (error) {
      toast.error(friendlyError(error));
      return;
    }
    await logout();
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-5">
      <h1 className="text-2xl font-bold">Settings</h1>

      <section className="surface-card space-y-3 rounded-3xl p-4">
        <h2 className="font-semibold">Account</h2>
        <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
      </section>

      <section className="surface-card space-y-3 rounded-3xl p-4">
        <h2 className="font-semibold">Password & security</h2>
        <Label htmlFor="pw">New password</Label>
        <Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button disabled={busy} onClick={() => void changePassword()} className="rounded-full">
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Update password
        </Button>
      </section>

      <section className="surface-card space-y-3 rounded-3xl p-4">
        <h2 className="font-semibold">Blocked users</h2>
        {blocked.data?.length ? (
          blocked.data.map((b) => (
            <div key={b.id} className="flex items-center justify-between gap-3">
              <span className="truncate text-sm">{b.full_name ?? "User"}</span>
              <Button
                size="sm"
                variant="secondary"
                className="rounded-full"
                onClick={async () => {
                  try {
                    await unblockUser(user!.id, b.id);
                    await blocked.refetch();
                  } catch (e) {
                    toast.error(friendlyError(e));
                  }
                }}
              >
                Unblock
              </Button>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">You haven't blocked anyone.</p>
        )}
      </section>

      <section className="space-y-3">
        <Button variant="secondary" className="w-full rounded-full" onClick={() => void logout()}>
          <LogOut className="mr-2 h-4 w-4" /> Log out
        </Button>
        <Button variant="destructive" className="w-full rounded-full" onClick={() => void deleteAccount()}>
          Delete account
        </Button>
      </section>
    </div>
  );
}
