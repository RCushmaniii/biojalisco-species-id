"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/**
 * Last-resort boundary: renders when the root layout itself throws, so it
 * cannot rely on the layout, the providers or globals.css. Styles are inline
 * for that reason. Bilingual in one screen because the language context is
 * not available here either.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0E0C08",
          color: "#EDE3C8",
          fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
          padding: "2rem",
        }}
      >
        <main style={{ maxWidth: 460, textAlign: "center" }}>
          <h1
            style={{
              fontSize: "1.6rem",
              margin: "0 0 0.75rem",
              color: "#F0C040",
            }}
          >
            Something went wrong
          </h1>
          <p style={{ margin: "0 0 0.5rem", lineHeight: 1.6 }}>
            The page could not be displayed. The error has been recorded.
          </p>
          <p
            lang="es"
            style={{ margin: "0 0 1.75rem", lineHeight: 1.6, opacity: 0.75 }}
          >
            No se pudo mostrar la página. El error quedó registrado.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              background: "#F0C040",
              color: "#0E0C08",
              border: 0,
              borderRadius: 12,
              padding: "0.75rem 1.5rem",
              fontSize: "1rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again / Reintentar
          </button>
        </main>
      </body>
    </html>
  );
}
