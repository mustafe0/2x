import { supabase } from "@/integrations/supabase/client";

export async function likeProfile(me: string, target: string, isPass = false) {
  if (me === target) throw new Error("self");
  if (!isPass) {
    // Changing your mind on someone you passed: replace the pass with a like
    // so the mutual-match check runs again.
    const { error: delError } = await supabase
      .from("likes")
      .delete()
      .eq("liker_id", me)
      .eq("liked_id", target)
      .eq("is_pass", true);
    if (delError) throw delError;
  }
  const { error } = await supabase
    .from("likes")
    .upsert(
      { liker_id: me, liked_id: target, is_pass: isPass },
      { onConflict: "liker_id,liked_id", ignoreDuplicates: true },
    );
  if (error) throw error;

  if (isPass) return { matched: false };

  const { data: match } = await supabase
    .from("matches")
    .select("id")
    .or(
      `and(user_a.eq.${me < target ? me : target},user_b.eq.${me < target ? target : me})`,
    )
    .maybeSingle();

  return { matched: Boolean(match) };
}

/** Finds an existing 1:1 conversation with the other user, or creates one. */
export async function openConversation(_me: string, other: string) {
  const { data, error } = await (supabase.rpc as any)("start_conversation", { _other: other });
  if (error) throw error;
  return data as string;
}

export async function reportTarget(input: {
  reporterId: string;
  targetType: "user" | "post" | "message" | "comment";
  targetId: string;
  reason: string;
  details?: string;
}) {
  const { error } = await supabase.from("reports").insert({
    reporter_id: input.reporterId,
    target_type: input.targetType,
    target_id: input.targetId,
    reason: input.reason,
    details: input.details?.slice(0, 1000) ?? null,
  });
  if (error) throw error;
}

export async function blockUser(me: string, target: string) {
  const { error } = await supabase
    .from("blocks")
    .upsert({ blocker_id: me, blocked_id: target }, { onConflict: "blocker_id,blocked_id" });
  if (error) throw error;
}

export async function unblockUser(me: string, target: string) {
  const { error } = await supabase
    .from("blocks")
    .delete()
    .eq("blocker_id", me)
    .eq("blocked_id", target);
  if (error) throw error;
}
