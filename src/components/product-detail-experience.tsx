"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { useActionState, useEffect, useId, useState } from "react";
import { ProductImageGallery } from "@/components/product-image-gallery";
import { displayProductTitle, formatMoney, formatPriceRange, getOptionNames, initialSelection, isDefaultTitleVariant, isOptionValueSelectable, orderedOptionValues, selectedVariant, selectOptionValue, type CatalogProduct } from "@/lib/catalog";
import type { SelectedOptions } from "@/lib/catalog/variants";
import { cartLineInputForProduct, MAX_CART_QUANTITY } from "@/lib/cart/product";
import { productFormat, productSize } from "@/lib/catalog/product-presentation";
import { presentProductDescription } from "@/lib/catalog/product-description";
import { addCartLineAction } from "@/app/cart/actions";
import { initialCartActionState } from "@/app/cart/action-state";
import { publishCartStatus } from "./cart-status-events";
import { ProductShareControls } from "./product-share-controls";
import { QuantityStepper } from "./quantity-stepper";

const OPTION_HELP: Record<string, string> = {
  size: "Print size in inches.",
  border: "Border: printed with a ¼-inch white margin. No Border: the art fills the paper.",
};

export function ProductDetailExperience({ product }: { product: CatalogProduct }) {
  const isDefaultVariant = isDefaultTitleVariant(product);
  const [selection, setSelection] = useState<SelectedOptions>(() => initialSelection(product.variants));
  const variant = selectedVariant(product.variants, selection) ?? product.variants[0] ?? null;
  const optionNames = getOptionNames(product.variants);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [submittedKey, setSubmittedKey] = useState<string | null>(null);
  const helpIdPrefix = useId();
  const [cartState, cartAction, cartPending] = useActionState(addCartLineAction, initialCartActionState);
  const cartLine = cartLineInputForProduct(product, selection, quantity);
  const hasVariants = product.variants.length > 0;
  const lineKey = `${cartLine?.merchandiseId ?? ""}:${quantity}`;
  // The confirmation stays until the selection or quantity changes.
  const added = cartState.status === "success" && submittedKey === lineKey;
  useEffect(() => {
    if (cartState.status === "success" && cartState.cart) publishCartStatus(cartState.cart);
  }, [cartState]);
  useEffect(() => {
    if (cartState.status !== "success") return;
    const showAdded = window.setTimeout(() => setJustAdded(true), 0);
    const reset = window.setTimeout(() => setJustAdded(false), 1800);
    return () => { window.clearTimeout(showAdded); window.clearTimeout(reset); };
  }, [cartState.status, cartState.message]);

  const size = productSize(variant);

  return (
    <div className="product-detail">
      <ProductImageGallery key={variant?.image?.url ?? "product-images"} images={product.images} selectedImageUrl={variant?.image?.url} />
      <div className="product-detail__meta">
        <h1>{displayProductTitle(product)}</h1>
        <p className="price">{variant ? formatMoney(variant.price) : formatPriceRange(product.priceRange)}</p>
        {size && <p className="product-spec">{size}</p>}
        <p className="product-spec product-spec--format">{productFormat(product)}</p>
        {!isDefaultVariant && optionNames.length > 0 && <div className="variant-options">
          {optionNames.map((optionName) => {
            const help = OPTION_HELP[optionName.trim().toLowerCase()];
            const helpId = `${helpIdPrefix}-${optionName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}-help`;
            return (
              <fieldset className="variant-option" key={optionName} aria-describedby={help ? helpId : undefined}>
                <legend>{optionName}</legend>
                {help && <p className="variant-option__help" id={helpId}>{help}</p>}
                <div className="variant-option-values">
                  {orderedOptionValues(product.variants, optionName).map((optionValue) => {
                    const selectable = isOptionValueSelectable(product.variants, selection, optionName, optionValue);
                    const selected = selection[optionName] === optionValue;
                    return <button type="button" key={optionValue} aria-pressed={selected} disabled={!selectable} onClick={() => setSelection((current) => selectOptionValue(product.variants, current, optionName, optionValue))}>{selected && <Check size={14} aria-hidden="true" />}{optionValue}</button>;
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>}
        {variant && !variant.availableForSale && <p className="availability-note">{variant.selectedOptions.some((option) => option.name.trim().toLowerCase() === "size") ? "This size is sold out for now." : "This option is currently unavailable."}</p>}
        {!product.availableForSale && <p className="availability-note">Sold out for now.</p>}
        {product.availableForSale && !hasVariants && <p className="availability-note">This item is currently unavailable.</p>}
        {product.availableForSale && hasVariants && <form action={cartAction} className="add-to-cart-form" aria-busy={cartPending} onSubmit={() => setSubmittedKey(lineKey)}>
          <input type="hidden" name="merchandiseId" value={cartLine?.merchandiseId ?? ""} />
          <input type="hidden" name="quantity" value={quantity} />
          <div className="add-to-cart-form__quantity">
            <span id="product-quantity-label">Quantity</span>
            <QuantityStepper value={quantity} max={MAX_CART_QUANTITY} onChange={setQuantity} label="Quantity" />
          </div>
          <button type="submit" className="add-to-cart-form__submit" disabled={!cartLine || cartPending}>{cartPending ? "Adding…" : justAdded ? "Added!" : "Add to cart"}</button>
          <p className="cart-feedback cart-feedback--success" role="status" aria-live="polite">{added && <>Added to cart · <Link className="cart-feedback__link" href="/cart">View cart</Link></>}</p>
          {cartState.status === "error" && <p className="cart-feedback cart-feedback--error" role="alert">{cartState.message}</p>}
        </form>}
        {product.descriptionHtml ? (
          // Rich description markup comes from the Storefront API, never a browser form input.
          <div className="product-description" dangerouslySetInnerHTML={{ __html: presentProductDescription(product.descriptionHtml) }} />
        ) : product.description ? <p className="product-description">{product.description}</p> : null}
        <ProductShareControls title={displayProductTitle(product)} />
      </div>
    </div>
  );
}
