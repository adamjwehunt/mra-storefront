import { ShopifyCartAdapter, type ShopifyCartConfig } from "./shopify";
import type { CartAdapter, CartResult } from "./types";

type CartEnvironment = Record<string, string | undefined>;

const unavailableCartAdapter: CartAdapter = {
  async getCart(): Promise<CartResult> { return { status: "unavailable", cart: null, message: "Cart setup is not available." }; },
  async createCart(): Promise<CartResult> { return { status: "unavailable", cart: null, message: "Cart setup is not available." }; },
  async addLines(): Promise<CartResult> { return { status: "unavailable", cart: null, message: "Cart setup is not available." }; },
  async updateLines(): Promise<CartResult> { return { status: "unavailable", cart: null, message: "Cart setup is not available." }; },
  async removeLines(): Promise<CartResult> { return { status: "unavailable", cart: null, message: "Cart setup is not available." }; },
};

export function getCartConfig(environment: CartEnvironment): ShopifyCartConfig | null {
  const storeDomain = environment.SHOPIFY_STORE_DOMAIN?.trim();
  const privateAccessToken = environment.SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN?.trim();
  if (!storeDomain || !privateAccessToken) return null;
  return { storeDomain, privateAccessToken, apiVersion: environment.SHOPIFY_STOREFRONT_API_VERSION?.trim() || undefined };
}

export function getCartAdapter(environment: CartEnvironment = process.env): CartAdapter {
  const config = getCartConfig(environment);
  return config ? new ShopifyCartAdapter(config) : unavailableCartAdapter;
}
