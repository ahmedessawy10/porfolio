import Link from "next/link";
import { redirect } from "next/navigation";
import { Trash2 } from "lucide-react";
import { dashboardBase, isAuthenticated } from "@/lib/analytics/auth";
import { getSupabaseAdmin, type TrackedLink } from "@/lib/analytics/supabase";
import { formatDateTime } from "@/lib/analytics/format";
import { SITE_URL } from "@/lib/site";
import { DashNav, SetupNotice } from "@/components/dashboard/dash-nav";
import { CopyButton } from "@/components/dashboard/copy-button";
import { createLink, deleteLink } from "../actions";

const input =
  "w-full px-4 py-2.5 rounded-xl bg-muted/40 border border-border focus:border-primary outline-none text-sm";

export default async function LinksPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; created?: string }>;
}) {
  const base = dashboardBase();
  if (!(await isAuthenticated())) redirect(`${base}/login`);
  const { error: formError, created } = await searchParams;

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return (
      <>
        <DashNav base={base} active="links" />
        <SetupNotice message="Supabase environment variables are missing." />
      </>
    );
  }

  const [{ data: linkRows, error }, { data: refRows }] = await Promise.all([
    supabase.from("tracked_links").select("*").order("created_at", { ascending: false }),
    supabase
      .from("visits")
      .select("ref, visitor_id, created_at")
      .not("ref", "is", null)
      .eq("is_bot", false)
      .order("created_at", { ascending: false })
      .limit(10000),
  ]);

  if (error) {
    return (
      <>
        <DashNav base={base} active="links" />
        <SetupNotice message={error.message} />
      </>
    );
  }

  const links = (linkRows ?? []) as TrackedLink[];
  const stats = new Map<string, { views: number; visitors: Set<string>; last: string }>();
  for (const r of (refRows ?? []) as { ref: string; visitor_id: string; created_at: string }[]) {
    const s = stats.get(r.ref) ?? { views: 0, visitors: new Set<string>(), last: r.created_at };
    s.views++;
    s.visitors.add(r.visitor_id);
    stats.set(r.ref, s);
  }

  return (
    <>
      <DashNav base={base} active="links" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create */}
        <form action={createLink} className="glass rounded-2xl p-6 space-y-4 h-fit">
          <div>
            <p className="font-semibold">New job-application link</p>
            <p className="text-xs text-muted-foreground mt-1">
              Put the generated link in the CV / email you send to this company. Every visit through
              it is tagged with the company.
            </p>
          </div>
          <input name="company" placeholder="Company *" required className={input} />
          <input name="job_title" placeholder="Job title" className={input} />
          <input name="slug" placeholder="Custom slug (optional, e.g. vodafone-be)" className={input} />
          <textarea name="notes" placeholder="Notes" rows={2} className={input} />
          {formError && <p className="text-sm text-red-400">{formError}</p>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground font-medium hover:opacity-90 transition-opacity"
          >
            Create link
          </button>
        </form>

        {/* List */}
        <div className="lg:col-span-2 space-y-3">
          {links.length === 0 && (
            <div className="glass rounded-2xl p-6 text-sm text-muted-foreground">
              No links yet. Create one for each job you apply to.
            </div>
          )}
          {links.map((l) => {
            const s = stats.get(l.slug);
            const url = `${SITE_URL}/r/${l.slug}`;
            return (
              <div
                key={l.id}
                className={`glass rounded-2xl p-5 ${created === l.slug ? "border border-primary/50" : ""}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {l.company}
                      {l.job_title && <span className="text-muted-foreground font-normal"> · {l.job_title}</span>}
                    </p>
                    <p className="font-mono text-xs text-primary mt-1 break-all">{url}</p>
                    {l.notes && <p className="text-xs text-muted-foreground mt-1">{l.notes}</p>}
                    <p className="text-xs text-muted-foreground mt-1">Created {formatDateTime(l.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <CopyButton text={url} />
                    <form action={deleteLink}>
                      <input type="hidden" name="id" value={l.id} />
                      <button
                        type="submit"
                        aria-label="Delete link"
                        className="p-2 rounded-full text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t border-border text-sm">
                  {s ? (
                    <>
                      <span><b>{s.views}</b> <span className="text-muted-foreground">views</span></span>
                      <span><b>{s.visitors.size}</b> <span className="text-muted-foreground">people</span></span>
                      <span className="text-muted-foreground">Last opened {formatDateTime(s.last)}</span>
                      <Link href={`${base}?ref=${l.slug}&days=365`} className="text-primary hover:underline ml-auto">
                        View visits →
                      </Link>
                    </>
                  ) : (
                    <span className="text-muted-foreground">Not opened yet</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
