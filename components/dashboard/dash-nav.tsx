import Link from "next/link";
import { BarChart3, Link2, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { flagUrl } from "@/lib/analytics/format";
import { logout } from "@/app/[dash]/actions";

export function DashNav({ base, active }: { base: string; active: "visits" | "links" }) {
  const item = (href: string, key: typeof active, label: string, Icon: typeof BarChart3) => (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors",
        active === key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </Link>
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
      <h1 className="text-2xl md:text-3xl font-bold">
        Visitor <span className="gradient-text">Analytics</span>
      </h1>
      <div className="flex flex-wrap items-center gap-2">
        {item(base, "visits", "Visits", BarChart3)}
        {item(`${base}/links`, "links", "Tracked Links", Link2)}
        <form action={logout}>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium bg-muted text-muted-foreground hover:text-red-400 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </form>
      </div>
    </div>
  );
}

export function SetupNotice({ message }: { message: string }) {
  return (
    <div className="glass rounded-2xl p-6 border border-amber-500/30 text-sm space-y-2">
      <p className="font-semibold text-amber-400">Analytics is not ready</p>
      <p className="text-muted-foreground">{message}</p>
      <p className="text-muted-foreground">
        Check <code>SUPABASE_URL</code> / <code>SUPABASE_SECRET_KEY</code>, and run{" "}
        <code>supabase/schema.sql</code> in the Supabase SQL Editor.
      </p>
    </div>
  );
}

export function Flag({ code }: { code: string | null }) {
  const src = flagUrl(code);
  if (!src) return <span className="inline-block w-5 text-center">🌐</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={code ?? ""} width={20} height={15} className="inline-block rounded-[2px] align-[-2px]" />;
}
