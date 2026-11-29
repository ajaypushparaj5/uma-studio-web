import type { APIRoute } from "astro";
import { createPublishableClient, isSupabaseConfigured } from "../../lib/supabaseServer";

const VALID_SLOT_DURATIONS = new Set(["1hr", "3hr_halfday", "fullday"]);
const VALID_SLOT_TIMINGS = new Set(["morning", "evening", "day_shoot"]);
const VALID_SHOOT_TYPES = new Set(["couple", "family", "individual"]);
const VALID_SERVICE_SCOPES = new Set([
  "photography",
  "videography",
  "drone_shoot",
  "photo_video",
  "photo_drone",
  "video_drone",
  "photo_drone_video",
]);

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function normalizeWhatsapp(rawInput: string): string | null {
  const stripped = rawInput.trim().replace(/[\s\-().]/g, "");
  if (!stripped) return null;

  let digits = stripped;
  if (digits.startsWith("+")) {
    digits = digits.slice(1);
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0") && digits.length === 11) {
    // 0XXXXXXXXXX -> India 91XXXXXXXXXX
    digits = "91" + digits.slice(1);
  } else if (digits.length === 10 && /^[6-9]/.test(digits)) {
    // 10-digit Indian mobile number -> prepend 91
    digits = "91" + digits;
  }

  if (!/^[1-9][0-9]{7,14}$/.test(digits)) {
    return null;
  }
  return `+${digits}`;
}

export const POST: APIRoute = async ({ request }) => {
  if (!isSupabaseConfigured()) {
    return new Response(
      JSON.stringify({
        success: false,
        error:
          "Studio booking system is not configured yet. Please reach out on WhatsApp directly.",
      }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ success: false, error: "Invalid request payload." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const whatsappRaw =
    typeof body.whatsapp === "string" ? body.whatsapp.trim() : "";
  const shootDateRaw =
    typeof body.shoot_date === "string" ? body.shoot_date.trim() : "";
  const dateFlexible = Boolean(body.date_flexible);
  const slotDuration =
    typeof body.slot_duration === "string" ? body.slot_duration : "";
  const slotTiming =
    typeof body.slot_timing === "string" ? body.slot_timing : "";
  const shootType = typeof body.shoot_type === "string" ? body.shoot_type : "";
  const serviceScope =
    typeof body.service_scope === "string" ? body.service_scope : "";
  const locationPreference =
    typeof body.location_preference === "string"
      ? body.location_preference.trim().slice(0, 120)
      : null;
  const stayLocation =
    typeof body.stay_location === "string"
      ? body.stay_location.trim().slice(0, 140)
      : null;
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";
  const source =
    typeof body.source === "string" && /^[a-z0-9_-]{1,30}$/i.test(body.source)
      ? body.source.toLowerCase()
      : "web";
  const consentGiven = body.consent_given === true;

  let peopleCount: number | null = null;
  if (
    body.people_count !== undefined &&
    body.people_count !== null &&
    body.people_count !== ""
  ) {
    const parsed = Number(body.people_count);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Number of people must be between 1 and 100.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    peopleCount = parsed;
  }

  // Validate required fields
  if (name.length < 2 || name.length > 120) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Please enter your full name (2–120 characters).",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const normalizedWhatsapp = normalizeWhatsapp(whatsappRaw);
  if (!normalizedWhatsapp) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Please enter a valid WhatsApp number (e.g. +91 98765 43210).",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  let shootDate: string | null = null;
  if (!dateFlexible && shootDateRaw) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(shootDateRaw)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Please pick a valid shoot date or check 'I'm flexible'.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    shootDate = shootDateRaw;
  } else if (!dateFlexible && !shootDateRaw) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Please select a shoot date or mark your dates as flexible.",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!VALID_SLOT_DURATIONS.has(slotDuration)) {
    return new Response(
      JSON.stringify({ success: false, error: "Please select a slot duration." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!VALID_SLOT_TIMINGS.has(slotTiming)) {
    return new Response(
      JSON.stringify({ success: false, error: "Please select a slot timing." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!VALID_SHOOT_TYPES.has(shootType)) {
    return new Response(
      JSON.stringify({ success: false, error: "Please select a shoot type." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!VALID_SERVICE_SCOPES.has(serviceScope)) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Please select your service scope.",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (countWords(notes) > 200) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "'Something we should know' must be 200 words or fewer.",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!consentGiven) {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Please confirm consent so we can contact you on WhatsApp.",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const supabase = createPublishableClient();

  // NOTE: Do NOT call .select() after .insert() because anon only has INSERT privilege (least privilege RLS).
  const { error } = await supabase.from("enquiries").insert([
    {
      name,
      whatsapp: normalizedWhatsapp,
      shoot_date: shootDate,
      slot_duration: slotDuration,
      slot_timing: slotTiming,
      shoot_type: shootType,
      service_scope: serviceScope,
      location_preference: locationPreference || null,
      people_count: peopleCount,
      stay_location: stayLocation || null,
      notes: notes || null,
      source,
      consent_given: true,
    },
  ]);

  if (error) {
    console.error("Supabase enquiry insert failed:", error.message);
    return new Response(
      JSON.stringify({
        success: false,
        error:
          "Could not save your enquiry right now. Please try again or message us on WhatsApp.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(JSON.stringify({ success: true }), {
    status: 201,
    headers: { "Content-Type": "application/json" },
  });
};
