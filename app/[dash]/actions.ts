"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  checkPassword,
  createSessionToken,
  dashboardBase,
  isAuthenticated,
} from "@/lib/analytics/auth";
import { getSupabaseAdmin } from "@/lib/analytics/supabase";
import { slugify } from "@/lib/analytics/format";

export async function login(formData: FormData) {
  const base = dashboardBase();
  if (!checkPassword(String(formData.get("password") ?? ""))) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    redirect(`${base}/login?error=1`);
  }
  const { token, maxAge } = createSessionToken();
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
  redirect(base);
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect(`${dashboardBase()}/login`);
}

export async function createLink(formData: FormData) {
  const base = `${dashboardBase()}/links`;
  if (!(await isAuthenticated())) redirect(`${dashboardBase()}/login`);

  const company = String(formData.get("company") ?? "").trim().slice(0, 100);
  const jobTitle = String(formData.get("job_title") ?? "").trim().slice(0, 100) || null;
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500) || null;
  const slug = slugify(String(formData.get("slug") ?? "").trim() || company);

  if (!company) redirect(`${base}?error=${encodeURIComponent("Company is required")}`);
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) {
    redirect(`${base}?error=${encodeURIComponent("Slug must be 2-60 chars: a-z, 0-9, -")}`);
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) redirect(`${base}?error=${encodeURIComponent("Supabase is not configured")}`);

  const { error } = await supabase
    .from("tracked_links")
    .insert({ slug, company, job_title: jobTitle, notes });
  if (error) {
    const msg = error.code === "23505" ? `The slug "${slug}" is already used` : error.message;
    redirect(`${base}?error=${encodeURIComponent(msg)}`);
  }
  redirect(`${base}?created=${slug}`);
}

export async function deleteLink(formData: FormData) {
  if (!(await isAuthenticated())) redirect(`${dashboardBase()}/login`);
  const id = String(formData.get("id") ?? "");
  const supabase = getSupabaseAdmin();
  if (supabase && id) await supabase.from("tracked_links").delete().eq("id", id);
  redirect(`${dashboardBase()}/links`);
}
