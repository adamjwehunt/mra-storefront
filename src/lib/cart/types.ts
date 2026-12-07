import type { CatalogImage, Money } from "@/lib/catalog";

export type CartStatus = "ready" | "not-found" | "unavailable" | "error";

export type CartLineInput = {
  merchandiseId: string;
  quantity: number;
};

export type CartLineUpdate = {
  id: string;
  merchandiseId?: string;
  quantity: number;
};

export type CartLine = {
  id: string;
  quantity: number;
  merchandise: {
    id: string;
    title: string;
    product: { title: string; handle: string; featuredImage: CatalogImage | null };
    price: Money;
  };
  cost: { totalAmount: Money };
};

export type Cart = {
  id: string;
  checkoutUrl: string;
  totalQuantity: number;
  lines: CartLine[];
  cost: { subtotalAmount: Money; totalAmount: Money };
};

export type CartResult = {
  status: CartStatus;
  cart: Cart | null;
  message?: string;
};

export type CartPreview = Omit<Cart, "checkoutUrl">;

export type CartPreviewResult = Omit<CartResult, "cart"> & {
  cart: CartPreview | null;
};

export type CartAdapter = {
  getCart(cartId: string): Promise<CartResult>;
  createCart(lines?: CartLineInput[]): Promise<CartResult>;
  addLines(cartId: string, lines: CartLineInput[]): Promise<CartResult>;
  updateLines(cartId: string, lines: CartLineUpdate[]): Promise<CartResult>;
  removeLines(cartId: string, lineIds: string[]): Promise<CartResult>;
};
