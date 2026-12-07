import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * Server-only Supabase client using the secret key (bypasses RLS).
 * Returns null when env vars are missing so the public site keeps working.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  if (!client) {
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

export interface Visit {
  id: string;
  created_at: string;
  visitor_id: string;
  path: string;
  referrer: string | null;
  ref: string | null;
  ip: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
  device_type: string | null;
  os: string | null;
  browser: string | null;
  user_agent: string | null;
  language: string | null;
  screen: string | null;
  is_bot: boolean;
  duration_seconds: number | null;
}

export interface TrackedLink {
  id: string;
  slug: string;
  company: string;
  job_title: string | null;
  notes: string | null;
  created_at: string;
}
