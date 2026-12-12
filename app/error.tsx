"use client";

import { useEffect } from "react";

export default function StorefrontError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main role="alert">
      <h1>Unable to load the MONABAH storefront</h1>
      <p>
        The store catalog may be temporarily unavailable. Please try again in a
        moment.
      </p>
      <p>
        If the problem continues, check that the Neon database is available and
        that DATABASE_URL is configured.
      </p>
      <button type="button" onClick={retry}>
        Try again
      </button>
    </main>
  );
}
