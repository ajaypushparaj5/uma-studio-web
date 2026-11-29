import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AstroCookies } from "astro";

function readEnv(key: string): string {
  return (
    process.env[key] ||
    (import.meta.env as Record<string, string | undefined>)[key] ||
    ""
  ).trim();
}

export function getSupabaseUrl(): string {
  return readEnv("PUBLIC_SUPABASE_URL");
}

export function getSupabasePublishableKey(): string {
  return (
    readEnv("PUBLIC_SUPABASE_PUBLISHABLE_KEY") ||
    readEnv("PUBLIC_SUPABASE_ANON_KEY")
  );
}

export function getSupabaseSecretKey(): string {
  return (
    readEnv("SUPABASE_SECRET_KEY") ||
    readEnv("SUPABASE_SERVICE_ROLE_KEY")
  );
}

export const ACCESS_COOKIE = "uma_sb_access";
export const REFRESH_COOKIE = "uma_sb_refresh";

export function isSupabaseConfigured(): boolean {
  const url = getSupabaseUrl();
  const pubKey = getSupabasePublishableKey();
  return (
    Boolean(url) &&
    Boolean(pubKey) &&
    !url.includes("your-project-id") &&
    !pubKey.includes("your-supabase-anon-key") &&
    !pubKey.includes("your-publishable-key")
  );
}

/**
 * Public/publishable Supabase client for anonymous enquiry submissions
 * and user sign-in (always governed by Row Level Security).
 */
export function createPublishableClient(): SupabaseClient {
  return createClient(getSupabaseUrl(), getSupabasePublishableKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * @deprecated Use createPublishableClient() instead.
 */
export const createAnonClient = createPublishableClient;

/**
 * Authenticated Supabase client scoped to a user's JWT so RLS applies cleanly.
 */
export function createAuthenticatedClient(accessToken: string): SupabaseClient {
  return createClient(getSupabaseUrl(), getSupabasePublishableKey(), {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Server-only privileged client using sb_secret_... (bypasses RLS — use only if ever needed server-side).
 */
export function createSecretAdminClient(): SupabaseClient {
  const secretKey = getSupabaseSecretKey();
  if (!secretKey) {
    throw new Error("SUPABASE_SECRET_KEY is not configured.");
  }
  return createClient(getSupabaseUrl(), secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function getPortalSlug(): string {
  const configured = readEnv("ADMIN_PORTAL_SLUG");
  return configured || "studio-vault-munnar";
}

export function getAdminEmail(): string {
  const configured = readEnv("ADMIN_EMAIL");
  if (!configured || configured.includes("your-admin-email")) return "";
  return configured.toLowerCase();
}

export function setAuthCookies(
  cookies: AstroCookies,
  accessToken: string,
  refreshToken: string
): void {
  const isProd = import.meta.env.PROD;
  cookies.set(ACCESS_COOKIE, accessToken, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: 60 * 60 * 24 * 7,
  });
  cookies.set(REFRESH_COOKIE, refreshToken, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function clearAuthCookies(cookies: AstroCookies): void {
  cookies.delete(ACCESS_COOKIE, { path: "/" });
  cookies.delete(REFRESH_COOKIE, { path: "/" });
}

export interface AdminSessionResult {
  authenticated: boolean;
  userEmail?: string;
  userId?: string;
  client?: SupabaseClient;
  reason?: string;
}

/**
 * Verifies the HttpOnly Supabase session cookie, refreshes if needed,
 * checks ADMIN_EMAIL allowlist (if set), and verifies studio_admins table membership.
 */
export async function verifyAdminSession(
  cookies: AstroCookies
): Promise<AdminSessionResult> {
  if (!isSupabaseConfigured()) {
    return { authenticated: false, reason: "supabase_not_configured" };
  }

  let accessToken = cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = cookies.get(REFRESH_COOKIE)?.value;

  if (!accessToken && !refreshToken) {
    return { authenticated: false, reason: "no_session" };
  }

  const pubClient = createPublishableClient();
  let user = null;

  if (accessToken) {
    const { data, error } = await pubClient.auth.getUser(accessToken);
    if (!error && data.user) {
      user = data.user;
    }
  }

  if (!user && refreshToken) {
    const { data: refreshData, error: refreshError } =
      await pubClient.auth.refreshSession({ refresh_token: refreshToken });

    if (!refreshError && refreshData.session && refreshData.user) {
      accessToken = refreshData.session.access_token;
      setAuthCookies(
        cookies,
        refreshData.session.access_token,
        refreshData.session.refresh_token
      );
      user = refreshData.user;
    }
  }

  if (!user || !accessToken) {
    clearAuthCookies(cookies);
    return { authenticated: false, reason: "invalid_session" };
  }

  if (user.is_anonymous) {
    clearAuthCookies(cookies);
    return { authenticated: false, reason: "anonymous_rejected" };
  }

  const expectedEmail = getAdminEmail();
  if (expectedEmail && user.email?.toLowerCase() !== expectedEmail) {
    clearAuthCookies(cookies);
    return { authenticated: false, reason: "email_mismatch" };
  }

  const authClient = createAuthenticatedClient(accessToken);
  const { data: adminRow, error: adminErr } = await authClient
    .from("studio_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminErr || !adminRow) {
    return { authenticated: false, reason: "not_in_studio_admins" };
  }

  return {
    authenticated: true,
    userEmail: user.email,
    userId: user.id,
    client: authClient,
  };
}
