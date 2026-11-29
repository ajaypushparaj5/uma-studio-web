import type { APIRoute } from "astro";
import {
  clearAuthCookies,
  createAuthenticatedClient,
  createPublishableClient,
  getAdminEmail,
  isSupabaseConfigured,
  setAuthCookies,
} from "../../../lib/supabaseServer";

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isSupabaseConfigured()) {
    return new Response(
      JSON.stringify({
        success: false,
        error:
          "Supabase environment variables are not configured in .env yet.",
      }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ success: false, error: "Invalid request body." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Email and password are required.",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Optional strict single-owner email match from .env
  const expectedEmail = getAdminEmail();
  if (expectedEmail && email !== expectedEmail) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Access denied. This account is not authorized for the studio dashboard.",
      }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  const pubClient = createPublishableClient();
  const { data, error } = await pubClient.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session || !data.user) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error?.message || "Invalid email or password.",
      }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  // Verify the authenticated user is listed in studio_admins
  const authClient = createAuthenticatedClient(data.session.access_token);
  const { data: adminRow, error: adminErr } = await authClient
    .from("studio_admins")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (adminErr || !adminRow) {
    clearAuthCookies(cookies);
    return new Response(
      JSON.stringify({
        success: false,
        error:
          "Signed in, but your user is not listed in the studio_admins table. Run Step 2 in supabase-schema.md to grant dashboard access.",
      }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  setAuthCookies(
    cookies,
    data.session.access_token,
    data.session.refresh_token
  );

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
