"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/hooks/use-language";

/**
 * The wait for an identification is about nine seconds (measured 2026-12-18:
 * regional context 0.6 s, the vision model 6.6 s, verification 1.4 s). One
 * unchanging word for that long reads as a frozen page, so the message says
 * how long it takes and follows the pipeline's real stages. The stages are
 * timed, not reported by the server: they describe what is usually happening,
 * which is why the last one simply stays until the answer arrives.
 */
const STAGES: Array<{ after: number; en: string; es: string }> = [
  {
    after: 0,
    en: "Checking which species live near this location...",
    es: "Revisando qué especies viven cerca de este lugar...",
  },
  {
    after: 1500,
    en: "The AI is studying your photo...",
    es: "La IA está analizando tu foto...",
  },
  {
    after: 8000,
    en: "Verifying with GBIF and CONABIO...",
    es: "Verificando con GBIF y CONABIO...",
  },
  {
    after: 14000,
    en: "Taking longer than usual. Still working...",
    es: "Está tardando más de lo normal. Seguimos trabajando...",
  },
];

export function LoadingSpinner() {
  const { t } = useLanguage();
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timers = STAGES.slice(1).map((s, i) =>
      setTimeout(() => setStage(i + 1), s.after),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="loading active" role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <p>{t(STAGES[stage].en, STAGES[stage].es)}</p>
      <p className="loading-hint">
        {t(
          "This usually takes about 10 seconds.",
          "Normalmente tarda unos 10 segundos.",
        )}
      </p>
    </div>
  );
}
