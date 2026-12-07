import type { CartHeaderSummary } from "@/lib/cart/header-summary";

export type CartActionState = {
  status: "idle" | "success" | "error";
  message: string;
  cart?: CartHeaderSummary;
};

export const initialCartActionState: CartActionState = { status: "idle", message: "" };
