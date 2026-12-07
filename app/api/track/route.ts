import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "crypto";
import { UAParser } from "ua-parser-js";
import { isbot } from "isbot";
import { getSupabaseAdmin } from "@/lib/analytics/supabase";
import { SESSION_COOKIE, dashboardPath, isValidSessionToken } from "@/lib/analytics/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VISITOR_COOKIE = "vid";
const REF_COOKIE = "vref";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9-]{2,60}$/;
const MAX_DURATION = 6 * 60 * 60; // cap at 6h

const str = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

function header(req: NextRequest, name: string): string | null {
  const v = req.headers.get(name);
  if (!v) return null;
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

function clientIp(req: NextRequest): string | null {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip");
}

export async function POST(req: NextRequest) {
  const none = new NextResponse(null, { status: 204 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return none;

  // Never count the site owner (logged into the dashboard).
  if (isValidSessionToken(req.cookies.get(SESSION_COOKIE)?.value)) return none;

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const id = str(body.id, 36);
  if (!id || !UUID_RE.test(id)) return new NextResponse(null, { status: 400 });

  const existingVisitor = req.cookies.get(VISITOR_COOKIE)?.value;

  // Update time-on-page for an existing view.
  if (body.type === "leave") {
    const seconds = Math.round(Number(body.seconds));
    if (!existingVisitor || !Number.isFinite(seconds) || seconds < 0) return none;
    await supabase
      .from("visits")
      .update({ duration_seconds: Math.min(seconds, MAX_DURATION) })
      .eq("id", id)
      .eq("visitor_id", existingVisitor)
      .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
    return none;
  }

  if (body.type !== "view") return new NextResponse(null, { status: 400 });

  const path = str(body.path, 300) ?? "/";
  const secret = dashboardPath();
  if (secret && (path === `/${secret}` || path.startsWith(`/${secret}/`))) return none;

  const visitorId = existingVisitor && UUID_RE.test(existingVisitor) ? existingVisitor : randomUUID();

  const bodyRef = str(body.ref, 60)?.toLowerCase() ?? null;
  const ref = bodyRef && SLUG_RE.test(bodyRef) ? bodyRef : req.cookies.get(REF_COOKIE)?.value ?? null;

  const ua = req.headers.get("user-agent") ?? "";
  const parsed = new UAParser(ua).getResult();
  const deviceType =
    parsed.device.type === "mobile" || parsed.device.type === "tablet" ? parsed.device.type : "desktop";
  const os = [parsed.os.name, parsed.os.version].filter(Boolean).join(" ") || null;
  const browser = [parsed.browser.name, parsed.browser.major].filter(Boolean).join(" ") || null;

  const { error } = await supabase.from("visits").insert({
    id,
    visitor_id: visitorId,
    path,
    referrer: str(body.referrer, 500),
    ref: ref && SLUG_RE.test(ref) ? ref : null,
    ip: clientIp(req),
    country: header(req, "x-vercel-ip-country"),
    region: header(req, "x-vercel-ip-country-region"),
    city: header(req, "x-vercel-ip-city"),
    timezone: header(req, "x-vercel-ip-timezone") ?? str(body.timezone, 60),
    device_type: deviceType,
    os,
    browser,
    user_agent: ua.slice(0, 500) || null,
    language: str(body.language, 40),
    screen: str(body.screen, 20),
    is_bot: isbot(ua),
  });
  if (error) console.error("[track] insert failed:", error.message);

  const secure = process.env.NODE_ENV === "production";
  if (visitorId !== existingVisitor) {
    none.cookies.set(VISITOR_COOKIE, visitorId, {
      httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 60 * 60 * 24 * 365,
    });
  }
  if (bodyRef && SLUG_RE.test(bodyRef)) {
    none.cookies.set(REF_COOKIE, bodyRef, {
      httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 60 * 60 * 24 * 90,
    });
  }
  return none;
}
