"use client";

import { CustomerErrorState } from "@/components/customer-error-state";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <CustomerErrorState
          title="The site is temporarily unavailable."
          message="Please try again in a moment."
          retry={reset}
        />
      </body>
    </html>
  );
}
