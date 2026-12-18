import * as Sentry from "@sentry/nextjs";

export type UpstreamService =
  | "inaturalist"
  | "nominatim"
  | "open-meteo"
  | "openai"
  | "gbif"
  | "enciclovida"
  | "rate-limit-store";

/**
 * Record that an external service failed, without failing the request.
 *
 * Every enrichment stage in the pipeline is best-effort: when a service is
 * down the identification still returns, just with less data. That design
 * hid a real bug for months. EncicloVida answered 502 to every scientific
 * name and the code turned each one into a quiet `null`, which is
 * indistinguishable from "species not in the catalogue". Nothing was logged,
 * so nobody knew the Mexico-specific data had stopped arriving.
 *
 * "Not found" is a normal answer and must NOT come through here. This is for
 * the cases where the service did not answer the question at all: a non-2xx
 * status, a timeout, a network error.
 */
export function reportUpstreamFailure(
  service: UpstreamService,
  detail: { status?: number; path?: string; error?: unknown },
): void {
  const reason =
    detail.status != null
      ? `HTTP ${detail.status}`
      : detail.error instanceof Error
        ? detail.error.name === "AbortError" ||
          detail.error.name === "TimeoutError"
          ? "timeout"
          : detail.error.message
        : "unknown error";

  console.warn(
    `[upstream] ${service} failed: ${reason}${detail.path ? ` (${detail.path})` : ""}`,
  );

  // No-op when Sentry has no DSN. Grouped per service and reason so one outage
  // is one issue, not one issue per species name.
  Sentry.captureMessage(`${service} upstream failure: ${reason}`, {
    level: "warning",
    tags: { upstream: service, upstream_reason: reason },
    extra: { path: detail.path },
    fingerprint: ["upstream-failure", service, reason],
  });
}
