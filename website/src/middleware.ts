import { defineMiddleware } from "astro:middleware";
import { getPortalSlug } from "./lib/supabaseServer";

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  // Hard block predictable /admin paths — nobody can access via domain.com/admin
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return new Response("Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  const response = await next();

  const portalSlug = getPortalSlug();
  if (
    pathname.startsWith(`/${portalSlug}`) ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/portal")
  ) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  }

  return response;
});
