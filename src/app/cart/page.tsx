import type { Metadata } from "next";
import { cartPreviewForClient, getCartAdapter, type CartResult } from "@/lib/cart";
import { CART_COOKIE } from "@/lib/cart/session";
import { cookies } from "next/headers";
import { CartContents } from "@/components/cart-contents";
import { checkoutStatus } from "@/lib/checkout/config";

export const metadata: Metadata = { title: "Cart", robots: { index: false, follow: false } };
async function getCartForPage(): Promise<CartResult> {
  const cartId = (await cookies()).get(CART_COOKIE)?.value;
  if (!cartId) return { status: "ready", cart: null };
  try {
    return await getCartAdapter().getCart(cartId);
  } catch {
    return { status: "unavailable", cart: null };
  }
}

const CHECKOUT_NOTICES: Record<string, string> = {
  unavailable: "Checkout isn't available right now. Your cart is saved — please try again in a moment.",
  empty: "Your cart is empty, so there is nothing to check out yet.",
  expired: "Your cart has expired. Please add your items again.",
};

export default async function CartPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const reason = Array.isArray(params.checkout) ? params.checkout[0] : params.checkout;
  const notice = reason && Object.hasOwn(CHECKOUT_NOTICES, reason) ? CHECKOUT_NOTICES[reason] : null;
  const result = await getCartForPage();
  return <section className="shell page-section cart-page">
    <h1>Shopping cart</h1>
    {notice && <p role="status" className="cart-feedback cart-feedback--error">{notice}</p>}
    <CartContents result={cartPreviewForClient(result)} checkoutEnabled={checkoutStatus().enabled} />
  </section>;
}
