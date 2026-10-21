export type Geo = {
  ip: string;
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

const UA = "Mozilla/5.0 (compatible; NavosApp/1.0)";

const num = (v: unknown) => {
  const n = typeof v === "string" ? Number.parseFloat(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : v != null && typeof v === "number" ? String(v) : null);

async function getJson(url: string): Promise<any | null> {
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": UA },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

type Provider = (ip: string) => Promise<Partial<Geo> | null>;

const ipwho: Provider = async (ip) => {
  const j = await getJson(`https://ipwho.is/${encodeURIComponent(ip)}`);
  if (!j || j.success === false) return null;
  return {
    country: str(j.country),
    region: str(j.region),
    administrative_area: str(j.region_code) ?? str(j.region),
    city: str(j.city),
    isp: str(j.connection?.isp),
    asn: str(j.connection?.asn),
    organization: str(j.connection?.org),
    domain: str(j.connection?.domain),
    latitude: num(j.latitude),
    longitude: num(j.longitude),
    timezone: str(j.timezone?.id),
  };
};

const ipapi: Provider = async (ip) => {
  const j = await getJson(`https://ipapi.co/${encodeURIComponent(ip)}/json/`);
  if (!j || j.error) return null;
  return {
    country: str(j.country_name),
    region: str(j.region),
    administrative_area: str(j.region_code) ?? str(j.region),
    city: str(j.city),
    isp: str(j.org),
    asn: str(j.asn),
    organization: str(j.org),
    domain: null,
    latitude: num(j.latitude),
    longitude: num(j.longitude),
    timezone: str(j.timezone),
  };
};

const ipinfo: Provider = async (ip) => {
  const j = await getJson(`https://ipinfo.io/${encodeURIComponent(ip)}/json`);
  if (!j || j.bogon || j.error) return null;
  const [lat, lon] = typeof j.loc === "string" ? j.loc.split(",") : [];
  const org = str(j.org);
  const asMatch = org?.match(/^(AS\d+)\s+(.*)$/);
  return {
    country: str(j.country),
    region: str(j.region),
    administrative_area: str(j.region),
    city: str(j.city),
    isp: (asMatch ? asMatch[2] : org) ?? null,
    asn: asMatch?.[1] ?? null,
    organization: (asMatch ? asMatch[2] : org) ?? null,
    domain: null,
    latitude: num(lat),
    longitude: num(lon),
    timezone: str(j.timezone),
  };
};

const freeipapi: Provider = async (ip) => {
  const j = await getJson(`https://free.freeipapi.com/api/json/${encodeURIComponent(ip)}`);
  if (!j || !j.countryName) return null;
  return {
    country: str(j.countryName),
    region: str(j.regionName),
    administrative_area: str(j.regionName),
    city: str(j.cityName),
    isp: null,
    asn: null,
    organization: null,
    domain: null,
    latitude: num(j.latitude),
    longitude: num(j.longitude),
    timezone: Array.isArray(j.timeZones) ? str(j.timeZones[0]) : str(j.timeZone),
  };
};

/** Location the hosting edge already attached to the request (Cloudflare / Vercel). */
export function edgeGeo(request: Request): Partial<Geo> {
  const cf = (request as unknown as { cf?: Record<string, unknown> }).cf ?? {};
  const h = request.headers;
  const dec = (v: string | null) => {
    if (!v) return null;
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  return {
    country: str(cf["country"]) ?? dec(h.get("x-vercel-ip-country")) ?? dec(h.get("cf-ipcountry")),
    region: str(cf["region"]) ?? dec(h.get("x-vercel-ip-country-region")),
    administrative_area: str(cf["regionCode"]) ?? dec(h.get("x-vercel-ip-country-region")),
    city: str(cf["city"]) ?? dec(h.get("x-vercel-ip-city")),
    isp: str(cf["asOrganization"]),
    asn: cf["asn"] != null ? `AS${cf["asn"]}` : null,
    organization: str(cf["asOrganization"]),
    latitude: num(cf["latitude"]) ?? num(h.get("x-vercel-ip-latitude")),
    longitude: num(cf["longitude"]) ?? num(h.get("x-vercel-ip-longitude")),
    timezone: str(cf["timezone"]) ?? dec(h.get("x-vercel-ip-timezone")),
  };
}

const KEYS = [
  "country",
  "region",
  "administrative_area",
  "city",
  "isp",
  "asn",
  "organization",
  "domain",
  "latitude",
  "longitude",
  "timezone",
] as const;

/**
 * Tries several IP geolocation providers in order and fills any gaps from
 * the hosting edge. Result is approximate (IP-based), never GPS.
 */
export async function lookupGeo(ip: string, request: Request): Promise<Geo | null> {
  const geo: Geo = {
    ip,
    country: null,
    region: null,
    administrative_area: null,
    city: null,
    isp: null,
    asn: null,
    organization: null,
    domain: null,
    latitude: null,
    longitude: null,
    timezone: null,
  };
  const merge = (src: Partial<Geo> | null) => {
    if (!src) return;
    for (const k of KEYS) {
      if (geo[k] == null && src[k] != null) (geo as any)[k] = src[k];
    }
  };

  for (const provider of [ipwho, ipapi, ipinfo, freeipapi]) {
    merge(await provider(ip));
    if (geo.city && geo.country && geo.isp && geo.latitude != null) break;
  }
  merge(edgeGeo(request));

  return geo.country || geo.city ? geo : null;
}

export function clientIp(headers: Headers) {
  const candidates = [
    headers.get("cf-connecting-ip"),
    headers.get("x-real-ip"),
    headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim(),
    headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
  ];
  return candidates.find((v) => v && v.length > 2) ?? null;
}
