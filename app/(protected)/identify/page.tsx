"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useLanguage } from "@/hooks/use-language";
import { useGeolocation } from "@/hooks/use-geolocation";
import { CaptureArea } from "@/components/capture-area";
import type { IdentifyPayload } from "@/components/capture-area";
import { ResultTabs } from "@/components/result-tabs";
import { LoadingSpinner } from "@/components/loading-spinner";
import type {
  IdentifyResponse,
  IdentifySuccessResponse,
  GpsSource,
} from "@/lib/types";

/** A failure the member can read in their own language. */
interface Problem {
  en: string;
  es: string;
  /** Extra detail from the server or the model, shown as it arrived. */
  detail?: string;
}

/**
 * What to tell the member for each way the request can fail. The server's own
 * messages are English, so the status decides the wording here.
 */
function problemFor(status: number): Problem {
  if (status === 429) {
    return {
      en: "You have reached the identification limit for now. Wait a few minutes and try again.",
      es: "Llegaste al límite de identificaciones por ahora. Espera unos minutos e inténtalo de nuevo.",
    };
  }
  if (status === 413) {
    return {
      en: "That photo is too large to send. Try a smaller photo.",
      es: "Esa foto es demasiado grande para enviarla. Prueba con una foto más pequeña.",
    };
  }
  if (status === 401 || status === 403 || status === 404) {
    return {
      en: "Your session has ended. Sign in again, then retry.",
      es: "Tu sesión terminó. Inicia sesión de nuevo e inténtalo otra vez.",
    };
  }
  if (status === 400) {
    return {
      en: "The photo could not be read. Use a JPEG, PNG, WebP or HEIC photo under 20 MB.",
      es: "No se pudo leer la foto. Usa una foto JPEG, PNG, WebP o HEIC de menos de 20 MB.",
    };
  }
  return {
    en: "The identification service did not respond. Your photo was not lost: try again in a moment.",
    es: "El servicio de identificación no respondió. Tu foto no se perdió: inténtalo de nuevo en un momento.",
  };
}

export default function IdentifyPage() {
  const { t } = useLanguage();
  const { position, status: geoStatus, requestPosition } = useGeolocation();
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<IdentifyResponse | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [observationId, setObservationId] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const outcomeRef = useRef<HTMLDivElement>(null);

  // Request GPS on mount
  useEffect(() => {
    requestPosition();
  }, [requestPosition]);

  // The preview can fill most of a phone screen, which leaves the progress
  // message and then the answer below the fold. Bring them into view.
  useEffect(() => {
    if (isLoading || result || problem) {
      outcomeRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [isLoading, result, problem]);

  const handleIdentify = async (payload: IdentifyPayload) => {
    setIsLoading(true);
    setResult(null);
    setProblem(null);
    setObservationId(null);
    setSaveFailed(false);

    // Priority: EXIF GPS > user-provided location > browser geolocation
    let lat: number | null = null;
    let lon: number | null = null;
    let gpsSource: GpsSource = payload.gpsSource;

    if (payload.exifLatitude != null && payload.exifLongitude != null) {
      lat = payload.exifLatitude;
      lon = payload.exifLongitude;
      gpsSource = "exif";
    } else if (payload.userLatitude != null && payload.userLongitude != null) {
      lat = payload.userLatitude;
      lon = payload.userLongitude;
      gpsSource = "user";
    } else if (position?.latitude != null && position?.longitude != null) {
      lat = position.latitude;
      lon = position.longitude;
      gpsSource = "browser";
    }

    try {
      const res = await fetch("/api/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_data: payload.imageData,
          latitude: lat,
          longitude: lon,
          gps_source: gpsSource,
          environment_notes: payload.environmentNotes,
          date_taken: payload.dateTaken,
          camera_make: payload.cameraMake,
          camera_model: payload.cameraModel,
        }),
      });

      if (!res.ok) {
        setProblem(problemFor(res.status));
        return;
      }

      // A proxy or an outage can answer 200 with a page that is not JSON.
      // That used to surface the JSON parser's own message to the member.
      let data: IdentifyResponse & { id?: string; saved?: boolean };
      try {
        data = await res.json();
      } catch {
        setProblem(problemFor(502));
        return;
      }

      if ("error" in data) {
        // The model looked at the photo and could not name an animal. Its
        // explanation is in English; the lead line is in the member's language.
        setProblem({
          en: "No animal could be identified in this photo.",
          es: "No se pudo identificar un animal en esta foto.",
          detail: [data.error, data.suggestion].filter(Boolean).join(" "),
        });
        return;
      }

      setResult(data);
      if (data.id) setObservationId(data.id);
      if (data.saved === false) setSaveFailed(true);
    } catch {
      setProblem({
        en: "No connection. Your photo is still here: check your signal and tap Identify again.",
        es: "Sin conexión. Tu foto sigue aquí: revisa tu señal y toca Identificar de nuevo.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isSuccess = result && !("error" in result);

  return (
    <>
      <div className="header">
        <h1>
          <span className="accent">{t("Species", "Identificador")}</span>{" "}
          {t("Identifier", "de Especies")}
        </h1>
        <p>
          {t(
            "Photograph any animal and let AI identify it",
            "Fotografía cualquier animal y deja que la IA lo identifique",
          )}
        </p>
      </div>

      <CaptureArea
        onIdentify={handleIdentify}
        isLoading={isLoading}
        browserLocation={geoStatus}
      />

      {geoStatus === "denied" && !result && !isLoading && (
        <p className="location-off-note" role="status">
          {t(
            "Location is turned off for this site, so results are not narrowed to species near you. Turn it on in your browser, or choose a photo and search for the place.",
            "La ubicación está desactivada para este sitio, así que los resultados no se filtran por las especies cercanas. Actívala en tu navegador, o elige una foto y busca el lugar.",
          )}
        </p>
      )}

      {!result && !problem && !isLoading && (
        <div className="identify-tips">
          <div className="tips-card">
            <h3>{t("Photo Tips", "Consejos para fotos")}</h3>
            <ul className="tips-list">
              <li>
                {t(
                  "Show the full body of the animal, not just the head",
                  "Muestra el cuerpo completo del animal, no solo la cabeza",
                )}
              </li>
              <li>
                {t(
                  "Good lighting improves accuracy — avoid heavy shadows",
                  "La buena iluminación mejora la precisión — evita sombras fuertes",
                )}
              </li>
              <li>
                {t(
                  "Enable location for regional species filtering",
                  "Activa la ubicación para filtrar por las especies de la región",
                )}
              </li>
              <li>
                {t(
                  "One animal per photo works best",
                  "Un solo animal por foto funciona mejor",
                )}
              </li>
            </ul>
          </div>
          <Link href="/species-guide" className="guide-link-card">
            <div className="guide-link-text">
              <h3>
                {t(
                  "Protected Species of Jalisco",
                  "Especies protegidas de Jalisco",
                )}
              </h3>
              <p>
                {t(
                  "20 rare and protected vertebrates across mammals, birds, reptiles, and amphibians",
                  "20 vertebrados raros y protegidos entre mamíferos, aves, reptiles y anfibios",
                )}
              </p>
            </div>
            <span className="guide-link-arrow" aria-hidden="true">
              →
            </span>
          </Link>
        </div>
      )}

      <div ref={outcomeRef} className="identify-outcome">
        {isLoading && <LoadingSpinner />}

        <div className="result-container">
          {problem && (
            <div className="result-card visible" role="alert">
              <div className="result-error">
                <p>{t(problem.en, problem.es)}</p>
                {problem.detail && (
                  <p className="suggestion" lang="en">
                    {problem.detail}
                  </p>
                )}
              </div>
            </div>
          )}

          {isSuccess && (
            <>
              <ResultTabs data={result as IdentifySuccessResponse} />

              {saveFailed && (
                <p className="save-failed-notice" role="alert">
                  {t(
                    "The identification worked, but it could not be saved to your dashboard or sent for review. Tap Identify again to retry saving.",
                    "La identificación funcionó, pero no se pudo guardar en tu panel ni enviar a revisión. Toca Identificar de nuevo para volver a intentarlo.",
                  )}
                </p>
              )}

              {observationId && (
                <div className="identify-saved">
                  <Link
                    href={`/observations/${observationId}?from=dashboard`}
                    className="btn btn-primary"
                  >
                    {t("View your observation", "Ver tu observación")}
                  </Link>
                  <Link href="/dashboard" className="btn">
                    {t("Go to dashboard", "Ir al panel")}
                  </Link>
                  <p className="pending-notice">
                    {t(
                      "Your observation has been submitted for expert review. It will appear in the community gallery once approved by the research lead.",
                      "Tu observación se envió a revisión experta. Aparecerá en la galería comunitaria cuando la apruebe la líder de investigación.",
                    )}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
