import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { dashboardBase, isAuthenticated } from "@/lib/analytics/auth";
import { login } from "../actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await isAuthenticated()) redirect(dashboardBase());
  const { error } = await searchParams;

  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <form action={login} className="glass rounded-2xl p-8 w-full max-w-sm card-shadow space-y-5">
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-primary/10 text-primary">
            <Lock className="h-5 w-5" />
          </span>
          <h1 className="text-xl font-semibold">Dashboard</h1>
        </div>
        <input
          type="password"
          name="password"
          placeholder="Password"
          autoFocus
          required
          autoComplete="current-password"
          className="w-full px-4 py-2.5 rounded-xl bg-muted/40 border border-border focus:border-primary outline-none"
        />
        {error && <p className="text-sm text-red-400">Wrong password.</p>}
        <button
          type="submit"
          className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground font-medium hover:opacity-90 transition-opacity"
        >
          Sign in
        </button>
      </form>
    </div>
  );
}
