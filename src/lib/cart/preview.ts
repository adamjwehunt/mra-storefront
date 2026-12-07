import type { CartPreviewResult, CartResult } from "./types";
import { cartPreviewMessage } from "./action-errors";

/** Removes the checkout URL before cart data crosses the server/client boundary. */
export function cartPreviewForClient(result: CartResult): CartPreviewResult {
  const message = cartPreviewMessage(result);
  if (!result.cart) return message ? { ...result, message } : result;
  const { checkoutUrl, ...cart } = result.cart;
  void checkoutUrl;
  return message ? { ...result, message, cart } : { ...result, cart };
}
