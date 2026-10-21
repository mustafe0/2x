import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Flag,
  Heart,
  ImagePlus,
  Loader2,
  MessageSquare,
  Send,
  Share2,
  Trash2,
} from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { ReportDialog } from "@/components/app/ReportDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useSignedUrl, uploadMedia, validateFile, detectMediaKind, removeMedia } from "@/lib/media";
import { friendlyError, initials, timeAgo } from "@/lib/tayo";

export const Route = createFileRoute("/_authenticated/feed")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { title: "Feed — Navos" },
      { name: "description", content: "Share photos, videos and thoughts with the Navos community." },
      { property: "og:title", content: "Feed — Navos" },
      { property: "og:description", content: "Share photos, videos and thoughts on Navos." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FeedPage,
});

const PAGE = 8;

type PostRow = {
  id: string;
  user_id: string;
  content: string | null;
  media_url: string | null;
  media_type: "text" | "image" | "video" | "audio";
  created_at: string;
  profiles: { full_name: string; primary_photo_url: string | null } | null;
  post_likes: { user_id: string }[];
  comments: { count: number }[];
};

function FeedPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["feed"],
    initialPageParam: 0,
    enabled: Boolean(user),
    queryFn: async ({ pageParam }) => {
      const { data: rows, error } = await supabase
        .from("posts")
        .select(
          "id, user_id, content, media_url, media_type, created_at, profiles(full_name, primary_photo_url), post_likes(user_id), comments(count)",
        )
        .eq("is_hidden", false)
        .order("created_at", { ascending: false })
        .range(pageParam, pageParam + PAGE - 1);
      if (error) throw error;
      return { rows: (rows ?? []) as unknown as PostRow[], next: pageParam + PAGE };
    },
    getNextPageParam: (last) => (last.rows.length === PAGE ? last.next : undefined),
  });

  const sentinel = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) void fetchNextPage();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const posts = data?.pages.flatMap((p) => p.rows) ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["feed"] });

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-5">
      <h1 className="text-2xl font-bold">Feed</h1>
      <Composer onPosted={refresh} />

      {isLoading ? (
        <div className="mt-5 space-y-4">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-72 w-full rounded-3xl" />
          ))}
        </div>
      ) : posts.length ? (
        <div className="mt-5 space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} onChanged={refresh} />
          ))}
          <div ref={sentinel} className="h-10" />
          {isFetchingNextPage && (
            <div className="flex justify-center py-3">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
      ) : (
        <EmptyState title="Your feed is waiting for something new." />
      )}
    </div>
  );
}

function Composer({ onPosted }: { onPosted: () => void }) {
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  async function submit() {
    if (!user) return;
    if (!content.trim() && !file) {
      toast.error("Write something or add a photo first.");
      return;
    }
    setBusy(true);
    let uploadedPath: string | null = null;
    try {
      let mediaType: "text" | "image" | "video" | "audio" = "text";
      if (file) {
        const problem = validateFile(file);
        if (problem) throw new Error(problem);
        const { path, kind } = await uploadMedia("post-media", user.id, file);
        uploadedPath = path;
        mediaType = kind;
      }
      const { error } = await supabase.from("posts").insert({
        user_id: user.id,
        content: content.trim().slice(0, 2000) || null,
        media_url: uploadedPath,
        media_type: mediaType,
      });
      if (error) throw error;
      setContent("");
      setFile(null);
      onPosted();
      toast.success("Posted!");
    } catch (error) {
      if (uploadedPath) void removeMedia("post-media", uploadedPath);
      toast.error(file ? "Upload failed. Please try again." : friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="surface-card mt-4 rounded-3xl p-4">
      <Textarea
        rows={3}
        maxLength={2000}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Share something with the community…"
        className="resize-none border-0 bg-transparent p-0 focus-visible:ring-0"
      />
      {file && (
        <p className="mt-2 truncate text-xs text-muted-foreground">
          {detectMediaKind(file) === "video" ? "Video" : "Photo"}: {file.name}
        </p>
      )}
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-fit items-center gap-2 rounded-full bg-secondary px-3 py-2 text-xs font-medium text-muted-foreground"
        >
          <ImagePlus className="h-4 w-4" /> Photo or video
        </button>
        <Button
          size="sm"
          disabled={busy}
          onClick={() => void submit()}
          className="shrink-0 rounded-full bg-gradient-brand text-primary-foreground hover:opacity-90"
        >
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Post
        </Button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          if (f) {
            const problem = validateFile(f);
            if (problem) {
              toast.error(problem);
              return;
            }
          }
          setFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function PostCard({ post, onChanged }: { post: PostRow; onChanged: () => void }) {
  const { user } = useAuth();
  const media = useSignedUrl("post-media", post.media_url);
  const avatar = useSignedUrl("profile-photos", post.profiles?.primary_photo_url ?? null);
  const [reportOpen, setReportOpen] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const liked = post.post_likes.some((l) => l.user_id === user?.id);
  const likeCount = post.post_likes.length;
  const commentCount = post.comments?.[0]?.count ?? 0;
  const mine = post.user_id === user?.id;

  async function toggleLike() {
    if (!user) return;
    try {
      if (liked) {
        await supabase.from("post_likes").delete().eq("post_id", post.id).eq("user_id", user.id);
      } else {
        await supabase
          .from("post_likes")
          .upsert({ post_id: post.id, user_id: user.id }, { onConflict: "post_id,user_id" });
      }
      onChanged();
    } catch (error) {
      toast.error(friendlyError(error));
    }
  }

  async function remove() {
    try {
      const { error } = await supabase.from("posts").delete().eq("id", post.id);
      if (error) throw error;
      if (post.media_url) void removeMedia("post-media", post.media_url);
      toast.success("Post deleted.");
      onChanged();
    } catch (error) {
      toast.error(friendlyError(error));
    }
  }

  async function share() {
    const url = `${window.location.origin}/feed`;
    try {
      if (navigator.share) await navigator.share({ title: "Navos", url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied.");
      }
    } catch {
      /* dismissed */
    }
  }

  return (
    <article className="surface-card overflow-hidden rounded-3xl">
      <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-xs font-bold">
          {avatar ? (
            <img src={avatar} alt="" className="h-full w-full object-cover" />
          ) : (
            initials(post.profiles?.full_name)
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{post.profiles?.full_name ?? "Someone"}</p>
          <p className="text-xs text-muted-foreground">{timeAgo(post.created_at)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {mine ? (
            <button
              type="button"
              onClick={() => void remove()}
              aria-label="Delete post"
              className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              aria-label="Report post"
              className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground"
            >
              <Flag className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {post.content && <p className="px-4 pb-3 text-sm leading-relaxed">{post.content}</p>}

      {post.media_url && (
        <div className="bg-secondary">
          {post.media_type === "video" ? (
            media ? (
              <video src={media} controls preload="metadata" className="max-h-[70vh] w-full" />
            ) : (
              <Skeleton className="aspect-square w-full" />
            )
          ) : media ? (
            <img src={media} alt="" loading="lazy" className="max-h-[70vh] w-full object-cover" />
          ) : (
            <Skeleton className="aspect-square w-full" />
          )}
        </div>
      )}

      <footer className="flex items-center gap-1 p-2">
        <button
          type="button"
          onClick={() => void toggleLike()}
          className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-muted-foreground"
        >
          <Heart className={`h-4 w-4 ${liked ? "fill-current text-destructive" : ""}`} />
          {likeCount}
        </button>
        <button
          type="button"
          onClick={() => setShowComments((v) => !v)}
          className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-muted-foreground"
        >
          <MessageSquare className="h-4 w-4" /> {commentCount}
        </button>
        <button
          type="button"
          onClick={() => void share()}
          className="ml-auto flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-muted-foreground"
        >
          <Share2 className="h-4 w-4" /> Share
        </button>
      </footer>

      {showComments && <Comments postId={post.id} onChanged={onChanged} />}

      <ReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        targetType="post"
        targetId={post.id}
      />
    </article>
  );
}

function Comments({ postId, onChanged }: { postId: string; onChanged: () => void }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<
    { id: string; user_id: string; content: string; created_at: string; profiles: { full_name: string } | null }[]
  >([]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data } = await supabase
      .from("comments")
      .select("id, user_id, content, created_at, profiles(full_name)")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    setRows((data ?? []) as never);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  async function add() {
    if (!user || !value.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase
        .from("comments")
        .insert({ post_id: postId, user_id: user.id, content: value.trim().slice(0, 1000) });
      if (error) throw error;
      setValue("");
      await load();
      onChanged();
    } catch (error) {
      toast.error(friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-t border-border px-4 py-3">
      <div className="space-y-3">
        {rows.map((c) => (
          <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{c.profiles?.full_name ?? "Someone"}</p>
              <p className="break-words text-sm text-foreground/90">{c.content}</p>
            </div>
            <span className="shrink-0 text-[10px] text-muted-foreground">{timeAgo(c.created_at)}</span>
          </div>
        ))}
        {!rows.length && <p className="text-xs text-muted-foreground">No comments yet.</p>}
      </div>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Input
          value={value}
          maxLength={1000}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Add a comment"
          className="rounded-full"
        />
        <Button
          size="icon"
          disabled={busy}
          onClick={() => void add()}
          className="shrink-0 rounded-full bg-gradient-brand text-primary-foreground"
          aria-label="Send comment"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
