import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/* ---------- helpers (server-only execution inside handlers) ---------- */

async function staffGate(ctx: { supabase: any; userId: string }, adminOnly = false) {
  const { data, error } = await ctx.supabase.rpc(adminOnly ? "has_role" : "is_staff", adminOnly
    ? { _user_id: ctx.userId, _role: "admin" }
    : { _user_id: ctx.userId });
  if (error || !data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function audit(db: any, adminId: string, action: string, targetType: string | null, targetId: string | null, reason?: string | null, metadata?: any) {
  await db.from("admin_audit_logs").insert({
    admin_id: adminId,
    action,
    target_type: targetType,
    target_id: targetId,
    reason: reason ?? null,
    metadata: metadata ?? null,
  });
}

async function emailMap(db: any) {
  const map = new Map<string, { email: string | null; confirmed: boolean; last_sign_in: string | null; banned_until: string | null }>();
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) break;
    for (const u of data.users) {
      map.set(u.id, {
        email: u.email ?? null,
        confirmed: Boolean(u.email_confirmed_at),
        last_sign_in: u.last_sign_in_at ?? null,
        banned_until: (u as any).banned_until ?? null,
      });
    }
    if (data.users.length < 1000) break;
  }
  return map;
}

async function sign(db: any, bucket: string, path: string | null) {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const { data } = await db.storage.from(bucket).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

const dayKey = (d: string | Date) => new Date(d).toISOString().slice(0, 10);

function series(rows: { created_at: string }[], days: number) {
  const out: Record<string, number> = {};
  for (let i = days - 1; i >= 0; i--) out[dayKey(new Date(Date.now() - i * 86400000))] = 0;
  for (const r of rows) {
    const k = dayKey(r.created_at);
    if (k in out) out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/* ---------- access check ---------- */

export const getAdminAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: roles } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    const r = (roles ?? []).map((x: any) => x.role as string);
    return { isStaff: r.includes("admin") || r.includes("moderator"), isAdmin: r.includes("admin") };
  });

/* ---------- dashboard ---------- */

export const getOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await staffGate(context);
    const now = Date.now();
    const since = (d: number) => new Date(now - d * 86400000).toISOString();
    const count = async (table: string, f?: (q: any) => any) => {
      let q = db.from(table).select("*", { count: "exact", head: true });
      if (f) q = f(q);
      const { count } = await q;
      return count ?? 0;
    };
    const startToday = new Date(); startToday.setUTCHours(0, 0, 0, 0);

    const [
      users, active, suspended, banned, deleted, matches, likes, posts, messages, openReports, activeBans, blocks,
      regToday, reg7, reg30, reg90, dau, wau, mau, online,
    ] = await Promise.all([
      count("profiles"),
      count("profiles", (q) => q.eq("status", "active")),
      count("profiles", (q) => q.eq("status", "suspended")),
      count("profiles", (q) => q.eq("status", "banned")),
      count("profiles", (q) => q.eq("status", "deleted")),
      count("matches"),
      count("likes", (q) => q.eq("is_pass", false)),
      count("posts"),
      count("messages"),
      count("reports", (q) => q.in("status", ["open", "under_review"])),
      count("bans", (q) => q.eq("is_active", true)),
      count("blocks"),
      count("profiles", (q) => q.gte("created_at", startToday.toISOString())),
      count("profiles", (q) => q.gte("created_at", since(7))),
      count("profiles", (q) => q.gte("created_at", since(30))),
      count("profiles", (q) => q.gte("created_at", since(90))),
      count("profiles", (q) => q.gte("last_active", since(1))),
      count("profiles", (q) => q.gte("last_active", since(7))),
      count("profiles", (q) => q.gte("last_active", since(30))),
      count("profiles", (q) => q.gte("last_active", new Date(now - 10 * 60000).toISOString())),
    ]);

    const s30 = since(30);
    const pull = async (t: string) => ((await db.from(t).select("created_at").gte("created_at", s30).limit(20000)).data ?? []);
    const [pu, pp, pm, pmt, pr, pb, pl] = await Promise.all([
      pull("profiles"), pull("posts"), pull("messages"), pull("matches"), pull("reports"), pull("bans"), pull("login_events"),
    ]);
    const S = { users: series(pu, 30), posts: series(pp, 30), messages: series(pm, 30), matches: series(pmt, 30), reports: series(pr, 30), bans: series(pb, 30), logins: series(pl, 30) };
    const chart = Object.keys(S.users).map((date) => ({
      date: date.slice(5),
      users: S.users[date], posts: S.posts[date], messages: S.messages[date], matches: S.matches[date],
      reports: S.reports[date], bans: S.bans[date], logins: S.logins[date],
    }));

    const { data: locs } = await db.from("profiles").select("city, country").neq("status", "deleted").limit(20000);
    const cityCount = new Map<string, number>();
    const countryCount = new Map<string, number>();
    for (const l of locs ?? []) {
      if (l.city) cityCount.set(l.city, (cityCount.get(l.city) ?? 0) + 1);
      if (l.country) countryCount.set(l.country, (countryCount.get(l.country) ?? 0) + 1);
    }
    const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, value]) => ({ name, value }));

    const { data: genders } = await db.from("profiles").select("gender").limit(20000);
    const g = { male: 0, female: 0, unspecified: 0 } as Record<string, number>;
    for (const x of genders ?? []) g[x.gender ?? "unspecified"] = (g[x.gender ?? "unspecified"] ?? 0) + 1;

    return {
      totals: { users, active, suspended, banned, deleted, matches, likes, posts, messages, openReports, activeBans, blocks, online },
      registrations: { today: regToday, d7: reg7, d30: reg30, d90: reg90 },
      activity: { dau, wau, mau },
      chart,
      topCities: top(cityCount),
      topCountries: top(countryCount),
      genders: Object.entries(g).map(([name, value]) => ({ name, value })),
    };
  });

/* ---------- users ---------- */

export const listUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ search: z.string().max(100).default(""), status: z.string().default("all") }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await staffGate(context);
    let q = db.from("profiles").select("id, full_name, gender, date_of_birth, city, region, country, status, camera_verified, onboarding_completed, primary_photo_url, last_active, created_at").order("created_at", { ascending: false }).limit(300);
    if (data.status !== "all") q = q.eq("status", data.status);
    const { data: rows } = await q;
    const emails = await emailMap(db);
    const ids = (rows ?? []).map((r: any) => r.id);
    const { data: ipRows } = ids.length
      ? await db.from("ip_location_records").select("user_id, ip_address, detected_at").in("user_id", ids).order("detected_at", { ascending: false }).limit(5000)
      : { data: [] };
    const lastIp = new Map<string, string>();
    for (const r of ipRows ?? []) if (!lastIp.has(r.user_id)) lastIp.set(r.user_id, r.ip_address);
    const { data: roleRows } = ids.length ? await db.from("user_roles").select("user_id, role").in("user_id", ids) : { data: [] };
    const roles = new Map<string, string[]>();
    for (const r of roleRows ?? []) roles.set(r.user_id, [...(roles.get(r.user_id) ?? []), r.role]);

    const s = data.search.trim().toLowerCase();
    const list = await Promise.all(
      (rows ?? []).map(async (r: any) => ({
        ...r,
        email: emails.get(r.id)?.email ?? null,
        email_confirmed: emails.get(r.id)?.confirmed ?? false,
        last_ip: lastIp.get(r.id) ?? null,
        roles: roles.get(r.id) ?? [],
        photo: await sign(db, "profile-photos", r.primary_photo_url),
      })),
    );
    return s
      ? list.filter((u) => [u.full_name, u.email, u.city, u.country, u.last_ip, u.id].some((v) => v?.toLowerCase().includes(s)))
      : list;
  });

export const getUserDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await staffGate(context);
    const id = data.id;
    const [{ data: profile }, { data: photos }, { data: locations }, { data: sessions }, { data: logins }, { data: bans }, { data: reportsAgainst }, { data: reportsBy }, { data: blocksBy }, { data: blocksOf }, { data: roles }, authUser] = await Promise.all([
      db.from("profiles").select("*").eq("id", id).maybeSingle(),
      db.from("profile_photos").select("*").eq("user_id", id).order("position"),
      db.from("ip_location_records").select("*").eq("user_id", id).order("detected_at", { ascending: false }).limit(50),
      db.from("user_sessions").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
      db.from("login_events").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
      db.from("bans").select("*").eq("user_id", id).order("created_at", { ascending: false }),
      db.from("reports").select("*").eq("target_id", id).order("created_at", { ascending: false }),
      db.from("reports").select("*").eq("reporter_id", id).order("created_at", { ascending: false }),
      db.from("blocks").select("blocked_id, created_at").eq("blocker_id", id),
      db.from("blocks").select("blocker_id, created_at").eq("blocked_id", id),
      db.from("user_roles").select("role").eq("user_id", id),
      db.auth.admin.getUserById(id),
    ]);
    const cnt = async (t: string, col: string) => (await db.from(t).select("*", { count: "exact", head: true }).eq(col, id)).count ?? 0;
    const [posts, messages, likesGiven, likesReceived, matchesA, matchesB] = await Promise.all([
      cnt("posts", "user_id"), cnt("messages", "sender_id"), cnt("likes", "liker_id"), cnt("likes", "liked_id"), cnt("matches", "user_a"), cnt("matches", "user_b"),
    ]);
    const au = authUser?.data?.user;
    await audit(db, context.userId, "view_user_intelligence", "user", id, null);
    return {
      profile,
      email: au?.email ?? null,
      email_confirmed: Boolean(au?.email_confirmed_at),
      last_sign_in: au?.last_sign_in_at ?? null,
      banned_until: (au as any)?.banned_until ?? null,
      photos: await Promise.all((photos ?? []).map(async (p: any) => ({ ...p, signed: await sign(db, "profile-photos", p.url) }))),
      primaryPhoto: await sign(db, "profile-photos", profile?.primary_photo_url ?? null),
      locations: locations ?? [],
      sessions: sessions ?? [],
      logins: logins ?? [],
      bans: bans ?? [],
      reportsAgainst: reportsAgainst ?? [],
      reportsBy: reportsBy ?? [],
      blocksBy: blocksBy ?? [],
      blocksOf: blocksOf ?? [],
      roles: (roles ?? []).map((r: any) => r.role),
      stats: { posts, messages, likesGiven, likesReceived, matches: matchesA + matchesB },
    };
  });

export const userAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      action: z.enum(["suspend", "unsuspend", "ban", "unban", "delete", "restore"]),
      reason: z.string().max(500).default(""),
      days: z.number().int().min(1).max(3650).optional(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await staffGate(context);
    if (data.id === context.userId) throw new Error("You cannot moderate your own account.");
    const { data: targetAdmin } = await db.from("user_roles").select("role").eq("user_id", data.id).eq("role", "admin");
    if (targetAdmin?.length) throw new Error("Admin accounts cannot be moderated here.");
    const reason = data.reason || "Violation of community guidelines";

    if (data.action === "suspend") {
      const expires = data.days ? new Date(Date.now() + data.days * 86400000).toISOString() : null;
      await db.from("profiles").update({ status: "suspended", suspension_reason: reason }).eq("id", data.id);
      await db.from("bans").insert({ user_id: data.id, reason, is_active: true, is_suspension: true, expires_at: expires, created_by: context.userId });
    } else if (data.action === "ban") {
      await db.from("profiles").update({ status: "banned", suspension_reason: reason }).eq("id", data.id);
      await db.from("bans").insert({ user_id: data.id, reason, is_active: true, is_suspension: false, created_by: context.userId });
      await db.auth.admin.updateUserById(data.id, { ban_duration: "876000h" });
    } else if (data.action === "delete") {
      await db.from("profiles").update({ status: "deleted", suspension_reason: reason }).eq("id", data.id);
      await db.auth.admin.updateUserById(data.id, { ban_duration: "876000h" });
      await db.from("posts").update({ is_hidden: true, moderation_reason: "Account deleted" }).eq("user_id", data.id);
    } else {
      await db.from("profiles").update({ status: "active", suspension_reason: null }).eq("id", data.id);
      await db.from("bans").update({ is_active: false }).eq("user_id", data.id).eq("is_active", true);
      await db.auth.admin.updateUserById(data.id, { ban_duration: "none" });
      if (data.action === "restore") {
        await db.from("posts").update({ is_hidden: false, moderation_reason: null }).eq("user_id", data.id).eq("moderation_reason", "Account deleted");
      }
    }
    await audit(db, context.userId, `user_${data.action}`, "user", data.id, reason, data.days ? { days: data.days } : null);
    return { ok: true };
  });

/* ---------- reports ---------- */

export const listReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ status: z.string().default("all") }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await staffGate(context);
    let q = db.from("reports").select("*").order("created_at", { ascending: false }).limit(300);
    if (data.status !== "all") q = q.eq("status", data.status);
    const { data: rows } = await q;
    const ids = [...new Set((rows ?? []).flatMap((r: any) => [r.reporter_id, r.target_type === "user" ? r.target_id : null]).filter(Boolean))];
    const { data: profs } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
    const names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    return (rows ?? []).map((r: any) => ({ ...r, reporter_name: names.get(r.reporter_id) ?? "User", target_name: r.target_type === "user" ? names.get(r.target_id) ?? null : null }));
  });

export const updateReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), status: z.enum(["open", "under_review", "resolved", "rejected"]), action_taken: z.string().max(500).default("") }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await staffGate(context);
    await db.from("reports").update({ status: data.status, action_taken: data.action_taken || null, reviewed_by: context.userId, reviewed_at: new Date().toISOString() }).eq("id", data.id);
    await audit(db, context.userId, `report_${data.status}`, "report", data.id, data.action_taken);
    return { ok: true };
  });

/* ---------- posts ---------- */

export const listPosts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ filter: z.enum(["all", "visible", "hidden"]).default("all") }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await staffGate(context);
    let q = db.from("posts").select("*").order("created_at", { ascending: false }).limit(200);
    if (data.filter === "hidden") q = q.eq("is_hidden", true);
    if (data.filter === "visible") q = q.eq("is_hidden", false);
    const { data: rows } = await q;
    const ids = [...new Set((rows ?? []).map((r: any) => r.user_id))];
    const { data: profs } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
    const names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    const postIds = (rows ?? []).map((r: any) => r.id);
    const { data: reps } = postIds.length ? await db.from("reports").select("target_id").eq("target_type", "post").in("target_id", postIds) : { data: [] };
    const repCount = new Map<string, number>();
    for (const r of reps ?? []) repCount.set(r.target_id, (repCount.get(r.target_id) ?? 0) + 1);
    return Promise.all((rows ?? []).map(async (r: any) => ({
      ...r,
      author: names.get(r.user_id) ?? "User",
      reports: repCount.get(r.id) ?? 0,
      media: await sign(db, "post-media", r.media_url),
    })));
  });

export const postAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), action: z.enum(["hide", "unhide", "delete"]), reason: z.string().max(500).default("") }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await staffGate(context);
    if (data.action === "delete") {
      const { data: post } = await db.from("posts").select("media_url, thumbnail_url").eq("id", data.id).maybeSingle();
      const paths = [post?.media_url, post?.thumbnail_url].filter((p: any) => p && !p.startsWith("http"));
      if (paths.length) await db.storage.from("post-media").remove(paths);
      await db.from("comments").delete().eq("post_id", data.id);
      await db.from("post_likes").delete().eq("post_id", data.id);
      await db.from("posts").delete().eq("id", data.id);
    } else {
      await db.from("posts").update({ is_hidden: data.action === "hide", moderation_reason: data.action === "hide" ? data.reason || "Hidden by moderator" : null }).eq("id", data.id);
    }
    await audit(db, context.userId, `post_${data.action}`, "post", data.id, data.reason);
    return { ok: true };
  });

/* ---------- bans / blocks ---------- */

export const listBans = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await staffGate(context);
    const { data: rows } = await db.from("bans").select("*").order("created_at", { ascending: false }).limit(300);
    const ids = [...new Set((rows ?? []).flatMap((r: any) => [r.user_id, r.created_by]).filter(Boolean))];
    const { data: profs } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
    const names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    return (rows ?? []).map((r: any) => ({ ...r, user_name: names.get(r.user_id) ?? "User", by_name: names.get(r.created_by) ?? "System" }));
  });

export const listBlocks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await staffGate(context);
    const { data: rows } = await db.from("blocks").select("*").order("created_at", { ascending: false }).limit(300);
    const ids = [...new Set((rows ?? []).flatMap((r: any) => [r.blocker_id, r.blocked_id]))];
    const { data: profs } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
    const names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    return (rows ?? []).map((r: any) => ({ ...r, blocker_name: names.get(r.blocker_id) ?? "User", blocked_name: names.get(r.blocked_id) ?? "User" }));
  });

export const removeBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await staffGate(context);
    await db.from("blocks").delete().eq("id", data.id);
    await audit(db, context.userId, "block_removed", "block", data.id, null);
    return { ok: true };
  });

/* ---------- locations / sessions / audit ---------- */

export const listLocations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ search: z.string().max(100).default("") }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await staffGate(context);
    const { data: rows } = await db.from("ip_location_records").select("*").order("detected_at", { ascending: false }).limit(500);
    const ids = [...new Set((rows ?? []).map((r: any) => r.user_id).filter(Boolean))];
    const { data: profs } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
    const names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    const list = (rows ?? []).map((r: any) => ({ ...r, user_name: names.get(r.user_id) ?? "User" }));
    const s = data.search.trim().toLowerCase();
    return s ? list.filter((r: any) => [r.user_name, r.ip_address, r.city, r.country, r.isp, r.asn, r.organization].some((v) => v?.toLowerCase?.().includes(s))) : list;
  });

export const listSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await staffGate(context);
    const { data: rows } = await db.from("user_sessions").select("*").order("created_at", { ascending: false }).limit(500);
    const ids = [...new Set((rows ?? []).map((r: any) => r.user_id))];
    const { data: profs } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
    const names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    return (rows ?? []).map((r: any) => ({ ...r, user_name: names.get(r.user_id) ?? "User" }));
  });

export const listAudit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await staffGate(context);
    const { data: rows } = await db.from("admin_audit_logs").select("*").order("created_at", { ascending: false }).limit(500);
    const ids = [...new Set((rows ?? []).flatMap((r: any) => [r.admin_id, r.target_type === "user" ? r.target_id : null]).filter(Boolean))];
    const { data: profs } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
    const names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    return (rows ?? []).map((r: any) => ({ ...r, admin_name: names.get(r.admin_id) ?? "Admin", target_name: names.get(r.target_id) ?? null }));
  });

/* ---------- staff accounts ---------- */

export const listStaff = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await staffGate(context);
    const { data: rows } = await db.from("user_roles").select("user_id, role, created_at").in("role", ["admin", "moderator"]);
    const ids = [...new Set((rows ?? []).map((r: any) => r.user_id))];
    const { data: profs } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
    const names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    const emails = await emailMap(db);
    return (rows ?? []).map((r: any) => ({ ...r, name: names.get(r.user_id) ?? "User", email: emails.get(r.user_id)?.email ?? null }));
  });

export const setStaffRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email: z.string().email().max(255), role: z.enum(["admin", "moderator"]), grant: z.boolean() }).parse(d))
  .handler(async ({ context, data }) => {
    const db = await staffGate(context, true);
    const emails = await emailMap(db);
    const target = [...emails.entries()].find(([, v]) => v.email?.toLowerCase() === data.email.toLowerCase())?.[0];
    if (!target) throw new Error("No user with that email.");
    if (target === context.userId && !data.grant) throw new Error("You cannot remove your own role.");
    if (data.grant) await db.from("user_roles").upsert({ user_id: target, role: data.role }, { onConflict: "user_id,role" });
    else await db.from("user_roles").delete().eq("user_id", target).eq("role", data.role);
    await audit(db, context.userId, data.grant ? "role_granted" : "role_revoked", "user", target, null, { role: data.role });
    return { ok: true };
  });
