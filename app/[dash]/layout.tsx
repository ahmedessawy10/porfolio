import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dashboardPath } from "@/lib/analytics/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Hidden analytics dashboard. Only answers on the secret path set in
 * DASHBOARD_PATH; every other top-level URL here is a normal 404.
 */
export default async function DashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ dash: string }>;
}) {
  const { dash } = await params;
  const secret = dashboardPath();
  if (!secret || dash !== secret) notFound();

  return <div className="min-h-screen px-4 md:px-8 py-10 max-w-7xl mx-auto">{children}</div>;
}
