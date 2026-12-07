"use client";

import { CustomerErrorState } from "@/components/customer-error-state";

export default function ShopError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <CustomerErrorState
      eyebrow="Shop"
      title="The shop is temporarily unavailable."
      message="Please try again in a few minutes."
      retry={reset}
    />
  );
}
