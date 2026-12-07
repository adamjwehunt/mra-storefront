import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { cartHeaderSummary, getCartAdapter, EMPTY_CART_SUMMARY, UNAVAILABLE_CART_SUMMARY } from "@/lib/cart";
import { CART_COOKIE } from "@/lib/cart/session";

// Per-visitor state read from an HTTP-only cookie: never prerendered, never
// cached, never shared. The public pages are static/ISR; this endpoint is the
// one dynamic hole the header fills in after hydration.
export const dynamic = "force-dynamic";

export async function GET() {
  const cookieStore = await cookies();
  const cartId = cookieStore.get(CART_COOKIE)?.value;
  if (!cartId) return json(EMPTY_CART_SUMMARY);

  try {
    const result = await getCartAdapter().getCart(cartId);
    // An expired cart must not keep the stale cookie: clear it so the next add starts fresh.
    if (result.status === "not-found") cookieStore.delete(CART_COOKIE);
    return json(cartHeaderSummary(result));
  } catch {
    // A cart lookup failure must not break the header on an otherwise fine page.
    return json(UNAVAILABLE_CART_SUMMARY);
  }
}

function json(body: unknown) {
  return NextResponse.json(body, {
    headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}
