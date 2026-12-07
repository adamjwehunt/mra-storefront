import type { Cart, CartAdapter, CartLineInput, CartLineUpdate, CartResult } from "./types";
import { STOREFRONT_API_VERSION, STOREFRONT_REQUEST_TIMEOUT_MS, type ShopifyStorefrontConfig } from "@/lib/catalog/shopify";

type StorefrontMoney = { amount: string; currencyCode: string };
type StorefrontImage = { url: string; altText: string | null; width: number | null; height: number | null };
type StorefrontCart = {
  id: string;
  checkoutUrl: string;
  totalQuantity: number;
  lines: { nodes: Array<{
    id: string;
    quantity: number;
    merchandise: { id: string; title: string; price: StorefrontMoney; product: { title: string; handle: string; featuredImage: StorefrontImage | null } };
    cost: { totalAmount: StorefrontMoney };
  }> };
  cost: { subtotalAmount: StorefrontMoney; totalAmount: StorefrontMoney };
};

type StorefrontResponse<T> = {
  data?: T;
  errors?: Array<{ message: string }>;
};

type CartOperation = { cart: StorefrontCart | null; userErrors: Array<{ code?: string | null; field?: string[] | null; message: string }> };

const cartFields = `
  id
  checkoutUrl
  totalQuantity
  lines(first: 100) {
    nodes {
      id
      quantity
      merchandise {
        ... on ProductVariant {
          id
          title
          price { amount currencyCode }
          product {
            title
            handle
            featuredImage { url altText width height }
          }
        }
      }
      cost { totalAmount { amount currencyCode } }
    }
  }
  cost {
    subtotalAmount { amount currencyCode }
    totalAmount { amount currencyCode }
  }
`;

const operations = {
  getCart: `query Cart($id: ID!) { cart(id: $id) { ${cartFields} } }`,
  createCart: `mutation CartCreate($input: CartInput) { cartCreate(input: $input) { cart { ${cartFields} } userErrors { code field message } } }`,
  addLines: `mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) { cartLinesAdd(cartId: $cartId, lines: $lines) { cart { ${cartFields} } userErrors { code field message } } }`,
  updateLines: `mutation CartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) { cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { ${cartFields} } userErrors { code field message } } }`,
  removeLines: `mutation CartLinesRemove($cartId: ID!, $lineIds: [ID!]!) { cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { cart { ${cartFields} } userErrors { code field message } } }`,
};

function mapCart(cart: StorefrontCart): Cart {
  return {
    id: cart.id,
    checkoutUrl: cart.checkoutUrl,
    totalQuantity: cart.totalQuantity,
    lines: cart.lines.nodes.map((line) => ({
      id: line.id,
      quantity: line.quantity,
      merchandise: {
        id: line.merchandise.id,
        title: line.merchandise.title,
        price: line.merchandise.price,
        product: {
          title: line.merchandise.product.title,
          handle: line.merchandise.product.handle,
          featuredImage: line.merchandise.product.featuredImage && {
            url: line.merchandise.product.featuredImage.url,
            alt: line.merchandise.product.featuredImage.altText ?? line.merchandise.product.title,
            width: line.merchandise.product.featuredImage.width,
            height: line.merchandise.product.featuredImage.height,
          },
        },
      },
      cost: line.cost,
    })),
    cost: cart.cost,
  };
}

const MISSING_CART_MESSAGE = "This cart is no longer available.";

/** Shopify reports an expired or unknown cart as a userError (code INVALID) rather than a transport error. */
function isMissingCartError(error: { code?: string | null; message: string }) {
  if (error.code === "CART_NOT_FOUND" || error.code === "NOT_FOUND") return true;
  return /\bcart\b.*\b(does not exist|doesn't exist|not found|no longer|expired)\b/i.test(error.message);
}

function unavailable(message: string): CartResult {
  return { status: "unavailable", cart: null, message };
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
export type ShopifyCartConfig = Partial<ShopifyStorefrontConfig>;

/**
 * Server-only Storefront cart transport. It is deliberately not wired to a
 * page or action until the separate ordering-approval checkpoint is met.
 */
export class ShopifyCartAdapter implements CartAdapter {
  constructor(
    private readonly config: ShopifyCartConfig,
    private readonly fetcher: FetchLike = fetch,
  ) {}

  async getCart(cartId: string): Promise<CartResult> {
    const response = await this.request<{ cart: StorefrontCart | null }>(operations.getCart, { id: cartId });
    if ("status" in response) return response;
    return response.data.cart ? { status: "ready", cart: mapCart(response.data.cart) } : { status: "not-found", cart: null, message: "This cart is no longer available." };
  }

  async createCart(lines: CartLineInput[] = []): Promise<CartResult> {
    return this.mutate("cartCreate", operations.createCart, { input: lines.length ? { lines } : {} });
  }

  async addLines(cartId: string, lines: CartLineInput[]): Promise<CartResult> {
    return this.mutate("cartLinesAdd", operations.addLines, { cartId, lines });
  }

  async updateLines(cartId: string, lines: CartLineUpdate[]): Promise<CartResult> {
    return this.mutate("cartLinesUpdate", operations.updateLines, { cartId, lines });
  }

  async removeLines(cartId: string, lineIds: string[]): Promise<CartResult> {
    return this.mutate("cartLinesRemove", operations.removeLines, { cartId, lineIds });
  }

  private async mutate(operation: "cartCreate" | "cartLinesAdd" | "cartLinesUpdate" | "cartLinesRemove", query: string, variables: Record<string, unknown>): Promise<CartResult> {
    const response = await this.request<Record<string, CartOperation>>(query, variables);
    if ("status" in response) return response;
    const result = response.data[operation];
    if (!result) return { status: "error", cart: null, message: "The cart service returned an incomplete response." };
    const userErrors = result.userErrors ?? [];
    // Mutations on an existing cart: a missing/expired cart is "not-found" so the
    // service can clear the cookie and recreate or tell the customer.
    if (operation !== "cartCreate" && userErrors.some(isMissingCartError)) return { status: "not-found", cart: null, message: MISSING_CART_MESSAGE };
    if (userErrors.length > 0) return { status: "error", cart: result.cart ? mapCart(result.cart) : null, message: userErrors.map((error) => error.message).join(" ") };
    if (result.cart) return { status: "ready", cart: mapCart(result.cart) };
    // A null cart with no userErrors on an existing-cart mutation means the cart is gone.
    return operation === "cartCreate" ? { status: "error", cart: null, message: "The cart could not be updated." } : { status: "not-found", cart: null, message: MISSING_CART_MESSAGE };
  }

  private async request<T>(query: string, variables: Record<string, unknown>): Promise<{ data: T } | CartResult> {
    const { storeDomain, privateAccessToken, apiVersion = STOREFRONT_API_VERSION } = this.config;
    if (!storeDomain || !privateAccessToken) return unavailable("Cart setup is not available.");

    try {
      const domain = storeDomain.replace(/^https?:\/\//, "").replace(/\/$/, "");
      const response = await this.fetcher(`https://${domain}/api/${apiVersion}/graphql.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Shopify-Storefront-Private-Token": privateAccessToken },
        signal: AbortSignal.timeout(STOREFRONT_REQUEST_TIMEOUT_MS),
        body: JSON.stringify({ query, variables }),
      });
      const payload = await response.json() as StorefrontResponse<T>;
      if (!response.ok || payload.errors?.length) return { status: "error", cart: null, message: payload.errors?.map((error) => error.message).join(" ") || "The cart service is unavailable." };
      if (!payload.data) return { status: "error", cart: null, message: "The cart service returned no data." };
      return { data: payload.data };
    } catch {
      return { status: "error", cart: null, message: "The cart service could not be reached." };
    }
  }
}
