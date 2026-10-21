import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImagePlus, Loader2, MapPin, Settings, ShieldCheck, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { getSignedUrl, removeMedia, uploadMedia, useSignedUrl, validateFile } from "@/lib/media";
import { calcAge, friendlyError, locationLabel, timeAgo } from "@/lib/tayo";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { title: "Your profile — Navos" },
      { name: "description", content: "Manage your Navos photos, bio and posts." },
      { property: "og:title", content: "Your profile — Navos" },
      { property: "og:description", content: "Manage your Navos profile." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, profile, refresh } = useAuth();
  const primary = useSignedUrl("profile-photos", profile?.primary_photo_url);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(profile?.full_name ?? "");
    setBio(profile?.bio ?? "");
  }, [profile?.full_name, profile?.bio]);

  const photos = useQuery({
    queryKey: ["my-photos", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data } = await supabase
        .from("profile_photos")
        .select("id, url, position, is_primary")
        .eq("user_id", user!.id)
        .order("position", { ascending: true });
      return Promise.all(
        (data ?? []).map(async (p) => ({ ...p, signed: await getSignedUrl("profile-photos", p.url) })),
      );
    },
  });

  const posts = useQuery({
    queryKey: ["my-posts", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data } = await supabase
        .from("posts")
        .select("id, content, media_url, media_type, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(30);
      return Promise.all(
        (data ?? []).map(async (p) => ({
          ...p,
          signed: p.media_url ? await getSignedUrl("post-media", p.media_url) : null,
        })),
      );
    },
  });

  async function save() {
    if (!user) return;
    if (name.trim().length < 2) {
      toast.error("Please enter your name.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: name.trim().slice(0, 80), bio: bio.trim().slice(0, 500) })
        .eq("id", user.id);
      if (error) throw error;
      await refresh();
      setEditing(false);
      toast.success("Profile updated.");
    } catch (error) {
      toast.error(friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  async function addPhoto(file: File | undefined) {
    if (!file || !user) return;
    const problem = validateFile(file);
    if (problem || !file.type.startsWith("image/")) {
      toast.error(problem ?? "Please choose an image.");
      return;
    }
    const count = photos.data?.length ?? 0;
    if (count >= 5) {
      toast.error("You can keep up to 5 photos.");
      return;
    }
    setBusy(true);
    try {
      const { path } = await uploadMedia("profile-photos", user.id, file);
      const { error } = await supabase
        .from("profile_photos")
        .insert({ user_id: user.id, url: path, position: count, is_primary: false });
      if (error) throw error;
      await photos.refetch();
    } catch {
      toast.error("Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function deletePhoto(id: string, path: string, isPrimary: boolean) {
    if (isPrimary) {
      toast.error("Your verified photo can't be removed.");
      return;
    }
    try {
      const { error } = await supabase.from("profile_photos").delete().eq("id", id);
      if (error) throw error;
      void removeMedia("profile-photos", path);
      await photos.refetch();
    } catch (error) {
      toast.error(friendlyError(error));
    }
  }

  async function deletePost(id: string, path: string | null) {
    try {
      const { error } = await supabase.from("posts").delete().eq("id", id);
      if (error) throw error;
      if (path) void removeMedia("post-media", path);
      await posts.refetch();
      toast.success("Post deleted.");
    } catch (error) {
      toast.error(friendlyError(error));
    }
  }

  const age = calcAge(profile?.date_of_birth);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-2xl font-bold">Your profile</h1>
        <Button asChild variant="secondary" size="sm" className="shrink-0 rounded-full">
          <Link to="/settings">
            <Settings className="mr-2 h-4 w-4" /> Settings
          </Link>
        </Button>
      </div>

      <section className="surface-card mt-5 overflow-hidden rounded-3xl">
        <div className="relative aspect-[4/3] bg-secondary">
          {primary ? (
            <img src={primary} alt="" className="h-full w-full object-cover" />
          ) : (
            <Skeleton className="h-full w-full" />
          )}
        </div>
        <div className="p-4">
          {editing ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                <Textarea id="bio" rows={4} maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" className="rounded-full" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => void save()}
                  className="flex-1 rounded-full bg-gradient-brand text-primary-foreground hover:opacity-90"
                >
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <h2 className="truncate text-xl font-bold">
                  {profile?.full_name}
                  {age ? <span className="ml-2 font-medium text-muted-foreground">{age}</span> : null}
                </h2>
                {profile?.camera_verified && (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[10px] font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified
                  </span>
                )}
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{profile ? locationLabel(profile) : ""}</span>
                {profile?.gender && profile.gender !== "unspecified" && (
                  <span className="capitalize">· {profile.gender}</span>
                )}
              </p>
              {profile?.bio && <p className="mt-3 text-sm text-foreground/90">{profile.bio}</p>}
              <Button variant="secondary" className="mt-4 w-full rounded-full" onClick={() => setEditing(true)}>
                Edit profile
              </Button>
            </>
          )}
        </div>
      </section>

      <section className="mt-6">
        <h2 className="text-base font-semibold">Photos</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(photos.data ?? []).map((p) => (
            <div key={p.id} className="relative aspect-square overflow-hidden rounded-2xl bg-secondary">
              {p.signed ? (
                <img src={p.signed} alt="" className="h-full w-full object-cover" />
              ) : (
                <Skeleton className="h-full w-full" />
              )}
              {!p.is_primary && (
                <button
                  type="button"
                  onClick={() => void deletePhoto(p.id, p.url, p.is_primary)}
                  aria-label="Remove photo"
                  className="absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-background/80"
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-border text-muted-foreground"
          >
            <ImagePlus className="h-5 w-5" />
            <span className="text-[10px]">Add</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void addPhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </section>

      <section className="mt-6">
        <h2 className="text-base font-semibold">Your posts</h2>
        {posts.isLoading ? (
          <Skeleton className="mt-3 h-40 w-full rounded-3xl" />
        ) : posts.data?.length ? (
          <div className="mt-3 space-y-3">
            {posts.data.map((p) => (
              <article key={p.id} className="surface-card overflow-hidden rounded-3xl">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 p-4">
                  <div className="min-w-0">
                    {p.content && <p className="break-words text-sm">{p.content}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">{timeAgo(p.created_at)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deletePost(p.id, p.media_url)}
                    aria-label="Delete post"
                    className="shrink-0 text-muted-foreground"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {p.signed &&
                  (p.media_type === "video" ? (
                    <video src={p.signed} controls className="max-h-80 w-full" />
                  ) : (
                    <img src={p.signed} alt="" className="max-h-80 w-full object-cover" />
                  ))}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState title="Your feed is waiting for something new." />
        )}
      </section>
    </div>
  );
}
