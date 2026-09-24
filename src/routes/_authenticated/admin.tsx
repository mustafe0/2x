import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin dashboard — Tayto" },
      { name: "description", content: "Tayto staff dashboard." },
      { property: "og:title", content: "Admin dashboard — Tayto" },
      { property: "og:description", content: "Tayto staff dashboard." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const TABLES = [
  ["profiles", "Users"],
  ["matches", "Matches"],
  ["likes", "Likes"],
  ["posts", "Posts"],
  ["messages", "Messages"],
  ["reports", "Reports"],
  ["bans", "Bans"],
  ["blocks", "Blocks"],
] as const;

function AdminPage() {
  const { isStaff, loading } = useAuth();
  const stats = useQuery({
    queryKey: ["admin-stats"],
    enabled: isStaff,
    queryFn: async () =>
      Promise.all(
        TABLES.map(async ([table, label]) => {
          const { count } = await supabase.from(table).select("*", { count: "exact", head: true });
          return { label, count: count ?? 0 };
        }),
      ),
  });

  if (!loading && !isStaff) return <Navigate to="/home" />;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5">
      <h1 className="text-2xl font-bold">Admin dashboard</h1>
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.data
          ? stats.data.map((s) => (
              <div key={s.label} className="surface-card rounded-3xl p-4">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="mt-1 text-2xl font-bold">{s.count}</p>
              </div>
            ))
          : TABLES.map(([t]) => <Skeleton key={t} className="h-20 rounded-3xl" />)}
      </div>
    </div>
  );
}
