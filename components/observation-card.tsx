"use client";

import Link from "next/link";
import { useLanguage } from "@/hooks/use-language";
import type { Observation } from "@/lib/types";

function confColor(conf: number | null): string {
  if (!conf) return "var(--cream-50)";
  if (conf >= 80) return "var(--green)";
  if (conf >= 50) return "var(--orange)";
  return "var(--red)";
}

function StatusBadge({ status }: { status: string }) {
  const { t } = useLanguage();
  if (status === "approved") return null; // Don't clutter approved items
  const label =
    status === "pending"
      ? t("Pending review", "En revisión")
      : t("Not published", "No publicada");
  const className =
    status === "pending"
      ? "status-badge status-pending"
      : "status-badge status-rejected";
  return <span className={className}>{label}</span>;
}

export function ObservationCard({
  observation,
  from,
}: {
  observation: Observation;
  from?: string;
}) {
  const { t, lang } = useLanguage();
  const href = from
    ? `/observations/${observation.id}?from=${encodeURIComponent(from)}`
    : `/observations/${observation.id}`;
  const date = new Date(observation.createdAt).toLocaleDateString(
    lang === "es" ? "es-MX" : "en-US",
    { month: "short", day: "numeric", year: "numeric" },
  );
  const name =
    (lang === "es"
      ? observation.nombreComun || observation.commonName
      : observation.commonName) ||
    (observation.error
      ? t("Not identified", "Sin identificar")
      : t("Unknown", "Desconocida"));

  return (
    <Link href={href} className="observation-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={observation.imageUrl}
        alt=""
        className="observation-thumb"
        loading="lazy"
      />
      <div className="observation-info">
        <div className="observation-name">{name}</div>
        {observation.scientificName && (
          <div className="observation-sci" lang="la">
            {observation.scientificName}
          </div>
        )}
        <div className="observation-date">
          {date}
          <StatusBadge status={observation.status} />
        </div>
      </div>
      {observation.confidence !== null && (
        <div
          className="observation-conf"
          style={{ color: confColor(observation.confidence) }}
          aria-label={`${t("AI confidence", "Confianza de la IA")}: ${observation.confidence}%`}
        >
          {observation.confidence}%
        </div>
      )}
    </Link>
  );
}
