import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Flag, Heart, MapPin, MessageCircle, ShieldCheck, X } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { ReportDialog } from "@/components/app/ReportDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useSignedUrl } from "@/lib/media";
import { likeProfile, openConversation } from "@/lib/social";
import { calcAge, friendlyError, locationLabel } from "@/lib/tayo";
import { recordLocation } from "@/lib/location.functions";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { title: "Discover people — Navos" },
      { name: "description", content: "Browse people near you and start a conversation on Navos." },
      { property: "og:title", content: "Discover people — Navos" },
      { property: "og:description", content: "Browse people near you on Navos." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: HomePage,
});

type Candidate = Tables<"profiles">;

function HomePage() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    void recordLocation().catch(() => {});
  }, [user]);

  const { data, isLoading } = useQuery({
    queryKey: ["discovery", user?.id, profile?.city, profile?.gender],
    enabled: Boolean(user),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const [{ data: seen }, { data: blockRows }] = await Promise.all([
        supabase.from("likes").select("liked_id, is_pass").eq("liker_id", user!.id),
        supabase
          .from("blocks")
          .select("blocker_id, blocked_id")
          .or(`blocker_id.eq.${user!.id},blocked_id.eq.${user!.id}`),
      ]);
      const likedIds = new Set(
        (seen ?? []).filter((s) => !s.is_pass).map((s) => s.liked_id),
      );
      const passedIds = new Set(
        (seen ?? []).filter((s) => s.is_pass).map((s) => s.liked_id),
      );
      // People in a block with you (either direction) never appear.
      const blockedIds = new Set(
        (blockRows ?? []).map((b) => (b.blocker_id === user!.id ? b.blocked_id : b.blocker_id)),
      );
      blockedIds.add(user!.id);
      likedIds.add(user!.id);

      let query = supabase
        .from("profiles")
        .select("*")
        .eq("status", "active")
        .eq("onboarding_completed", true);
      // Men see women, women see men.
      if (profile?.gender === "male") query = query.eq("gender", "female");
      else if (profile?.gender === "female") query = query.eq("gender", "male");
      const { data: rows, error } = await query
        .order("last_active", { ascending: false })
        .limit(120);
      if (error) throw error;

      const all = ((rows ?? []) as Candidate[]).filter((r) => !blockedIds.has(r.id));
      // Fresh people first; when none remain, resurface people you passed on.
      let candidates = all.filter((r) => !likedIds.has(r.id) && !passedIds.has(r.id));
      if (candidates.length === 0) {
        candidates = all.filter((r) => !likedIds.has(r.id));
      }
      if (candidates.length === 0) {
        // Nobody new left: bring back everyone seen before.
        candidates = all.filter((r) => r.id !== user!.id);
      }
      const city = profile?.city;
      const region = profile?.region;
      return candidates.sort((a, b) => score(b) - score(a));

      function score(p: Candidate) {
        let s = 0;
        if (city && p.city === city) s += 4;
        if (region && p.region === region) s += 2;
        if (p.camera_verified) s += 1;
        return s;
      }
    },
  });

  const current = data?.[index];

  const act = useMutation({
    mutationFn: async ({ target, isPass }: { target: string; isPass: boolean }) =>
      likeProfile(user!.id, target, isPass),
    onSuccess: ({ matched }) => {
      setIndex((i) => i + 1);
      if (matched) toast.success("You matched! Say hello in Messages.");
      void queryClient.invalidateQueries({ queryKey: ["liked"] });
    },
    onError: (error) => toast.error(friendlyError(error)),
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
    <div className="mx-auto w-full max-w-xl px-4 py-4 md:py-7">
      <h1 className="text-2xl font-bold">Discover</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        People near {profile?.city ? profile.city : "you"}
      </p>

      <div className="mt-4">
        {isLoading ? (
          <Skeleton className="aspect-[3/4] w-full rounded-3xl" />
        ) : current ? (
          <DiscoveryCard
            key={current.id}
            person={current}
            onLike={() => act.mutate({ target: current.id, isPass: false })}
            onPass={() => act.mutate({ target: current.id, isPass: true })}
            onMessage={() => void message(current.id)}
            onReport={() => setReportOpen(true)}
            busy={act.isPending}
          />
        ) : (
          <EmptyState
            title="No people nearby yet."
            body="Check back soon — new people join Navos every day."
          />
        )}
      </div>

      {current && (
        <ReportDialog
          open={reportOpen}
          onOpenChange={setReportOpen}
          targetType="user"
          targetId={current.id}
        />
      )}
    </div>
  );
}

function DiscoveryCard({
  person,
  onLike,
  onPass,
  onMessage,
  onReport,
  busy,
}: {
  person: Candidate;
  onLike: () => void;
  onPass: () => void;
  onMessage: () => void;
  onReport: () => void;
  busy: boolean;
}) {
  const photo = useSignedUrl("profile-photos", person.primary_photo_url);
  const age = useMemo(() => calcAge(person.date_of_birth), [person.date_of_birth]);

  return (
    <article className="surface-card overflow-hidden rounded-3xl">
      <div className="discovery-photo relative w-full overflow-hidden bg-secondary">
        {photo ? (
          <img src={photo} alt={person.full_name} className="h-full w-full object-cover" />
        ) : (
          <Skeleton className="h-full w-full" />
        )}
        <Button variant="ghost" size="icon"
          type="button"
          onClick={onReport}
          aria-label="Report this profile"
          className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-background/70 text-foreground hover:bg-background/90"
        >
          <Flag className="h-4 w-4" />
        </Button>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background via-background/80 to-transparent p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <h2 className="truncate text-xl font-bold">
              {person.full_name}
              {age ? <span className="ml-2 font-medium text-muted-foreground">{age}</span> : null}
            </h2>
            {person.camera_verified && (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[10px] font-semibold text-foreground">
                <ShieldCheck className="h-3.5 w-3.5" /> Verified
              </span>
            )}
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{locationLabel(person)}</span>
            {person.gender && person.gender !== "unspecified" && (
              <span className="capitalize">· {person.gender}</span>
            )}
          </p>
          {person.bio && (
            <p className="mt-2 line-clamp-2 text-sm text-foreground/90">{person.bio}</p>
          )}
        </div>
      </div>

      <div className="discovery-actions flex items-center justify-center gap-5 border-t border-border bg-card px-4">
        <Button variant="secondary" size="icon"
          type="button"
          disabled={busy}
          onClick={onPass}
          aria-label="Pass"
          className="grid h-14 w-14 place-items-center rounded-full border border-border bg-secondary text-foreground transition-transform active:scale-95 [&_svg]:size-6"
        >
          <X className="h-6 w-6" />
        </Button>
        <Button size="icon"
          type="button"
          disabled={busy}
          onClick={onLike}
          aria-label="Like"
          className="grid h-16 w-16 place-items-center rounded-full bg-gradient-brand text-primary-foreground shadow-lg transition-transform active:scale-95 [&_svg]:size-7"
        >
          <Heart className="h-7 w-7" />
        </Button>
        <Button variant="secondary" size="icon"
          type="button"
          onClick={onMessage}
          aria-label="Message"
          className="grid h-14 w-14 place-items-center rounded-full border border-border bg-secondary text-foreground transition-transform active:scale-95 [&_svg]:size-6"
        >
          <MessageCircle className="h-6 w-6" />
        </Button>
      </div>
    </article>
  );
}
