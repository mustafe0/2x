import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Ban,
  Flag,
  ImagePlus,
  Loader2,
  Mic,
  Send,
  Square,
  Trash2,
} from "lucide-react";
import { ReportDialog } from "@/components/app/ReportDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { getSignedUrl, removeMedia, uploadMedia, validateFile } from "@/lib/media";
import { blockUser } from "@/lib/social";
import { friendlyError, initials } from "@/lib/tayo";

export const Route = createFileRoute("/_authenticated/messages/$conversationId")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { title: "Conversation — Navos" },
      { name: "description", content: "Your private conversation on Navos." },
      { property: "og:title", content: "Conversation — Navos" },
      { property: "og:description", content: "Your private conversation on Navos." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Thread,
});

type Message = {
  id: string;
  sender_id: string;
  message_type: "text" | "image" | "video" | "audio";
  content: string | null;
  media_url: string | null;
  is_support: boolean;
  created_at: string;
  read_at: string | null;
  deleted_at: string | null;
};

function Thread() {
  const { conversationId } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState(false);

  const { data: header, isLoading } = useQuery({
    queryKey: ["conversation-header", conversationId, user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data: member } = await supabase
        .from("conversation_members")
        .select("conversation_id")
        .eq("conversation_id", conversationId)
        .eq("user_id", user!.id)
        .maybeSingle();
      if (!member) throw new Error("not-a-member");

      const { data: other } = await supabase
        .from("conversation_members")
        .select("user_id, profiles(id, full_name, primary_photo_url, last_active)")
        .eq("conversation_id", conversationId)
        .neq("user_id", user!.id)
        .maybeSingle();
      const profile = other?.profiles as unknown as {
        id: string;
        full_name: string;
        primary_photo_url: string | null;
        last_active: string;
      } | null;
      const avatar = await getSignedUrl("profile-photos", profile?.primary_photo_url ?? null);
      return { profile, avatar };
    },
  });

  const loadMessages = async () => {
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .limit(300);
    setMessages((data ?? []) as Message[]);
  };

  useEffect(() => {
    if (!user) return;
    void loadMessages();
    void supabase
      .from("conversation_members")
      .update({ last_read_at: new Date().toISOString() })
      .eq("conversation_id", conversationId)
      .eq("user_id", user.id);
    void supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("conversation_id", conversationId)
      .neq("sender_id", user.id)
      .is("read_at", null);

    const channel = supabase
      .channel(`conversation-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => void loadMessages(),
      )
      .on("broadcast", { event: "typing" }, (payload) => {
        if ((payload["payload"] as { userId?: string })?.userId === user.id) return;
        setOtherTyping(true);
        window.setTimeout(() => setOtherTyping(false), 2500);
      })
      .subscribe();
    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, otherTyping]);

  async function send(input: {
    type: "text" | "image" | "video" | "audio";
    content?: string;
    path?: string;
  }) {
    if (!user) return;
    const { error } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: user.id,
      message_type: input.type,
      content: input.content ?? null,
      media_url: input.path ?? null,
    });
    if (error) throw error;
    await supabase
      .from("conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", conversationId);
    await loadMessages();
  }

  async function sendText(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const value = text.trim().slice(0, 4000);
    setText("");
    try {
      await send({ type: "text", content: value });
    } catch (error) {
      toast.error(friendlyError(error));
    }
  }

  async function sendFile(file: File | undefined) {
    if (!file || !user) return;
    const problem = validateFile(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setBusy(true);
    try {
      const { path, kind } = await uploadMedia("message-media", user.id, file);
      await send({ type: kind, path });
    } catch {
      toast.error("Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleRecording() {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const file = new File([blob], "voice.webm", { type: blob.type });
        await sendFile(file);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      toast.error("We couldn't use your microphone. Check your browser permissions.");
    }
  }

  async function deleteMessage(id: string, path: string | null) {
    try {
      const { error } = await supabase
        .from("messages")
        .update({ deleted_at: new Date().toISOString(), content: null, media_url: null })
        .eq("id", id);
      if (error) throw error;
      if (path) void removeMedia("message-media", path);
      await loadMessages();
    } catch (error) {
      toast.error(friendlyError(error));
    }
  }

  async function block() {
    if (!user || !header?.profile) return;
    try {
      await blockUser(user.id, header.profile.id);
      toast.success("You've blocked this person.");
      void navigate({ to: "/messages" });
    } catch (error) {
      toast.error(friendlyError(error));
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-3 p-4">
        <Skeleton className="h-14 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!header?.profile && !messages.length) {
    return (
      <div className="mx-auto w-full max-w-2xl p-6 text-center">
        <p className="text-sm text-muted-foreground">This profile is no longer available.</p>
        <Link to="/messages" className="mt-4 inline-block text-sm underline">
          Back to messages
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-[calc(100svh-var(--mobile-header-height)-var(--mobile-nav-height))] w-full max-w-2xl flex-col md:h-screen">
      <header className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border px-3 py-3">
        <Link to="/messages" aria-label="Back" className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-xs font-bold">
          {header?.avatar ? (
            <img src={header.avatar} alt="" className="h-full w-full object-cover" />
          ) : (
            initials(header?.profile?.full_name)
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {header?.profile?.full_name ?? "Navos user"}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {otherTyping ? "typing…" : "Tap to keep chatting"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            aria-label="Report"
            className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground"
          >
            <Flag className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void block()}
            aria-label="Block"
            className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground"
          >
            <Ban className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
        {messages.map((m) => (
          <Bubble
            key={m.id}
            message={m}
            mine={m.sender_id === user?.id}
            onDelete={() => void deleteMessage(m.id, m.media_url)}
          />
        ))}
        {otherTyping && <p className="text-xs text-muted-foreground">typing…</p>}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={sendText}
        className="safe-bottom grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-2 border-t border-border px-3 py-3"
      >
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Send photo or video"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => void toggleRecording()}
          aria-label={recording ? "Stop recording" : "Record voice message"}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${
            recording ? "bg-destructive text-primary-foreground" : "bg-secondary text-muted-foreground"
          }`}
        >
          {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <Input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            channelRef.current?.send({
              type: "broadcast",
              event: "typing",
              payload: { userId: user?.id },
            });
          }}
          maxLength={4000}
          placeholder="Write a message"
          className="rounded-full"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send"
          className="shrink-0 rounded-full bg-gradient-brand text-primary-foreground"
        >
          <Send className="h-4 w-4" />
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={(e) => {
            void sendFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </form>

      {header?.profile && (
        <ReportDialog
          open={reportOpen}
          onOpenChange={setReportOpen}
          targetType="user"
          targetId={header.profile.id}
        />
      )}
    </div>
  );
}

function Bubble({
  message,
  mine,
  onDelete,
}: {
  message: Message;
  mine: boolean;
  onDelete: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    if (message.media_url) {
      void getSignedUrl("message-media", message.media_url).then((u) => {
        if (active) setUrl(u);
      });
    }
    return () => {
      active = false;
    };
  }, [message.media_url]);

  const time = new Date(message.created_at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (message.deleted_at) {
    return (
      <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
        <p className="rounded-2xl bg-secondary px-3 py-2 text-xs italic text-muted-foreground">
          Message deleted
        </p>
      </div>
    );
  }

  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[78%]">
        {message.is_support && (
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            Navos team
          </p>
        )}
        <div
          className={`overflow-hidden rounded-3xl ${
            mine ? "bg-gradient-brand text-primary-foreground" : "bg-secondary text-foreground"
          }`}
        >
          {message.message_type === "text" && (
            <p className="whitespace-pre-wrap break-words px-4 py-2.5 text-sm">{message.content}</p>
          )}
          {message.message_type === "image" &&
            (url ? <img src={url} alt="" className="max-h-80 w-full object-cover" /> : <Skeleton className="h-48 w-48" />)}
          {message.message_type === "video" &&
            (url ? <video src={url} controls className="max-h-80 w-full" /> : <Skeleton className="h-48 w-48" />)}
          {message.message_type === "audio" &&
            (url ? <audio src={url} controls className="w-64 p-2" /> : <Skeleton className="h-12 w-56" />)}
        </div>
        <div className="mt-1 flex items-center justify-end gap-2">
          <span className="text-[10px] text-muted-foreground">
            {time}
            {mine && message.read_at ? " · Read" : ""}
          </span>
          {mine && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Delete message"
              className="text-muted-foreground"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
