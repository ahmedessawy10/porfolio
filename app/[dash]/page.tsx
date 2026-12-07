import Link from "next/link";
import { redirect } from "next/navigation";
import { Monitor, Smartphone, Tablet, X } from "lucide-react";
import { dashboardBase, isAuthenticated } from "@/lib/analytics/auth";
import { getSupabaseAdmin, type TrackedLink, type Visit } from "@/lib/analytics/supabase";
import {
  countryName,
  dayKey,
  formatDateTime,
  formatDuration,
  referrerSource,
} from "@/lib/analytics/format";
import { DashNav, Flag, SetupNotice } from "@/components/dashboard/dash-nav";
import { cn } from "@/lib/utils";

type Search = { days?: string; ref?: string; country?: string; visitor?: string; bots?: string };

const RANGES = [1, 7, 30, 90, 365];
const ROW_LIMIT = 300;

function topCounts(values: (string | null)[], limit = 6) {
  const map = new Map<string, number>();
  for (const v of values) {
    const key = v ?? "Unknown";
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
}

function DeviceIcon({ type }: { type: string | null }) {
  const Icon = type === "mobile" ? Smartphone : type === "tablet" ? Tablet : Monitor;
  return <Icon className="h-4 w-4 text-primary shrink-0" />;
}

export default async function VisitsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const base = dashboardBase();
  if (!(await isAuthenticated())) redirect(`${base}/login`);

  const sp = await searchParams;
  const days = RANGES.includes(Number(sp.days)) ? Number(sp.days) : 30;
  const showBots = sp.bots === "1";

  const href = (patch: Partial<Search>) => {
    const next: Record<string, string> = {};
    const merged = { ...sp, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) next[k] = String(v);
    const qs = new URLSearchParams(next).toString();
    return qs ? `${base}?${qs}` : base;
  };

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return (
      <>
        <DashNav base={base} active="visits" />
        <SetupNotice message="Supabase environment variables are missing." />
      </>
    );
  }

  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  let query = supabase
    .from("visits")
    .select("*")
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false })
    .limit(5000);
  if (!showBots) query = query.eq("is_bot", false);
  if (sp.ref) query = query.eq("ref", sp.ref);
  if (sp.country) query = query.eq("country", sp.country);
  if (sp.visitor) query = query.eq("visitor_id", sp.visitor);

  const [{ data, error }, { data: linkRows }] = await Promise.all([
    query,
    supabase.from("tracked_links").select("*"),
  ]);

  if (error) {
    return (
      <>
        <DashNav base={base} active="visits" />
        <SetupNotice message={error.message} />
      </>
    );
  }

  const visits = (data ?? []) as Visit[];
  const companies = new Map(((linkRows ?? []) as TrackedLink[]).map((l) => [l.slug, l]));

  // ── stats ──
  const uniqueVisitors = new Set(visits.map((v) => v.visitor_id)).size;
  const today = dayKey(new Date());
  const todayViews = visits.filter((v) => dayKey(new Date(v.created_at)) === today).length;
  const fromLinks = visits.filter((v) => v.ref);
  const durations = visits.map((v) => v.duration_seconds).filter((d): d is number => d != null);
  const avgDuration = durations.length
    ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    : null;
  const visitsPerVisitor = new Map<string, number>();
  for (const v of visits) visitsPerVisitor.set(v.visitor_id, (visitsPerVisitor.get(v.visitor_id) ?? 0) + 1);

  // ── daily chart ──
  const chartDays = Math.min(days, 90);
  const buckets: { key: string; count: number }[] = [];
  for (let i = chartDays - 1; i >= 0; i--) {
    buckets.push({ key: dayKey(new Date(Date.now() - i * 86400000)), count: 0 });
  }
  const bucketIndex = new Map(buckets.map((b, i) => [b.key, i]));
  for (const v of visits) {
    const i = bucketIndex.get(dayKey(new Date(v.created_at)));
    if (i !== undefined) buckets[i].count++;
  }
  const maxBucket = Math.max(1, ...buckets.map((b) => b.count));

  const topCountries = topCounts(visits.map((v) => v.country));
  const topDevices = topCounts(visits.map((v) => v.device_type));
  const topSources = topCounts(
    visits.map((v) => referrerSource(v.referrer)).filter((s) => s !== "internal")
  );
  const topPages = topCounts(visits.map((v) => v.path));
  const topCompanies = topCounts(fromLinks.map((v) => v.ref));

  const activeFilters = [
    sp.ref && { label: `Company: ${companies.get(sp.ref)?.company ?? sp.ref}`, clear: { ref: undefined } },
    sp.country && { label: `Country: ${countryName(sp.country)}`, clear: { country: undefined } },
    sp.visitor && { label: `Visitor: ${sp.visitor.slice(0, 8)}`, clear: { visitor: undefined } },
  ].filter(Boolean) as { label: string; clear: Partial<Search> }[];

  return (
    <>
      <DashNav base={base} active="visits" />

      {/* Range + filters */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {RANGES.map((d) => (
          <Link
            key={d}
            href={href({ days: String(d) })}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
              d === days
                ? "bg-primary/15 text-primary border-primary/40"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {d === 1 ? "24h" : d === 365 ? "1y" : `${d}d`}
          </Link>
        ))}
        <Link
          href={href({ bots: showBots ? undefined : "1" })}
          className="px-3 py-1.5 rounded-full text-xs font-medium border border-border text-muted-foreground hover:text-foreground"
        >
          {showBots ? "Hide bots" : "Show bots"}
        </Link>
        {activeFilters.map((f) => (
          <Link
            key={f.label}
            href={href(f.clear)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-400 border border-amber-500/30"
          >
            {f.label}
            <X className="h-3 w-3" />
          </Link>
        ))}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        {[
          ["Page views", visits.length],
          ["Unique visitors", uniqueVisitors],
          ["Views today", todayViews],
          ["From job links", fromLinks.length],
          ["Avg. time", formatDuration(avgDuration)],
        ].map(([label, value]) => (
          <div key={label} className="glass rounded-xl p-4">
            <p className="text-xs text-muted-foreground mb-1">{label}</p>
            <p className="text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      {/* Daily chart */}
      <div className="glass rounded-xl p-5 mb-6">
        <p className="text-sm font-medium mb-4">Views per day (last {chartDays} days)</p>
        <div className="flex items-end gap-[3px] h-32">
          {buckets.map((b) => (
            <div
              key={b.key}
              title={`${b.key}: ${b.count}`}
              className="flex-1 rounded-t bg-primary/70 hover:bg-primary transition-colors min-h-[2px]"
              style={{ height: `${(b.count / maxBucket) * 100}%` }}
            />
          ))}
        </div>
        <div className="flex justify-between text-[10px] text-muted-foreground mt-2">
          <span>{buckets[0]?.key}</span>
          <span>{buckets[buckets.length - 1]?.key}</span>
        </div>
      </div>

      {/* Breakdown lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 mb-8">
        {(
          [
            ["Countries", topCountries, (k: string) => (
              <Link href={href({ country: k === "Unknown" ? undefined : k })} className="hover:text-primary">
                <Flag code={k === "Unknown" ? null : k} /> {countryName(k === "Unknown" ? null : k)}
              </Link>
            )],
            ["Companies (job links)", topCompanies, (k: string) => (
              <Link href={href({ ref: k })} className="hover:text-primary">
                {companies.get(k)?.company ?? k}
              </Link>
            )],
            ["Sources", topSources, (k: string) => <span>{k}</span>],
            ["Devices", topDevices, (k: string) => <span className="capitalize">{k}</span>],
            ["Pages", topPages, (k: string) => <span className="font-mono text-xs">{k}</span>],
          ] as const
        ).map(([title, rows, render]) => (
          <div key={title} className="glass rounded-xl p-4">
            <p className="text-sm font-medium mb-3">{title}</p>
            {rows.length === 0 ? (
              <p className="text-xs text-muted-foreground">No data</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {rows.map(([k, n]) => (
                  <li key={k} className="flex justify-between gap-2">
                    <span className="truncate text-muted-foreground">{render(k)}</span>
                    <span className="font-medium">{n}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      {/* Visits table */}
      <div className="glass rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex justify-between items-center">
          <p className="text-sm font-medium">Recent visits</p>
          <p className="text-xs text-muted-foreground">
            Showing {Math.min(visits.length, ROW_LIMIT)} of {visits.length} · times in Cairo time
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground text-left">
              <tr className="border-b border-border">
                {["Time", "Company", "Location", "IP", "Device", "Page", "Source", "Time on page", "Visitor"].map(
                  (h) => (
                    <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {visits.slice(0, ROW_LIMIT).map((v) => {
                const company = v.ref ? companies.get(v.ref) : undefined;
                const count = visitsPerVisitor.get(v.visitor_id) ?? 1;
                return (
                  <tr key={v.id} className="border-b border-border/50 hover:bg-primary/5">
                    <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(v.created_at)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {v.ref ? (
                        <Link href={href({ ref: v.ref })} className="text-amber-400 hover:underline">
                          {company ? `${company.company}${company.job_title ? ` · ${company.job_title}` : ""}` : v.ref}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Flag code={v.country} /> {[v.city, countryName(v.country)].filter(Boolean).join(", ")}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{v.ip ?? "—"}</td>
                    <td className="px-4 py-3 whitespace-nowrap" title={v.user_agent ?? ""}>
                      <span className="inline-flex items-center gap-2">
                        <DeviceIcon type={v.device_type} />
                        {[v.os, v.browser].filter(Boolean).join(" · ") || "—"}
                        {v.is_bot && <span className="text-xs text-red-400">bot</span>}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{v.path}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground" title={v.referrer ?? ""}>
                      {referrerSource(v.referrer)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDuration(v.duration_seconds)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link href={href({ visitor: v.visitor_id })} className="font-mono text-xs hover:text-primary">
                        {v.visitor_id.slice(0, 8)}
                      </Link>
                      {count > 1 && <span className="ml-2 text-xs text-primary">×{count}</span>}
                    </td>
                  </tr>
                );
              })}
              {visits.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">
                    No visits in this range yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
