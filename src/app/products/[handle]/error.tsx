"use client";

import { CustomerErrorState } from "@/components/customer-error-state";

export default function ProductError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <CustomerErrorState
      title="This item is temporarily unavailable."
      message="Please try again, or return to the shop to keep browsing."
      retry={reset}
      actionHref="/shop"
      actionLabel="Back to the shop"
    />
  );
}
