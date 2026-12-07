"use client";

import { X } from "lucide-react";
import { MAX_CART_QUANTITY } from "@/lib/cart/product";
import { displayProductTitle } from "@/lib/catalog";
import type { CartLine } from "@/lib/cart/types";
import { QuantityStepper } from "./quantity-stepper";

export function CartLineControls({ line, onUpdateQuantity, onRemove }: {
  line: CartLine;
  onUpdateQuantity: (line: CartLine, quantity: number) => void;
  onRemove: (line: CartLine) => void;
}) {
  return <>
    <div className="cart-line__quantity">
      <QuantityStepper value={line.quantity} max={MAX_CART_QUANTITY} onChange={(quantity) => onUpdateQuantity(line, quantity)} label={`Quantity for ${displayProductTitle(line.merchandise.product)}`} />
    </div>
    <div className="cart-line__remove">
      <button type="button" aria-label={`Remove ${displayProductTitle(line.merchandise.product)} from cart`} onClick={() => onRemove(line)}><X size={17} aria-hidden="true" /><span className="sr-only">Remove {displayProductTitle(line.merchandise.product)}</span></button>
    </div>
  </>;
}
