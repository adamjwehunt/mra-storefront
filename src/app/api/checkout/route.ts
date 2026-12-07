import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getCartAdapter } from "@/lib/cart";
import { CART_COOKIE } from "@/lib/cart/session";
import { checkoutStatus, isAllowedCheckoutUrl } from "@/lib/checkout/config";

// Per-visitor and never cacheable. While checkout is disabled this route is
// indistinguishable from one that does not exist.
export const dynamic = "force-dynamic";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

type CheckoutFailure = "unavailable" | "empty" | "expired";

/**
 * A normal browser form post (Accept includes text/html) gets sent back to the
 * cart with a readable message instead of raw JSON. Other callers keep JSON.
 */
function failure(request: NextRequest, reason: CheckoutFailure, error: string, status: number) {
  if ((request.headers.get("accept") ?? "").includes("text/html")) {
    return NextResponse.redirect(new URL(`/cart?checkout=${reason}`, request.url), { status: 303, headers: PRIVATE_HEADERS });
  }
  return NextResponse.json({ error }, { status, headers: PRIVATE_HEADERS });
}

/**
 * Private checkout handoff. Dark (404) unless `checkoutStatus().enabled`.
 *
 * Every guard below is active whenever the route is reachable; the flag is what
 * keeps the route dark until checkout is deliberately enabled.
 *
 * Deliberately POST-only and same-origin: a checkout handoff must not be
 * reachable by a cross-site GET, a prefetch, or a crawler.
 */
export async function POST(request: NextRequest) {
  const status = checkoutStatus();
  // 404, not 403: a disabled checkout should not advertise that it exists.
  if (!status.enabled) return NextResponse.json({ error: "not found" }, { status: 404, headers: PRIVATE_HEADERS });

  // Same-origin only. A cross-site form post must not be able to start checkout.
  const origin = request.headers.get("origin");
  if (origin && new URL(request.url).origin !== origin) {
    return NextResponse.json({ error: "bad origin" }, { status: 403, headers: PRIVATE_HEADERS });
  }

  const cartId = (await cookies()).get(CART_COOKIE)?.value;
  if (!cartId) return failure(request, "empty", "no cart", 409);

  let result: Awaited<ReturnType<ReturnType<typeof getCartAdapter>["getCart"]>>;
  try {
    result = await getCartAdapter().getCart(cartId);
  } catch {
    return failure(request, "unavailable", "cart unavailable", 409);
  }
  if (result.status === "not-found") return failure(request, "expired", "cart expired", 409);
  if (result.status !== "ready" || !result.cart) return failure(request, "unavailable", "cart unavailable", 409);
  // An empty cart must never reach checkout.
  if (result.cart.totalQuantity < 1) {
    return failure(request, "empty", "cart is empty", 409);
  }

  // The Storefront-issued URL is validated against an allowlisted host before a
  // customer is sent anywhere, so an unexpected response cannot become an open
  // redirect. The URL is never logged and never returned in a body.
  if (!isAllowedCheckoutUrl(result.cart.checkoutUrl, status.checkoutHost)) {
    return failure(request, "unavailable", "checkout unavailable", 502);
  }

  return NextResponse.redirect(result.cart.checkoutUrl, { status: 303, headers: PRIVATE_HEADERS });
}
