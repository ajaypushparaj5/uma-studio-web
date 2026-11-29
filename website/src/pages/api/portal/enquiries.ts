import type { APIRoute } from "astro";
import { verifyAdminSession } from "../../../lib/supabaseServer";

const VALID_STATUSES = new Set([
  "new",
  "contacted",
  "quote_sent",
  "booked",
  "in_progress",
  "editing",
  "completed",
  "delivered",
  "cancelled",
]);

export const GET: APIRoute = async ({ cookies }) => {
  const session = await verifyAdminSession(cookies);
  if (!session.authenticated || !session.client) {
    return new Response(
      JSON.stringify({ success: false, error: "Unauthorized" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  const { data, error } = await session.client
    .from("enquiries")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(JSON.stringify({ success: true, enquiries: data ?? [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

export const PATCH: APIRoute = async ({ request, cookies }) => {
  const session = await verifyAdminSession(cookies);
  if (!session.authenticated || !session.client) {
    return new Response(
      JSON.stringify({ success: false, error: "Unauthorized" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ success: false, error: "Invalid JSON payload." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return new Response(
      JSON.stringify({ success: false, error: "Valid booking id is required." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const updates: Record<string, unknown> = {};

  if (body.status !== undefined) {
    if (typeof body.status !== "string" || !VALID_STATUSES.has(body.status)) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid project status." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    updates.status = body.status;
  }

  if (body.quoted_price !== undefined) {
    if (body.quoted_price === null || body.quoted_price === "") {
      updates.quoted_price = null;
    } else {
      const price = Number(body.quoted_price);
      if (Number.isNaN(price) || price < 0) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Quoted price must be 0 or greater.",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
      updates.quoted_price = Number(price.toFixed(2));
    }
  }

  if (body.advance_paid !== undefined) {
    const advance =
      body.advance_paid === null || body.advance_paid === ""
        ? 0
        : Number(body.advance_paid);
    if (Number.isNaN(advance) || advance < 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Advance paid must be 0 or greater.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    updates.advance_paid = Number(advance.toFixed(2));
  }

  if (body.admin_notes !== undefined) {
    updates.admin_notes =
      typeof body.admin_notes === "string" ? body.admin_notes.trim() || null : null;
  }

  if (Object.keys(updates).length === 0) {
    return new Response(
      JSON.stringify({ success: false, error: "No fields provided to update." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const { data, error } = await session.client
    .from("enquiries")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(JSON.stringify({ success: true, enquiry: data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
