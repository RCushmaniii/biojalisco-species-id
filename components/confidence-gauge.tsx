"use client";

import { useLanguage } from "@/hooks/use-language";

interface ConfidenceGaugeProps {
  /** The model's own confidence, 0 to 100, or null when none was recorded. */
  confidence: number | null;
}

export function ConfidenceGauge({ confidence }: ConfidenceGaugeProps) {
  const { t } = useLanguage();
  const circumference = 188.5; // 2 * PI * 30
  const known = typeof confidence === "number";
  const value = known ? Math.max(0, Math.min(100, confidence)) : 0;
  const offset = circumference - (value / 100) * circumference;
  const color = !known
    ? "var(--cream-50)"
    : value >= 80
      ? "var(--green)"
      : value >= 50
        ? "var(--orange)"
        : "var(--red)";
  const label = t("AI confidence", "Confianza de la IA");

  return (
    <div className="confidence-block">
      <div
        className="confidence-gauge"
        role="img"
        aria-label={
          known
            ? `${label}: ${value}%`
            : t(
                "AI confidence not recorded",
                "Confianza de la IA no registrada",
              )
        }
      >
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle className="track" cx="32" cy="32" r="30" />
          {known && (
            <circle
              className="fill"
              cx="32"
              cy="32"
              r="30"
              stroke={color}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              style={{ animation: "fadeGauge 1s ease forwards" }}
            />
          )}
        </svg>
        <div className="pct" aria-hidden="true">
          {known ? (
            <>
              {value}
              <span>%</span>
            </>
          ) : (
            "–"
          )}
        </div>
      </div>
      {/* The number is the model's estimate of itself, not a verification.
          Unlabelled, a bare "95%" read as a measured accuracy. */}
      <div className="confidence-caption">{label}</div>
    </div>
  );
}
