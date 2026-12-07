import { NextResponse, type NextRequest } from "next/server";
import { isProbePath } from "@/lib/probe-paths";
import { mergedProductPath } from "@/lib/catalog/merged-handles";
import { isNoindexDeployment } from "@/lib/deploy-visibility";

const SECURITY_HEADERS = {
  "Content-Security-Policy": "base-uri 'self'; frame-ancestors 'none'; object-src 'none'",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
} as const;

function secure(request: NextRequest, response: NextResponse) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);

  // Scope HSTS to the real HTTPS hosts. Preview, test, and local hosts must not
  // teach browsers to force HTTPS for unrelated development environments.
  if (
    request.nextUrl.protocol === "https:" &&
    (request.nextUrl.hostname === "marisariveraart.com" || request.nextUrl.hostname === "www.marisariveraart.com")
  ) {
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  }

  return response;
}

// Edge middleware (not Node "proxy") so the OpenNext Cloudflare adapter can run it.
export function middleware(request: NextRequest) {
  const url = request.nextUrl;

  // 1. Reject unmistakable vulnerability-scanner probes (/.env, *.php, /.git, …)
  //    before any routing or React 404 rendering. A full rendered 404 (~19 KB)
  //    can exceed the Workers Free 10ms CPU limit; this returns a tiny plain-text
  //    404 with no framework internals and no hint that a file ever existed.
  //    Done first so probes on the www host are also rejected cheaply (not redirected).
  if (isProbePath(url.pathname)) {
    return secure(
      request,
      new NextResponse("Not Found", {
        status: 404,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
        },
      }),
    );
  }

  // 2. Canonical host is the apex. Permanently redirect any www.* host to it,
  //    preserving path and query. An archived product handle is mapped in the
  //    same hop so old www links do not take two redirects.
  const mergedPath = mergedProductPath(url.pathname);
  if (url.hostname.startsWith("www.")) {
    const target = new URL(url);
    target.hostname = url.hostname.slice(4);
    if (mergedPath) target.pathname = mergedPath;
    return secure(request, NextResponse.redirect(target, 301));
  }

  // 2b. Archived per-size duplicates permanently redirect to the kept product,
  //     preserving the query string.
  if (mergedPath) {
    const target = new URL(url);
    target.pathname = mergedPath;
    return secure(request, NextResponse.redirect(target, 301));
  }

  // 3. Development-only routes never exist in production.
  if (process.env.NODE_ENV !== "development" && url.pathname.startsWith("/dev/")) {
    return secure(request, new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } }));
  }

  // 4. Keep noindex deployments out of search indexes at *runtime*. Page
  //    metadata is baked when a static route is prerendered, so it reflects the
  //    build machine rather than the Worker this bundle was deployed to. This
  //    header reads the deployed Worker's SITE_NOINDEX var on every request and
  //    is therefore the authority for preview deployments.
  const response = NextResponse.next();
  if (isNoindexDeployment()) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return secure(request, response);
}

// Run on everything except Next internals and static assets (so the probe check
// and www redirect apply site-wide, while images/fonts/etc. are untouched).
export const config = {
  matcher: ["/((?!_next/|images/|favicon.ico).*)"],
};
