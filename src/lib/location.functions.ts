import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clientIp, lookupGeo } from "./geo.server";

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
    const geo = ip ? await lookupGeo(ip, request) : null;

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

    const now = new Date().toISOString();

    // 1) Public location labels on the user's own profile (RLS as the user).
    //    Done first so the visible location never depends on the admin logs.
    const { error: profileError } = await supabase
      .from("profiles")
      .update(
        geo
          ? { city: geo.city, region: geo.region, country: geo.country, last_active: now }
          : { last_active: now },
      )
      .eq("id", userId);
    if (profileError) console.error("recordLocation profile update failed", profileError.message);

    // 2) Admin-only technical records. Failures are logged, never shown to the user.
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: sessionError } = await supabaseAdmin.from("user_sessions").insert({
        user_id: userId,
        ip_address: ip,
        device_type: deviceType,
        operating_system: os,
      });
      if (sessionError) console.error("recordLocation session insert failed", sessionError.message);

      if (geo) {
        const { error: geoError } = await supabaseAdmin.from("ip_location_records").insert({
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
        if (geoError) console.error("recordLocation geo insert failed", geoError.message);
      }
    } catch (error) {
      console.error("recordLocation admin logging unavailable", error);
    }

    return {
      city: geo?.city ?? null,
      region: geo?.region ?? null,
      country: geo?.country ?? null,
    };
  });
