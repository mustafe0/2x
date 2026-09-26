import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Activity, ArrowLeft, Ban, BarChart3, FileText, Flag, Globe, LayoutDashboard, Lock, Menu, MonitorSmartphone,
  ScrollText, Search, ShieldCheck, ShieldOff, UserX, Users,
} from "lucide-react";
import { History, Network, Smartphone } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { LogoWordmark } from "@/components/brand/Logo";
import { useAuth } from "@/lib/auth";
import { calcAge, timeAgo } from "@/lib/tayo";
import { cn } from "@/lib/utils";
import {
  getOverview, getUserDetail, listAudit, listBans, listBlocks, listLocations, listPosts, listReports, listSessions,
  listStaff, listUsers, postAction, removeBlock, setStaffRole, updateReport, userAction,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin Console — Tayto" },
      { name: "description", content: "Tayto staff console for moderation, users and analytics." },
      { property: "og:title", content: "Admin Console — Tayto" },
      { property: "og:description", content: "Tayto staff console." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const SECTIONS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: Users },
  { id: "reports", label: "Reports", icon: Flag },
  { id: "posts", label: "Posts", icon: FileText },
  { id: "bans", label: "Bans & Suspensions", icon: Ban },
  { id: "blocks", label: "Blocks", icon: ShieldOff },
  { id: "locations", label: "Locations & IP", icon: Globe },
  { id: "sessions", label: "Sessions & Devices", icon: MonitorSmartphone },
  { id: "audit", label: "Audit Logs", icon: ScrollText },
  { id: "staff", label: "Admin Accounts", icon: ShieldCheck },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString() : "—");

function AdminPage() {
  const { isStaff, isAdmin, loading } = useAuth();
  const [section, setSection] = useState<SectionId>("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  if (loading) return <div className="p-8"><Skeleton className="h-40 rounded-3xl" /></div>;
  if (!isStaff) return <Navigate to="/home" />;

  const nav = (
    <nav className="flex flex-col gap-1">
      {SECTIONS.filter((s) => s.id !== "staff" || isAdmin).map((s) => (
        <button
          key={s.id}
          onClick={() => { setSection(s.id); setMenuOpen(false); }}
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
            section === s.id ? "bg-gradient-brand text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
          )}
        >
          <s.icon className="h-4 w-4 shrink-0" /> <span className="truncate">{s.label}</span>
        </button>
      ))}
    </nav>
  );
  const current = SECTIONS.find((s) => s.id === section)!;

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card/70 p-4 lg:flex">
        <LogoWordmark className="px-2" />
        <p className="mb-6 mt-2 px-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Admin Console</p>
        <div className="flex-1 overflow-y-auto no-scrollbar">{nav}</div>
        <Link to="/home" className="mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to app
        </Link>
      </aside>

      <header className="safe-top sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-background/85 px-4 py-3 backdrop-blur lg:ml-64">
        <button className="lg:hidden" aria-label="Menu" onClick={() => setMenuOpen(true)}><Menu className="h-5 w-5" /></button>
        <current.icon className="hidden h-5 w-5 text-muted-foreground lg:block" />
        <h1 className="truncate text-lg font-bold">{current.label}</h1>
        <Badge variant="secondary" className="ml-auto">{isAdmin ? "Admin" : "Moderator"}</Badge>
      </header>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 p-4">
          <SheetHeader><SheetTitle><LogoWordmark /></SheetTitle></SheetHeader>
          <div className="mt-6">{nav}</div>
          <Link to="/home" className="mt-6 flex items-center gap-2 px-3 text-sm text-muted-foreground"><ArrowLeft className="h-4 w-4" /> Back to app</Link>
        </SheetContent>
      </Sheet>

      <main className="px-4 py-6 lg:ml-64 lg:px-8">
        {section === "dashboard" && <Dashboard />}
        {section === "users" && <UsersSection onOpen={setUserId} />}
        {section === "reports" && <ReportsSection onOpenUser={setUserId} />}
        {section === "posts" && <PostsSection />}
        {section === "bans" && <BansSection onOpenUser={setUserId} />}
        {section === "blocks" && <BlocksSection />}
        {section === "locations" && <LocationsSection onOpenUser={setUserId} />}
        {section === "sessions" && <SessionsSection onOpenUser={setUserId} />}
        {section === "audit" && <AuditSection />}
        {section === "staff" && isAdmin && <StaffSection />}
      </main>

      <UserDrawer id={userId} onClose={() => setUserId(null)} />
    </div>
  );
}

/* ---------------- shared ---------------- */

function Card({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("surface-card rounded-2xl p-4", className)}>
      {title && <h3 className="mb-3 text-sm font-semibold text-muted-foreground">{title}</h3>}
      {children}
    </section>
  );
}
function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "warn" | "bad" | "good" | undefined }) {
  return (
    <div className="surface-card rounded-2xl p-4">
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-bold", tone === "bad" && "text-destructive", tone === "good" && "text-gradient-brand")}>{value}</p>
    </div>
  );
}
function Loading() {
  return <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>;
}
function Empty({ text }: { text: string }) {
  return <p className="py-10 text-center text-sm text-muted-foreground">{text}</p>;
}
function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="surface-card overflow-x-auto rounded-2xl">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>{head.map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}
const Td = ({ children, className }: { children: React.ReactNode; className?: string }) => <td className={cn("px-4 py-3 align-middle", className)}>{children}</td>;

function StatusBadge({ status }: { status: string }) {
  const cls = status === "active" ? "bg-emerald-500/15 text-emerald-400" : status === "suspended" ? "bg-amber-500/15 text-amber-400" : "bg-destructive/15 text-destructive";
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium capitalize", cls)}>{status}</span>;
}

const errMsg = (e: unknown) => (e instanceof Error && e.message.length < 120 ? e.message : "Something went wrong. Please try again.");
const COLORS = ["var(--brand-green)", "var(--brand-blue)", "var(--brand-violet)", "var(--muted-foreground)"];
const tip = { contentStyle: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 } };

/* ---------------- dashboard ---------------- */

function Dashboard() {
  const fn = useServerFn(getOverview);
  const q = useQuery({ queryKey: ["admin", "overview"], queryFn: () => fn(), refetchInterval: 60000 });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty text="Something went wrong. Please try again." />;
  const { totals: t, registrations: r, activity: a, chart } = q.data;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Stat label="Total users" value={t.users} tone="good" />
        <Stat label="Active users" value={t.active} />
        <Stat label="Online now" value={t.online} />
        <Stat label="Suspended" value={t.suspended} tone="warn" />
        <Stat label="Banned" value={t.banned} tone="bad" />
        <Stat label="Deleted" value={t.deleted} />
        <Stat label="Matches" value={t.matches} />
        <Stat label="Likes" value={t.likes} />
        <Stat label="Posts" value={t.posts} />
        <Stat label="Messages" value={t.messages} />
        <Stat label="Open reports" value={t.openReports} tone={t.openReports ? "bad" : undefined} />
        <Stat label="Active bans" value={t.activeBans} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Registrations">
          <div className="grid grid-cols-4 gap-2 text-center">
            {[["Today", r.today], ["7 days", r.d7], ["30 days", r.d30], ["90 days", r.d90]].map(([l, v]) => (
              <div key={l as string}><p className="text-xl font-bold">{v}</p><p className="text-xs text-muted-foreground">{l}</p></div>
            ))}
          </div>
        </Card>
        <Card title="Active users">
          <div className="grid grid-cols-3 gap-2 text-center">
            {[["Daily", a.dau], ["Weekly", a.wau], ["Monthly", a.mau]].map(([l, v]) => (
              <div key={l as string}><p className="text-xl font-bold">{v}</p><p className="text-xs text-muted-foreground">{l}</p></div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="New users per day (30 days)">
          <div className="h-64"><ResponsiveContainer>
            <AreaChart data={chart}>
              <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--brand-blue)" stopOpacity={0.6} /><stop offset="100%" stopColor="var(--brand-blue)" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" fontSize={11} stroke="var(--muted-foreground)" />
              <YAxis allowDecimals={false} fontSize={11} stroke="var(--muted-foreground)" width={28} />
              <Tooltip {...tip} />
              <Area type="monotone" dataKey="users" stroke="var(--brand-blue)" fill="url(#g1)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer></div>
        </Card>
        <Card title="Activity per day">
          <div className="h-64"><ResponsiveContainer>
            <LineChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" fontSize={11} stroke="var(--muted-foreground)" />
              <YAxis allowDecimals={false} fontSize={11} stroke="var(--muted-foreground)" width={28} />
              <Tooltip {...tip} />
              <Line type="monotone" dataKey="messages" stroke="var(--brand-violet)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="posts" stroke="var(--brand-green)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="matches" stroke="var(--brand-blue)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer></div>
        </Card>
        <Card title="Reports & bans per day">
          <div className="h-56"><ResponsiveContainer>
            <BarChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" fontSize={11} stroke="var(--muted-foreground)" />
              <YAxis allowDecimals={false} fontSize={11} stroke="var(--muted-foreground)" width={28} />
              <Tooltip {...tip} />
              <Bar dataKey="reports" fill="var(--brand-violet)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="bans" fill="var(--destructive)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        </Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card title="Top cities">
            {q.data.topCities.length ? q.data.topCities.map((c) => (
              <div key={c.name} className="flex justify-between py-1 text-sm"><span className="truncate">{c.name}</span><span className="font-semibold">{c.value}</span></div>
            )) : <Empty text="No data yet." />}
          </Card>
          <Card title="Gender">
            <div className="h-44"><ResponsiveContainer>
              <PieChart><Pie data={q.data.genders} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70}>
                {q.data.genders.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie><Tooltip {...tip} /></PieChart>
            </ResponsiveContainer></div>
            <div className="flex justify-center gap-3 text-xs capitalize text-muted-foreground">
              {q.data.genders.map((g, i) => <span key={g.name} style={{ color: COLORS[i] }}>{g.name}: {g.value}</span>)}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------------- users ---------------- */

function UsersSection({ onOpen }: { onOpen: (id: string) => void }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const fn = useServerFn(listUsers);
  const q = useQuery({ queryKey: ["admin", "users", search, status], queryFn: () => fn({ data: { search, status } }) });
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, email, city, IP…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-1 overflow-x-auto no-scrollbar">
          {["all", "active", "suspended", "banned", "deleted"].map((s) => (
            <Button key={s} size="sm" variant={status === s ? "default" : "secondary"} className="rounded-full capitalize" onClick={() => setStatus(s)}>{s}</Button>
          ))}
        </div>
      </div>
      {q.isLoading ? <Loading /> : !q.data?.length ? <Empty text="No users found." /> : (
        <Table head={["User", "Email", "Status", "Location", "Last IP", "Last active", "Joined"]}>
          {q.data.map((u: any) => (
            <tr key={u.id} className="cursor-pointer hover:bg-secondary/40" onClick={() => onOpen(u.id)}>
              <Td>
                <div className="flex items-center gap-3">
                  {u.photo ? <img src={u.photo} alt="" className="h-9 w-9 rounded-full object-cover" /> : <div className="h-9 w-9 rounded-full bg-secondary" />}
                  <div className="min-w-0">
                    <p className="truncate font-medium">{u.full_name || "Unnamed"} {u.roles.includes("admin") && <Badge className="ml-1">admin</Badge>}{u.roles.includes("moderator") && <Badge variant="secondary" className="ml-1">mod</Badge>}</p>
                    <p className="text-xs capitalize text-muted-foreground">{u.gender ?? "—"} · {calcAge(u.date_of_birth) ?? "—"}</p>
                  </div>
                </div>
              </Td>
              <Td className="max-w-[200px] truncate text-muted-foreground">{u.email}</Td>
              <Td><StatusBadge status={u.status} /></Td>
              <Td>{[u.city, u.country].filter(Boolean).join(", ") || "—"}</Td>
              <Td className="font-mono text-xs">{u.last_ip ?? "—"}</Td>
              <Td className="text-muted-foreground">{timeAgo(u.last_active)}</Td>
              <Td className="text-muted-foreground">{new Date(u.created_at).toLocaleDateString()}</Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("truncate text-sm", mono && "font-mono text-xs")}>{value ?? "—"}</p>
    </div>
  );
}

function InfoCard({ icon: Icon, title, subtitle, children }: { icon: React.ComponentType<{ className?: string }>; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 text-primary" />
        <h3 className="text-lg font-bold">{title}</h3>
      </div>
      {subtitle && <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Row({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 py-3 last:border-0">
      <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 truncate text-right text-sm font-medium", mono && "font-mono tracking-wide")}>{value ?? "—"}</span>
    </div>
  );
}

function UserDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const detailFn = useServerFn(getUserDetail);
  const actionFn = useServerFn(userAction);
  const [reason, setReason] = useState("");
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["admin", "user", id], enabled: Boolean(id), queryFn: () => detailFn({ data: { id: id! } }) });
  const d = q.data;
  const loc = d?.locations[0];
  const sess = d?.sessions[0];

  async function act(action: "suspend" | "unsuspend" | "ban" | "unban" | "delete" | "restore") {
    if (!id) return;
    if ((action === "ban" || action === "delete") && !confirm(`Confirm ${action} this user?`)) return;
    setBusy(true);
    try {
      await actionFn({ data: { id, action, reason, days: action === "suspend" ? days : undefined } });
      toast.success("Action applied.");
      setReason("");
      await qc.invalidateQueries({ queryKey: ["admin"] });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={Boolean(id)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader><SheetTitle>User intelligence</SheetTitle></SheetHeader>
        {q.isLoading || !d ? <div className="mt-6"><Loading /></div> : !d.profile ? <Empty text="This profile is no longer available." /> : (
          <div className="mt-4 space-y-5">
            <div className="flex items-center gap-4">
              {d.primaryPhoto ? <img src={d.primaryPhoto} alt="" className="h-20 w-20 rounded-2xl object-cover" /> : <div className="h-20 w-20 rounded-2xl bg-secondary" />}
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">{d.profile.full_name || "Unnamed"}</p>
                <p className="truncate text-sm text-muted-foreground">{d.email}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  <StatusBadge status={d.profile.status} />
                  {d.profile.camera_verified && <Badge variant="secondary">Camera verified</Badge>}
                  {d.email_confirmed ? <Badge variant="secondary">Email verified</Badge> : <Badge variant="outline">Email unverified</Badge>}
                  {d.roles.filter((r: string) => r !== "user").map((r: string) => <Badge key={r}>{r}</Badge>)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2 text-center">
              {Object.entries(d.stats).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-secondary/50 p-2"><p className="font-bold">{v as number}</p><p className="text-[10px] capitalize text-muted-foreground">{k.replace(/([A-Z])/g, " $1")}</p></div>
              ))}
            </div>

            <Card title="Moderation actions">
              <Textarea placeholder="Reason (shown to user for suspensions, logged in audit)" value={reason} onChange={(e) => setReason(e.target.value)} className="mb-3" />
              <div className="flex flex-wrap items-center gap-2">
                {d.profile.status === "active" ? (
                  <>
                    <Input type="number" min={1} value={days} onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))} className="w-20" />
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => act("suspend")}><Lock className="mr-1 h-4 w-4" />Block / Suspend {days}d</Button>
                    <Button size="sm" variant="destructive" disabled={busy} onClick={() => act("ban")}><Ban className="mr-1 h-4 w-4" />Ban</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => act("delete")}><UserX className="mr-1 h-4 w-4" />Delete</Button>
                  </>
                ) : d.profile.status === "suspended" ? (
                  <>
                    <Button size="sm" disabled={busy} onClick={() => act("unsuspend")}>Unblock / Lift suspension</Button>
                    <Button size="sm" variant="destructive" disabled={busy} onClick={() => act("ban")}>Ban</Button>
                  </>
                ) : d.profile.status === "banned" ? (
                  <Button size="sm" disabled={busy} onClick={() => act("unban")}>Unban</Button>
                ) : (
                  <Button size="sm" disabled={busy} onClick={() => act("restore")}>Restore account</Button>
                )}
              </div>
              {d.profile.suspension_reason && <p className="mt-3 text-xs text-muted-foreground">Current reason: {d.profile.suspension_reason}</p>}
            </Card>

            <Card title="Profile">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Gender" value={d.profile.gender} />
                <Field label="Age / DOB" value={`${calcAge(d.profile.date_of_birth) ?? "—"} · ${d.profile.date_of_birth ?? "—"}`} />
                <Field label="Joined" value={fmt(d.profile.created_at)} />
                <Field label="Last active" value={fmt(d.profile.last_active)} />
                <Field label="Last sign-in" value={fmt(d.last_sign_in)} />
                <Field label="User ID" value={d.profile.id} mono />
              </div>
              {d.profile.bio && <p className="mt-3 text-sm text-muted-foreground">{d.profile.bio}</p>}
              {d.photos.length > 0 && (
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {d.photos.map((p: any) => p.signed && <img key={p.id} src={p.signed} alt="" className="aspect-square rounded-xl object-cover" />)}
                </div>
              )}
            </Card>

            <InfoCard icon={Globe} title="Summary">
              {loc ? (
                <>
                  <Row label="Public IP" value={loc.ip_address} mono />
                  <Row label="Country" value={loc.country} />
                  <Row label="City" value={loc.city} />
                  <Row label="ISP" value={loc.isp} />
                  <Row label="ASN" value={loc.asn ? (String(loc.asn).startsWith("AS") ? loc.asn : `AS${loc.asn}`) : null} />
                </>
              ) : <Empty text="No location records yet." />}
            </InfoCard>

            {loc && (
              <InfoCard icon={Network} title="IP Geolocation" subtitle="IP-based approximate location — not the GPS position.">
                <Row label="Country" value={loc.country} />
                <Row label="Region" value={loc.region} />
                <Row label="City" value={loc.city} />
                <Row label="Approx. coordinates" value={loc.latitude != null ? `${loc.latitude.toFixed(4)}, ${loc.longitude?.toFixed(4)}` : null} mono />
                <Row label="Timezone" value={loc.timezone} />
                <Row label="Organization" value={loc.organization} />
                <Row label="IP range / domain" value={loc.domain} />
                <Row label="Detected" value={fmt(loc.detected_at)} />
              </InfoCard>
            )}

            <InfoCard icon={Smartphone} title="Device" subtitle="Captured from the user's most recent session.">
              {sess ? (
                <>
                  <Row label="Operating system" value={sess.operating_system} />
                  <Row label="Device type" value={<span className="capitalize">{sess.device_type}</span>} />
                  <Row label="Last active" value={fmt(d.profile.last_active)} />
                </>
              ) : <Empty text="No sessions yet." />}
            </InfoCard>

            <InfoCard icon={History} title={`History (${d.sessions.length} visits)`} subtitle="Every time the user opened the app and what was captured.">
              <div className="space-y-2">
                {d.sessions.map((s: any) => {
                  const t = new Date(s.created_at).getTime();
                  const l = d.locations.find((x: any) => x.ip_address === s.ip_address && Math.abs(new Date(x.detected_at).getTime() - t) < 120000)
                    ?? d.locations.find((x: any) => x.ip_address === s.ip_address);
                  return (
                    <div key={s.id} className="flex gap-3 rounded-2xl bg-secondary/50 p-3">
                      <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0 text-sm">
                        <p className="font-medium capitalize">{s.operating_system ?? "Unknown"} • {s.device_type ?? "—"}</p>
                        <p className="truncate font-mono text-xs text-muted-foreground">IP {s.ip_address ?? "—"}</p>
                        {l && <p className="truncate text-xs text-muted-foreground">{[l.city, l.region, l.country].filter(Boolean).join(", ")}{l.isp ? ` · ${l.isp}` : ""}</p>}
                        <p className="text-xs text-muted-foreground">{fmt(s.created_at)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </InfoCard>

            <Card title="Safety">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <Field label="Reports against" value={d.reportsAgainst.length} />
                <Field label="Reports filed" value={d.reportsBy.length} />
                <Field label="Users they blocked" value={d.blocksBy.length} />
                <Field label="Blocked by" value={d.blocksOf.length} />
              </div>
              {d.reportsAgainst.map((r: any) => (
                <p key={r.id} className="mt-2 text-xs text-muted-foreground">• {r.reason} — {r.status} ({timeAgo(r.created_at)})</p>
              ))}
              {d.bans.map((b: any) => (
                <p key={b.id} className="mt-2 text-xs text-muted-foreground">• {b.is_suspension ? "Suspension" : "Ban"}: {b.reason} {b.is_active ? "(active)" : "(lifted)"} — {fmt(b.created_at)}</p>
              ))}
            </Card>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/* ---------------- reports ---------------- */

function ReportsSection({ onOpenUser }: { onOpenUser: (id: string) => void }) {
  const [status, setStatus] = useState("open");
  const fn = useServerFn(listReports);
  const upd = useServerFn(updateReport);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "reports", status], queryFn: () => fn({ data: { status } }) });
  async function set(id: string, s: "under_review" | "resolved" | "rejected") {
    const action_taken = s === "resolved" ? prompt("Action taken?") ?? "" : "";
    try {
      await upd({ data: { id, status: s, action_taken } });
      toast.success("Report updated.");
      void qc.invalidateQueries({ queryKey: ["admin"] });
    } catch (e) { toast.error(errMsg(e)); }
  }
  return (
    <div className="space-y-4">
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {["open", "under_review", "resolved", "rejected", "all"].map((s) => (
          <Button key={s} size="sm" variant={status === s ? "default" : "secondary"} className="rounded-full capitalize" onClick={() => setStatus(s)}>{s.replace("_", " ")}</Button>
        ))}
      </div>
      {q.isLoading ? <Loading /> : !q.data?.length ? <Empty text="No reports here." /> : (
        <Table head={["Target", "Reason", "Reporter", "Status", "Created", "Actions"]}>
          {q.data.map((r: any) => (
            <tr key={r.id}>
              <Td>
                <Badge variant="secondary" className="capitalize">{r.target_type}</Badge>{" "}
                {r.target_type === "user" ? <button className="underline" onClick={() => onOpenUser(r.target_id)}>{r.target_name ?? "User"}</button> : <span className="font-mono text-xs">{r.target_id.slice(0, 8)}</span>}
              </Td>
              <Td><p className="font-medium">{r.reason}</p>{r.details && <p className="max-w-xs truncate text-xs text-muted-foreground">{r.details}</p>}{r.action_taken && <p className="text-xs text-muted-foreground">Action: {r.action_taken}</p>}</Td>
              <Td><button className="underline" onClick={() => onOpenUser(r.reporter_id)}>{r.reporter_name}</button></Td>
              <Td className="capitalize">{r.status.replace("_", " ")}</Td>
              <Td className="text-muted-foreground">{timeAgo(r.created_at)}</Td>
              <Td>
                <div className="flex gap-1">
                  {r.status === "open" && <Button size="sm" variant="secondary" onClick={() => set(r.id, "under_review")}>Review</Button>}
                  {r.status !== "resolved" && <Button size="sm" onClick={() => set(r.id, "resolved")}>Resolve</Button>}
                  {r.status !== "rejected" && <Button size="sm" variant="outline" onClick={() => set(r.id, "rejected")}>Reject</Button>}
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

/* ---------------- posts ---------------- */

function PostsSection() {
  const [filter, setFilter] = useState<"all" | "visible" | "hidden">("all");
  const fn = useServerFn(listPosts);
  const act = useServerFn(postAction);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "posts", filter], queryFn: () => fn({ data: { filter } }) });
  async function run(id: string, action: "hide" | "unhide" | "delete") {
    if (action === "delete" && !confirm("Delete this post permanently?")) return;
    const reason = action === "hide" ? prompt("Moderation reason?") ?? "" : "";
    try {
      await act({ data: { id, action, reason } });
      toast.success("Done.");
      void qc.invalidateQueries({ queryKey: ["admin"] });
    } catch (e) { toast.error(errMsg(e)); }
  }
  return (
    <div className="space-y-4">
      <div className="flex gap-1">
        {(["all", "visible", "hidden"] as const).map((s) => (
          <Button key={s} size="sm" variant={filter === s ? "default" : "secondary"} className="rounded-full capitalize" onClick={() => setFilter(s)}>{s}</Button>
        ))}
      </div>
      {q.isLoading ? <Loading /> : !q.data?.length ? <Empty text="No posts." /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {q.data.map((p: any) => (
            <div key={p.id} className="surface-card overflow-hidden rounded-2xl">
              {p.media && p.media_type === "image" && <img src={p.media} alt="" className="aspect-video w-full object-cover" />}
              {p.media && p.media_type === "video" && <video src={p.media} controls className="aspect-video w-full bg-black object-cover" />}
              <div className="space-y-2 p-4">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-semibold">{p.author}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(p.created_at)}</span>
                </div>
                {p.content && <p className="line-clamp-3 text-sm">{p.content}</p>}
                <div className="flex flex-wrap gap-1">
                  {p.is_hidden && <Badge variant="destructive">Hidden</Badge>}
                  {p.reports > 0 && <Badge variant="outline">{p.reports} reports</Badge>}
                </div>
                {p.moderation_reason && <p className="text-xs text-muted-foreground">Reason: {p.moderation_reason}</p>}
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="secondary" onClick={() => run(p.id, p.is_hidden ? "unhide" : "hide")}>{p.is_hidden ? "Unhide" : "Hide"}</Button>
                  <Button size="sm" variant="destructive" onClick={() => run(p.id, "delete")}>Delete</Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- bans / blocks ---------------- */

function BansSection({ onOpenUser }: { onOpenUser: (id: string) => void }) {
  const fn = useServerFn(listBans);
  const q = useQuery({ queryKey: ["admin", "bans"], queryFn: () => fn() });
  return q.isLoading ? <Loading /> : !q.data?.length ? <Empty text="No bans or suspensions." /> : (
    <Table head={["User", "Type", "Reason", "Status", "Expires", "By", "Created"]}>
      {q.data.map((b: any) => (
        <tr key={b.id} className="cursor-pointer hover:bg-secondary/40" onClick={() => onOpenUser(b.user_id)}>
          <Td className="font-medium">{b.user_name}</Td>
          <Td>{b.is_suspension ? "Suspension" : "Ban"}</Td>
          <Td className="max-w-xs truncate">{b.reason}</Td>
          <Td>{b.is_active ? <Badge variant="destructive">Active</Badge> : <Badge variant="secondary">Lifted</Badge>}</Td>
          <Td className="text-muted-foreground">{fmt(b.expires_at)}</Td>
          <Td>{b.by_name}</Td>
          <Td className="text-muted-foreground">{timeAgo(b.created_at)}</Td>
        </tr>
      ))}
    </Table>
  );
}

function BlocksSection() {
  const fn = useServerFn(listBlocks);
  const rm = useServerFn(removeBlock);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "blocks"], queryFn: () => fn() });
  return q.isLoading ? <Loading /> : !q.data?.length ? <Empty text="No blocks between users." /> : (
    <Table head={["Blocker", "Blocked user", "Created", ""]}>
      {q.data.map((b: any) => (
        <tr key={b.id}>
          <Td className="font-medium">{b.blocker_name}</Td>
          <Td>{b.blocked_name}</Td>
          <Td className="text-muted-foreground">{timeAgo(b.created_at)}</Td>
          <Td>
            <Button size="sm" variant="secondary" onClick={async () => {
              try { await rm({ data: { id: b.id } }); toast.success("Block removed."); void qc.invalidateQueries({ queryKey: ["admin"] }); }
              catch (e) { toast.error(errMsg(e)); }
            }}>Remove block</Button>
          </Td>
        </tr>
      ))}
    </Table>
  );
}

/* ---------------- locations / sessions ---------------- */

function LocationsSection({ onOpenUser }: { onOpenUser: (id: string) => void }) {
  const [search, setSearch] = useState("");
  const fn = useServerFn(listLocations);
  const q = useQuery({ queryKey: ["admin", "locations", search], queryFn: () => fn({ data: { search } }) });
  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search IP, city, ISP, ASN, user…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {q.isLoading ? <Loading /> : !q.data?.length ? <Empty text="No location records." /> : (
        <Table head={["User", "IP", "City / Region", "Country", "ISP", "ASN", "Org", "Coords", "Timezone", "Detected"]}>
          {q.data.map((l: any) => (
            <tr key={l.id} className="cursor-pointer hover:bg-secondary/40" onClick={() => l.user_id && onOpenUser(l.user_id)}>
              <Td className="font-medium">{l.user_name}</Td>
              <Td className="font-mono text-xs">{l.ip_address}</Td>
              <Td>{[l.city, l.region].filter(Boolean).join(", ")}</Td>
              <Td>{l.country}</Td>
              <Td className="max-w-[160px] truncate">{l.isp}</Td>
              <Td className="font-mono text-xs">{l.asn}</Td>
              <Td className="max-w-[160px] truncate">{l.organization}</Td>
              <Td className="font-mono text-xs">{l.latitude != null ? `${l.latitude.toFixed(2)}, ${l.longitude?.toFixed(2)}` : "—"}</Td>
              <Td>{l.timezone}</Td>
              <Td className="text-muted-foreground">{timeAgo(l.detected_at)}</Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

function SessionsSection({ onOpenUser }: { onOpenUser: (id: string) => void }) {
  const fn = useServerFn(listSessions);
  const q = useQuery({ queryKey: ["admin", "sessions"], queryFn: () => fn() });
  return q.isLoading ? <Loading /> : !q.data?.length ? <Empty text="No sessions yet." /> : (
    <Table head={["User", "Device type", "Operating system", "IP", "Time"]}>
      {q.data.map((s: any) => (
        <tr key={s.id} className="cursor-pointer hover:bg-secondary/40" onClick={() => onOpenUser(s.user_id)}>
          <Td className="font-medium">{s.user_name}</Td>
          <Td className="capitalize">{s.device_type ?? "—"}</Td>
          <Td>{s.operating_system ?? "—"}</Td>
          <Td className="font-mono text-xs">{s.ip_address}</Td>
          <Td className="text-muted-foreground">{fmt(s.created_at)}</Td>
        </tr>
      ))}
    </Table>
  );
}

/* ---------------- audit / staff ---------------- */

function AuditSection() {
  const fn = useServerFn(listAudit);
  const q = useQuery({ queryKey: ["admin", "audit"], queryFn: () => fn() });
  return q.isLoading ? <Loading /> : !q.data?.length ? <Empty text="No admin actions yet." /> : (
    <Table head={["Admin", "Action", "Target", "Reason", "Time"]}>
      {q.data.map((a: any) => (
        <tr key={a.id}>
          <Td className="font-medium">{a.admin_name}</Td>
          <Td><Badge variant="secondary"><Activity className="mr-1 h-3 w-3" />{a.action.replace(/_/g, " ")}</Badge></Td>
          <Td>{a.target_name ?? <span className="font-mono text-xs">{a.target_type} {a.target_id?.slice(0, 8)}</span>}</Td>
          <Td className="max-w-xs truncate text-muted-foreground">{a.reason ?? "—"}</Td>
          <Td className="text-muted-foreground">{fmt(a.created_at)}</Td>
        </tr>
      ))}
    </Table>
  );
}

function StaffSection() {
  const fn = useServerFn(listStaff);
  const setFn = useServerFn(setStaffRole);
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "moderator">("moderator");
  const q = useQuery({ queryKey: ["admin", "staff"], queryFn: () => fn() });
  async function change(e: string, r: "admin" | "moderator", grant: boolean) {
    try { await setFn({ data: { email: e, role: r, grant } }); toast.success("Roles updated."); setEmail(""); void qc.invalidateQueries({ queryKey: ["admin"] }); }
    catch (err) { toast.error(errMsg(err)); }
  }
  return (
    <div className="space-y-4">
      <Card title="Grant staff access">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input placeholder="user@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <div className="flex gap-1">
            {(["moderator", "admin"] as const).map((r) => (
              <Button key={r} size="sm" variant={role === r ? "default" : "secondary"} className="capitalize" onClick={() => setRole(r)}>{r}</Button>
            ))}
          </div>
          <Button disabled={!email} onClick={() => change(email, role, true)}>Grant</Button>
        </div>
      </Card>
      {q.isLoading ? <Loading /> : (
        <Table head={["Name", "Email", "Role", "Since", ""]}>
          {(q.data ?? []).map((s: any) => (
            <tr key={s.user_id + s.role}>
              <Td className="font-medium">{s.name}</Td>
              <Td>{s.email}</Td>
              <Td><Badge className="capitalize">{s.role}</Badge></Td>
              <Td className="text-muted-foreground">{new Date(s.created_at).toLocaleDateString()}</Td>
              <Td>{s.email && <Button size="sm" variant="outline" onClick={() => change(s.email, s.role, false)}>Revoke</Button>}</Td>
            </tr>
          ))}
        </Table>
      )}
      <p className="flex items-center gap-2 text-xs text-muted-foreground"><BarChart3 className="h-3 w-3" /> Every staff action is recorded in the audit log.</p>
    </div>
  );
}
