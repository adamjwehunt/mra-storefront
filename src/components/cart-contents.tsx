"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { clearExpiredCartAction, removeCartLineAction, updateCartLineAction } from "@/app/cart/actions";
import { initialCartActionState } from "@/app/cart/action-state";
import type { CartLine, CartPreview, CartPreviewResult } from "@/lib/cart/types";
import type { Money } from "@/lib/catalog";
import { displayProductTitle, formatMoney } from "@/lib/catalog";
import { CartLineControls } from "./cart-line-controls";
import { publishCartStatus } from "./cart-status-events";

type CartLineChange = { type: "update"; id: string; quantity: number } | { type: "remove"; id: string };

function scaledLineTotal(price: Money, quantity: number): Money {
  return { amount: (Number(price.amount) * quantity).toFixed(2), currencyCode: price.currencyCode };
}

function applyCartLineChange(lines: CartLine[], change: CartLineChange): CartLine[] {
  if (change.type === "remove") return lines.filter((line) => line.id !== change.id);
  return lines.map((line) => line.id === change.id
    ? { ...line, quantity: change.quantity, cost: { totalAmount: scaledLineTotal(line.merchandise.price, change.quantity) } }
    : line);
}

// Inline so this change does not touch the shared stylesheet.
const SUMMARY_NOTE_STYLE = { margin: 0, color: "var(--muted)", fontSize: ".82rem" } as const;

export function CartContents({ result, checkoutEnabled = false }: { result: CartPreviewResult; checkoutEnabled?: boolean }) {
  useEffect(() => {
    if (result.status === "not-found") void clearExpiredCartAction();
  }, [result.status]);

  if (result.status === "unavailable" || result.status === "error") {
    return <div className="cart-state" role="alert"><p>{result.message || "The cart is not available right now."}</p><Link className="text-link" href="/shop">Browse the shop</Link></div>;
  }

  if (!result.cart || result.cart.lines.length === 0) {
    return <div className="cart-state"><p>Your cart is empty.</p><Link className="text-link" href="/shop">Continue shopping</Link></div>;
  }

  return <CartLineList cart={result.cart} checkoutEnabled={checkoutEnabled} />;
}

function CartLineList({ cart, checkoutEnabled }: { cart: CartPreview; checkoutEnabled: boolean }) {
  const [lines, applyOptimisticChange] = useOptimistic(cart.lines, applyCartLineChange);
  const [, startTransition] = useTransition();
  const [error, setError] = useState("");

  const updateQuantity = (line: CartLine, quantity: number) => {
    startTransition(async () => {
      applyOptimisticChange({ type: "update", id: line.id, quantity });
      const formData = new FormData();
      formData.set("lineId", line.id);
      formData.set("merchandiseId", line.merchandise.id);
      formData.set("quantity", String(quantity));
      const state = await updateCartLineAction(initialCartActionState, formData);
      if (state?.status === "success" && state.cart) { setError(""); publishCartStatus(state.cart); }
      else if (state?.status === "error") setError(state.message);
    });
  };

  const removeLine = (line: CartLine) => {
    startTransition(async () => {
      applyOptimisticChange({ type: "remove", id: line.id });
      const formData = new FormData();
      formData.set("lineId", line.id);
      const state = await removeCartLineAction(initialCartActionState, formData);
      if (state?.status === "success" && state.cart) { setError(""); publishCartStatus(state.cart); }
      else if (state?.status === "error") setError(state.message);
    });
  };

  if (lines.length === 0) {
    return <div className="cart-state"><p>Your cart is empty.</p><Link className="text-link" href="/shop">Continue shopping</Link></div>;
  }

  const subtotal: Money = {
    amount: lines.reduce((sum, line) => sum + Number(line.cost.totalAmount.amount), 0).toFixed(2),
    currencyCode: cart.cost.subtotalAmount.currencyCode,
  };

  return <div className="cart-layout">
    {error && <p role="alert" className="cart-feedback cart-feedback--error">{error}</p>}
    <ul className="cart-lines" aria-label="Cart items">
      {lines.map((line) => <li className="cart-line" key={line.id}>
        <Link className="cart-line__image" href={`/products/${line.merchandise.product.handle}`}>
          {line.merchandise.product.featuredImage ? <Image src={line.merchandise.product.featuredImage.url} alt={line.merchandise.product.featuredImage.alt} fill sizes="112px" /> : <span aria-hidden="true" />}
        </Link>
        <div className="cart-line__details">
          <Link href={`/products/${line.merchandise.product.handle}`}>{displayProductTitle(line.merchandise.product)}</Link>
          {line.merchandise.title !== "Default Title" && <p>{line.merchandise.title}</p>}
        </div>
        <CartLineControls line={line} onUpdateQuantity={updateQuantity} onRemove={removeLine} />
        <p className="cart-line__total">{formatMoney(line.cost.totalAmount)}</p>
      </li>)}
    </ul>
    <aside className="cart-summary">
      <div className="cart-summary__subtotal"><span>Subtotal</span><strong>{formatMoney(subtotal)}</strong></div>
      <p style={SUMMARY_NOTE_STYLE}>Shipping and tax calculated at checkout.</p>
      {checkoutEnabled
        ? <CheckoutForm />
        : <>
          <button type="button" className="cart-checkout-button" disabled>Checkout opening soon</button>
          <p style={SUMMARY_NOTE_STYLE}>We&rsquo;re finishing payment setup &mdash; your cart is saved.</p>
        </>}
    </aside>
  </div>;
}

/**
 * Same-origin form post. The server route validates the cart and answers with a
 * 303 to the Shopify checkout; the checkout URL itself never reaches the client.
 */
function CheckoutForm() {
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    // Returning via back/forward cache must not leave the button stuck.
    const reset = (event: PageTransitionEvent) => { if (event.persisted) setSubmitting(false); };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  return <form method="post" action="/api/checkout" onSubmit={(event) => { if (submitting) event.preventDefault(); else setSubmitting(true); }}>
    <button type="submit" className="cart-checkout-button" disabled={submitting} aria-disabled={submitting}>{submitting ? "Going to checkout…" : "Checkout"}</button>
  </form>;
}
