import { describe, expect, it } from "vitest";
import { cartActionErrorMessage, cartPreviewMessage } from "./action-errors";

describe("customer-safe cart error mapping", () => {
  it("maps expired, unavailable, sold-out, and quantity failures", () => {
    expect(cartActionErrorMessage({ status: "not-found" })).toContain("expired");
    expect(cartActionErrorMessage({ status: "unavailable" })).toBe("The cart is not available right now.");
    expect(cartActionErrorMessage({ status: "error", message: "The selected variant is sold out." })).toBe("That option is no longer available.");
    expect(cartActionErrorMessage({ status: "error", message: "Quantity exceeds inventory." })).toBe("That quantity is not available.");
  });

  it("never returns unknown transport, GraphQL, token, or checkout details", () => {
    const secret = "token=private checkoutUrl=https://checkout.test GraphQL exploded";
    expect(cartActionErrorMessage({ status: "error", message: secret })).toBe("Your cart could not be updated. Please try again.");
    expect(cartPreviewMessage({ status: "error", message: secret })).toBe("The cart could not be loaded. Please try again.");
    expect(JSON.stringify([cartActionErrorMessage({ status: "error", message: secret }), cartPreviewMessage({ status: "error", message: secret })])).not.toContain("private");
  });
});
