"use client";

import { CustomerErrorState } from "@/components/customer-error-state";

export default function RootError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <CustomerErrorState
      title="This page is temporarily unavailable."
      message="Please try again. You can also return to the artwork while the page recovers."
      retry={reset}
    />
  );
}
