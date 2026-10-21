import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useSignedUrl } from "@/lib/media";
import { initials, timeAgo } from "@/lib/tayo";

export const Route = createFileRoute("/_authenticated/messages/")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { title: "Messages — Navos" },
      { name: "description", content: "Your private Navos conversations." },
      { property: "og:title", content: "Messages — Navos" },
      { property: "og:description", content: "Your private Navos conversations." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MessagesPage,
});

type Row = {
  id: string;
  lastMessageAt: string;
  preview: string;
  unread: boolean;
  isSupport: boolean;
  other: { id: string; full_name: string; primary_photo_url: string | null } | null;
};

function MessagesPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["conversations", user?.id],
    enabled: Boolean(user),
    queryFn: async (): Promise<Row[]> => {
      const { data: mine } = await supabase
        .from("conversation_members")
        .select("conversation_id, last_read_at, conversations(id, is_support, last_message_at)")
        .eq("user_id", user!.id);

      const ids = (mine ?? []).map((m) => m.conversation_id);
      if (!ids.length) return [];

      const [{ data: others }, { data: messages }] = await Promise.all([
        supabase
          .from("conversation_members")
          .select("conversation_id, user_id, profiles(id, full_name, primary_photo_url)")
          .in("conversation_id", ids)
          .neq("user_id", user!.id),
        supabase
          .from("messages")
          .select("conversation_id, content, message_type, created_at, sender_id")
          .in("conversation_id", ids)
          .is("deleted_at", null)
          .order("created_at", { ascending: false }),
      ]);

      return (mine ?? [])
        .map((m) => {
          const convo = m.conversations as unknown as {
            id: string;
            is_support: boolean;
            last_message_at: string;
          } | null;
          const last = (messages ?? []).find((x) => x.conversation_id === m.conversation_id);
          const other = (others ?? []).find((o) => o.conversation_id === m.conversation_id)
            ?.profiles as Row["other"];
          const preview = last
            ? last.message_type === "text"
              ? (last.content ?? "")
              : last.message_type === "image"
                ? "Photo"
                : last.message_type === "video"
                  ? "Video"
                  : "Voice message"
            : "No messages yet";
          const unread = Boolean(
            last &&
              last.sender_id !== user!.id &&
              (!m.last_read_at || new Date(last.created_at) > new Date(m.last_read_at)),
          );
          return {
            id: m.conversation_id,
            lastMessageAt: last?.created_at ?? convo?.last_message_at ?? new Date().toISOString(),
            preview,
            unread,
            isSupport: Boolean(convo?.is_support),
            other: other ?? null,
          };
        })
        .sort((a, b) => +new Date(b.lastMessageAt) - +new Date(a.lastMessageAt));
    },
  });

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("conversation-list")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        void refetch();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, refetch]);

  const rows = (data ?? []).filter((r) =>
    query.trim()
      ? (r.other?.full_name ?? "").toLowerCase().includes(query.trim().toLowerCase())
      : true,
  );

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            <span className="text-gradient-brand">Messages</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {(data ?? []).filter((r) => r.unread).length
              ? `${(data ?? []).filter((r) => r.unread).length} unread`
              : "All caught up"}
          </p>
        </div>
      </div>
      <div className="glass-panel relative mt-5 rounded-full">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search conversations"
          className="h-12 rounded-full border-0 bg-transparent pl-11"
        />
      </div>

      {isLoading ? (
        <div className="mt-6 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-3xl" />
          ))}
        </div>
      ) : rows.length ? (
        <ul className="mt-6 space-y-2.5">
          {rows.map((row, i) => (
            <ConversationRow key={row.id} row={row} delay={i * 40} />
          ))}
        </ul>
      ) : (
        <EmptyState title="Your conversations will appear here." />
      )}
    </div>
  );
}

function ConversationRow({ row, delay }: { row: Row; delay: number }) {
  const avatar = useSignedUrl("profile-photos", row.other?.primary_photo_url ?? null);
  return (
    <li className="animate-rise" style={{ animationDelay: `${delay}ms` }}>
      <Link
        to="/messages/$conversationId"
        params={{ conversationId: row.id }}
        className="surface-card grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 rounded-3xl p-3.5 transition-transform hover:-translate-y-0.5 active:scale-[0.99]"
      >
        <div className={row.unread ? "ring-gradient rounded-full" : "rounded-full p-[2px]"}>
          <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-sm font-bold">
            {avatar ? (
              <img src={avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              initials(row.other?.full_name)
            )}
          </div>
        </div>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold">
            {row.isSupport ? "Navos Support" : (row.other?.full_name ?? "Navos user")}
          </p>
          <p className={`mt-0.5 truncate text-sm ${row.unread ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
            {row.preview}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="text-[11px] text-muted-foreground">{timeAgo(row.lastMessageAt)}</span>
          {row.unread && (
            <span className="rounded-full bg-gradient-brand px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
              New
            </span>
          )}
        </div>
      </Link>
    </li>
  );
}
