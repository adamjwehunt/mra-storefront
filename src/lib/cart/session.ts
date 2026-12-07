export const CART_COOKIE = "mra_cart_id";
export const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export type CartSession = {
  cartId?: string;
  saveCartId(cartId: string): void;
  clearCartId(): void;
};

export function cartCookieOptions(isProduction = process.env.NODE_ENV === "production") {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProduction,
    path: "/",
    maxAge: CART_COOKIE_MAX_AGE,
  };
}
