import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { MessageCircle, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useSignedUrl } from "@/lib/media";
import { openConversation } from "@/lib/social";
import { calcAge, friendlyError, locationLabel } from "@/lib/tayo";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/liked")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { title: "Liked profiles — Navos" },
      { name: "description", content: "Everyone you liked, and the people who liked you back." },
      { property: "og:title", content: "Liked profiles — Navos" },
      { property: "og:description", content: "Everyone you liked on Navos." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LikedPage,
});

type Profile = Tables<"profiles">;

function LikedPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ["liked", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const [{ data: likes }, { data: matches }] = await Promise.all([
        supabase
          .from("likes")
          .select("liked_id, created_at")
          .eq("liker_id", user!.id)
          .eq("is_pass", false)
          .order("created_at", { ascending: false }),
        supabase.from("matches").select("user_a, user_b").or(`user_a.eq.${user!.id},user_b.eq.${user!.id}`),
      ]);

      const ids = Array.from(new Set((likes ?? []).map((l) => l.liked_id)));
      const matchedIds = new Set(
        (matches ?? []).map((m) => (m.user_a === user!.id ? m.user_b : m.user_a)),
      );
      if (!ids.length) return { people: [] as Profile[], matchedIds };

      const { data: people, error } = await supabase
        .from("profiles")
        .select("*")
        .in("id", ids)
        .eq("status", "active");
      if (error) throw error;

      const order = new Map(ids.map((id, i) => [id, i]));
      return {
        people: ((people ?? []) as Profile[]).sort(
          (a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
        ),
        matchedIds,
      };
    },
  });

  async function message(target: string) {
    try {
      const id = await openConversation(user!.id, target);
      void navigate({ to: "/messages/$conversationId", params: { conversationId: id } });
    } catch (error) {
      toast.error(friendlyError(error));
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5">
      <h1 className="text-2xl font-bold">Liked</h1>
      <p className="mt-1 text-sm text-muted-foreground">Profiles you saved by liking them.</p>

      {isLoading ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-[3/4] rounded-3xl" />
          ))}
        </div>
      ) : data?.people.length ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {data.people.map((p) => (
            <LikedCard
              key={p.id}
              person={p}
              matched={data.matchedIds.has(p.id)}
              onMessage={() => void message(p.id)}
            />
          ))}
        </div>
      ) : (
        <EmptyState title="People you like will appear here." />
      )}
    </div>
  );
}

function LikedCard({
  person,
  matched,
  onMessage,
}: {
  person: Profile;
  matched: boolean;
  onMessage: () => void;
}) {
  const photo = useSignedUrl("profile-photos", person.primary_photo_url);
  const age = calcAge(person.date_of_birth);

  return (
    <article className="surface-card overflow-hidden rounded-3xl">
      <div className="relative aspect-[3/4] bg-secondary">
        {photo ? (
          <img src={photo} alt={person.full_name} className="h-full w-full object-cover" />
        ) : (
          <Skeleton className="h-full w-full" />
        )}
        {matched && (
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-gradient-brand px-2 py-1 text-[10px] font-bold text-primary-foreground">
            <Sparkles className="h-3 w-3" /> Matched
          </span>
        )}
      </div>
      <div className="p-3">
        <h2 className="truncate text-sm font-semibold">
          {person.full_name}
          {age ? <span className="ml-1.5 text-muted-foreground">{age}</span> : null}
        </h2>
        <p className="truncate text-xs text-muted-foreground">{locationLabel(person)}</p>
        <button
          type="button"
          onClick={onMessage}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-secondary py-2 text-xs font-semibold text-foreground"
        >
          <MessageCircle className="h-3.5 w-3.5" /> Message
        </button>
      </div>
    </article>
  );
}
