export function calcAge(dob: string | null | undefined) {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age;
}

export function isAdult(dob: string) {
  const age = calcAge(dob);
  return age !== null && age >= 18 && age <= 120;
}

/** Approximate, user-safe place label — never coordinates. */
export function locationLabel(p: {
  city?: string | null;
  region?: string | null;
  country?: string | null;
}) {
  const parts: string[] = [];
  for (const v of [p.city, p.region, p.country]) {
    const t = v?.trim();
    if (t && !parts.some((x) => x.toLowerCase() === t.toLowerCase())) parts.push(t);
  }
  return parts[0] ?? "Location unknown";
}

export function initials(name: string | null | undefined) {
  if (!name) return "N";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n.charAt(0).toUpperCase())
    .join("");
}

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function friendlyError(error: unknown) {
  // Supabase errors are plain objects with a message, not Error instances.
  const message =
    error instanceof Error
      ? error.message
      : error && typeof error === "object" && "message" in error
        ? String((error as { message: unknown }).message ?? "")
        : String(error ?? "");
  if (/\bblocked\b|is_blocked_pair/i.test(message))
    return "You can't interact with this person.";
  if (/account unavailable/i.test(message)) return "This account isn't available right now.";
  if (/invalid login credentials/i.test(message)) return "That email or password isn't right.";
  if (/already registered|already exists/i.test(message))
    return "An account with that email already exists.";
  if (/email not confirmed/i.test(message))
    return "Please confirm your email address first — check your inbox.";
  if (/rate limit|too many/i.test(message)) return "Too many attempts. Please try again shortly.";
  if (/row-level security|permission/i.test(message))
    return "You don't have permission to do that.";
  if (/network|fetch/i.test(message)) return "Connection problem. Please try again.";
  return "Something went wrong. Please try again.";
}

export const REPORT_REASONS = [
  "Harassment",
  "Spam",
  "Fake profile",
  "Inappropriate content",
  "Scam or fraud",
  "Threats",
  "Other",
] as const;
