import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Geo = {
  ip: string | null;
  country: string | null;
  region: string | null;
  administrative_area: string | null;
  city: string | null;
  isp: string | null;
  asn: string | null;
  organization: string | null;
  domain: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
};

function clientIp(headers: Headers) {
  const candidates = [
    headers.get("cf-connecting-ip"),
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
  ];
  return candidates.find((v) => v && v.length > 2) ?? null;
}

async function lookup(ip: string): Promise<Geo | null> {
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) return null;
    const j = (await res.json()) as any;
    if (j.success === false) return null;
    return {
      ip,
      country: j.country ?? null,
      region: j.region ?? null,
      administrative_area: j.region_code ?? j.region ?? null,
      city: j.city ?? null,
      isp: j.connection?.isp ?? null,
      asn: j.connection?.asn ? String(j.connection.asn) : null,
      organization: j.connection?.org ?? null,
      domain: j.connection?.domain ?? null,
      latitude: typeof j.latitude === "number" ? j.latitude : null,
      longitude: typeof j.longitude === "number" ? j.longitude : null,
      timezone: j.timezone?.id ?? null,
    };
  } catch {
    return null;
  }
}

/**
 * Records approximate, IP-derived location for the signed-in user.
 * Technical fields stay in ip_location_records (admin-only via RLS);
 * only the city/region/country labels are mirrored onto the public profile.
 * IP geolocation is approximate and is never treated as GPS.
 */
export const recordLocation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const request = getRequest();
    const ip = clientIp(request.headers);
    const geo = ip ? await lookup(ip) : null;

    const ua = request.headers.get("user-agent") ?? "";
    // Order matters: iPhone/iPad user agents also contain "Mac OS X".
    const deviceType = /ipad|tablet/i.test(ua)
      ? "tablet"
      : /iphone|ipod|android.*mobile|mobile/i.test(ua)
        ? "mobile"
        : /android/i.test(ua)
          ? "tablet"
          : "desktop";
    const os = /iphone|ipad|ipod/i.test(ua)
      ? "iOS"
      : /android/i.test(ua)
        ? "Android"
        : /windows/i.test(ua)
          ? "Windows"
          : /cros/i.test(ua)
            ? "ChromeOS"
            : /mac os|macintosh/i.test(ua)
              ? "macOS"
              : /linux/i.test(ua)
                ? "Linux"
                : null;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    await supabaseAdmin.from("user_sessions").insert({
      user_id: userId,
      ip_address: ip,
      device_type: deviceType,
      operating_system: os,
    });

    if (geo) {
      await supabaseAdmin.from("ip_location_records").insert({
        user_id: userId,
        ip_address: geo.ip,
        country: geo.country,
        region: geo.region,
        administrative_area: geo.administrative_area,
        city: geo.city,
        isp: geo.isp,
        asn: geo.asn,
        organization: geo.organization,
        domain: geo.domain,
        latitude: geo.latitude,
        longitude: geo.longitude,
        timezone: geo.timezone,
      });

      await supabase
        .from("profiles")
        .update({
          city: geo.city,
          region: geo.region,
          country: geo.country,
          last_active: new Date().toISOString(),
        })
        .eq("id", userId);
    } else {
      await supabase
        .from("profiles")
        .update({ last_active: new Date().toISOString() })
        .eq("id", userId);
    }

    return {
      city: geo?.city ?? null,
      region: geo?.region ?? null,
      country: geo?.country ?? null,
    };
  });
