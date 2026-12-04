import { createClient } from "@supabase/supabase-js";

// Browser Supabase client for the admin panel ONLY.
//
// "Invalid API key" from Supabase almost always means one of:
//   1. The variables are not prefixed with VITE_ (Vite only exposes VITE_*).
//   2. The key has quotes/spaces/a line break copied into .env or Vercel.
//   3. URL and key come from two different Supabase projects.
//   4. Vercel env vars were added but the site was not redeployed (Vite bakes
//      them in at build time).
// This module checks for each of these and reports a clear error instead.

const rawUrl = import.meta.env.VITE_SUPABASE_URL || "";
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

function decodeJwtPayload(key) {
  try {
    const part = key.split(".")[1];
    return JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

function validate() {
  const url = rawUrl.trim().replace(/\/+$/, "");
  const key = rawKey.trim();
  if (!url || !key) {
    return { error: "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then rebuild/redeploy." };
  }
  if (rawUrl !== rawUrl.trim() || rawKey !== rawKey.trim() || /["'\s]/.test(key)) {
    return { error: "VITE_SUPABASE_ANON_KEY contains spaces, quotes or a line break. Paste the key again without them." };
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/.test(url) && !/^https:\/\//.test(url)) {
    return { error: "VITE_SUPABASE_URL must look like https://YOUR-PROJECT.supabase.co" };
  }
  if (key.startsWith("sb_secret_")) {
    return { error: "A SECRET key was configured in the browser. Use the publishable/anon key and rotate the secret key now." };
  }
  if (key.startsWith("eyJ")) {
    const payload = decodeJwtPayload(key);
    if (!payload) return { error: "VITE_SUPABASE_ANON_KEY is not a valid key. Copy it again from Supabase → Project Settings → API." };
    if (payload.role === "service_role") {
      return { error: "The service_role key must never be used in the browser. Use the anon key and rotate the service key now." };
    }
    const ref = url.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co/)?.[1];
    if (ref && payload.ref && payload.ref !== ref) {
      return { error: `The anon key belongs to project "${payload.ref}" but the URL is for "${ref}". Use the URL and key from the same project.` };
    }
  } else if (!key.startsWith("sb_publishable_")) {
    return { error: "VITE_SUPABASE_ANON_KEY does not look like a Supabase anon (eyJ…) or publishable (sb_publishable_…) key." };
  }
  return { url, key };
}

const config = validate();

export const supabaseConfigError = config.error || null;

export const supabase = config.error
  ? null
  : createClient(config.url, config.key, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "toolora-admin-auth" },
    });

// Must match public.is_toolora_admin() in supabase/migrations.
export const ADMIN_ROLES = ["super_admin", "admin"];
