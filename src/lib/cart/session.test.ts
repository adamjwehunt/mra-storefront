import { describe, expect, it } from "vitest";
import { CART_COOKIE, CART_COOKIE_MAX_AGE, cartCookieOptions } from "./session";

describe("cart session", () => {
  it("uses an HTTP-only, same-site cookie with a production-only secure flag", () => {
    expect(CART_COOKIE).toBe("mra_cart_id");
    expect(cartCookieOptions(false)).toEqual({ httpOnly: true, sameSite: "lax", secure: false, path: "/", maxAge: CART_COOKIE_MAX_AGE });
    expect(cartCookieOptions(true)).toMatchObject({ httpOnly: true, sameSite: "lax", secure: true });
  });
});
