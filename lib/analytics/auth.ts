import "server-only";
import { createHmac, createHash, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "dash_session";
const SESSION_DAYS = 30;

export function dashboardPath(): string | null {
  const p = process.env.DASHBOARD_PATH?.trim().replace(/^\/+|\/+$/g, "");
  return p ? p : null;
}

export function dashboardBase(): string {
  return `/${dashboardPath() ?? ""}`;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  // Hash first so lengths always match for timingSafeEqual.
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(input: string): boolean {
  const password = process.env.DASHBOARD_PASSWORD;
  if (!password) return false;
  return safeEqual(input, password);
}

/** Token = "<expiryMs>.<hmac>", signed with the dashboard password
 *  (changing the password logs every session out). */
export function createSessionToken(): { token: string; maxAge: number } {
  const password = process.env.DASHBOARD_PASSWORD ?? "";
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const exp = String(Date.now() + maxAge * 1000);
  return { token: `${exp}.${sign(`dash:${exp}`, password)}`, maxAge };
}

export function isValidSessionToken(token: string | undefined): boolean {
  const password = process.env.DASHBOARD_PASSWORD;
  if (!token || !password) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return safeEqual(sig, sign(`dash:${exp}`, password));
}

export async function isAuthenticated(): Promise<boolean> {
  const store = await cookies();
  return isValidSessionToken(store.get(SESSION_COOKIE)?.value);
}
