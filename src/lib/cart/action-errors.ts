import type { CartResult } from "./types";

const GENERIC_UPDATE_ERROR = "Your cart could not be updated. Please try again.";

export function cartActionErrorMessage(result: Pick<CartResult, "status" | "message">) {
  if (result.status === "unavailable") return "The cart is not available right now.";
  if (result.status === "not-found") return "Your cart expired. Please add your items again from the shop.";
  const message = result.message?.toLocaleLowerCase("en-US") ?? "";
  if (/sold out|not available|unavailable|cannot be purchased/.test(message)) return "That option is no longer available.";
  if (/quantity|maximum|minimum|inventory/.test(message)) return "That quantity is not available.";
  return GENERIC_UPDATE_ERROR;
}

export function cartPreviewMessage(result: Pick<CartResult, "status" | "message">) {
  if (result.status === "ready") return undefined;
  if (result.status === "not-found") return "Your previous cart expired.";
  return result.status === "unavailable" ? "The cart is not available right now." : "The cart could not be loaded. Please try again.";
}
