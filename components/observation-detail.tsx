"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/hooks/use-language";
import { ResultTabs } from "./result-tabs";
import type { ResultTabsData } from "./result-tabs";
import { TrashIcon, MapPinIcon, CalendarIcon } from "./icons";
import type { Observation, IdentifySuccessResponse } from "@/lib/types";

/**
 * Who is looking at the page, decided on the server from the session. A
 * visitor who is not signed in gets `undefined`. The server enforces every
 * action as well; these flags only decide which controls are drawn.
 */
export interface ObservationViewer {
  isOwner: boolean;
  isReviewer: boolean;
}

const sameName = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

export function ObservationDetail({
  observation,
  viewer,
}: {
  observation: Observation;
  viewer?: ObservationViewer;
}) {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [busy, setBusy] = useState<"delete" | "unpublish" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const closeLightbox = useCallback(() => setLightboxOpen(false), []);

  useEffect(() => {
    if (!lightboxOpen) return;
    document.body.style.overflow = "hidden";
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKey);
    };
  }, [lightboxOpen, closeLightbox]);

  const isPublished = observation.status === "approved";

  const handleDelete = async () => {
    const question = isPublished
      ? t(
          "Delete this observation? It will also be removed from the public gallery. This cannot be undone.",
          "¿Eliminar esta observación? También se quitará de la galería pública. No se puede deshacer.",
        )
      : t(
          "Delete this observation? This cannot be undone.",
          "¿Eliminar esta observación? No se puede deshacer.",
        );
    if (!confirm(question)) return;
    setBusy("delete");
    setActionError(null);

    try {
      const res = await fetch(`/api/observations/${observation.id}`, {
        method: "DELETE",
      });
      // The request can be refused (signed out, not the owner). Leaving the
      // page as if it had worked would tell the member something untrue.
      if (!res.ok) throw new Error(String(res.status));
      router.push("/dashboard");
      router.refresh();
    } catch {
      setBusy(null);
      setActionError(
        t(
          "The observation was not deleted. Check your connection, sign in again if needed, and retry.",
          "La observación no se eliminó. Revisa tu conexión, inicia sesión de nuevo si hace falta e inténtalo otra vez.",
        ),
      );
    }
  };

  const handleUnpublish = async () => {
    if (
      !confirm(
        t(
          "Take this observation down from the public gallery? It goes back to the review queue.",
          "¿Retirar esta observación de la galería pública? Regresa a la lista de revisión.",
        ),
      )
    ) {
      return;
    }
    setBusy("unpublish");
    setActionError(null);

    try {
      const res = await fetch(`/api/review/${observation.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unpublish" }),
      });
      if (!res.ok) throw new Error(String(res.status));
      router.refresh();
    } catch {
      setActionError(
        t(
          "The observation is still published. Check your connection and retry.",
          "La observación sigue publicada. Revisa tu conexión e inténtalo de nuevo.",
        ),
      );
    } finally {
      setBusy(null);
    }
  };

  const date = new Date(observation.createdAt).toLocaleDateString(
    lang === "es" ? "es-MX" : "en-US",
    { weekday: "long", year: "numeric", month: "long", day: "numeric" },
  );

  const hasIdentification = observation.commonName && !observation.error;
  const displayName =
    lang === "es"
      ? observation.nombreComun || observation.commonName
      : observation.commonName;
  const imageAlt = displayName || t("Observation", "Observación");

  // A reviewer who changes the species leaves the AI's description, taxonomy
  // and ecology describing a different animal. Those are kept in the database
  // and left off the page.
  const original = observation.originalAiIdentification as {
    commonName?: string | null;
    scientificName?: string | null;
  } | null;
  const speciesCorrected =
    !!original &&
    !sameName(original.scientificName, observation.scientificName);

  const data: ResultTabsData | null = hasIdentification
    ? {
        identification: {
          common_name: observation.commonName!,
          nombre_comun: observation.nombreComun || observation.commonName!,
          scientific_name: observation.scientificName || "",
          breed: observation.breed || null,
        },
        confidence: observation.confidence,
        taxonomy:
          observation.taxonomy || ({} as IdentifySuccessResponse["taxonomy"]),
        ecology:
          observation.ecology || ({} as IdentifySuccessResponse["ecology"]),
        geography:
          observation.geography || ({} as IdentifySuccessResponse["geography"]),
        conservation:
          observation.conservation ||
          ({} as IdentifySuccessResponse["conservation"]),
        similar_species: observation.similarSpecies || [],
        image_orientation: observation.imageOrientation || "landscape",
        description: observation.description || "",
        descripcion: observation.descripcion || "",
        fun_fact: observation.funFact || "",
        gbif: observation.gbif ?? null,
        enciclovida: observation.enciclovida ?? null,
        locationInfo: observation.locationInfo || undefined,
        imageMetadata: observation.imageMetadata || undefined,
        gpsSource: observation.gpsSource || undefined,
        elevation: observation.elevation || undefined,
        environmentNotes: observation.environmentNotes || undefined,
        latitude: observation.latitude,
        longitude: observation.longitude,
      }
    : null;

  return (
    <>
      {viewer && !isPublished && (
        <div
          className={`detail-status detail-status-${observation.status}`}
          role="status"
        >
          <strong>
            {observation.status === "rejected"
              ? t("Not published", "No publicada")
              : t("Waiting for expert review", "En espera de revisión experta")}
          </strong>
          <p>
            {observation.status === "rejected"
              ? t(
                  "A reviewer did not approve this observation, so it is not in the public gallery. Only you and the reviewers can see this page.",
                  "Un revisor no aprobó esta observación, así que no está en la galería pública. Solo tú y los revisores pueden ver esta página.",
                )
              : t(
                  "Only you and the reviewers can see this page. It appears in the public gallery once a reviewer approves it.",
                  "Solo tú y los revisores pueden ver esta página. Aparecerá en la galería pública cuando un revisor la apruebe.",
                )}
          </p>
          {observation.status === "rejected" && observation.reviewerNotes && (
            <p>
              <strong>{t("Reviewer's note:", "Nota del revisor:")}</strong>{" "}
              {observation.reviewerNotes}
            </p>
          )}
        </div>
      )}

      <div
        className="detail-image"
        onClick={() => setLightboxOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setLightboxOpen(true);
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={t("View the full image", "Ver la imagen completa")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={observation.imageUrl} alt={imageAlt} />
      </div>

      {lightboxOpen && (
        <div
          className="detail-lightbox-backdrop"
          onClick={closeLightbox}
          role="dialog"
          aria-modal="true"
          aria-label={t("Full image", "Imagen completa")}
        >
          <button
            className="detail-lightbox-close"
            onClick={closeLightbox}
            aria-label={t("Close", "Cerrar")}
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={observation.imageUrl}
            alt={imageAlt}
            className="detail-lightbox-image"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <div className="detail-meta">
        <div className="detail-meta-item">
          <CalendarIcon className="icon icon-sm" />
          {date}
        </div>
        {observation.latitude && observation.longitude && (
          <div className="detail-meta-item">
            <MapPinIcon className="icon icon-sm" />
            {observation.locationInfo
              ? observation.locationInfo.displayName
              : `${observation.latitude.toFixed(4)}, ${observation.longitude.toFixed(4)}`}
          </div>
        )}
      </div>

      <div className="result-container">
        {observation.error ? (
          <div className="result-card visible">
            <div className="result-error">
              <p>{observation.error}</p>
              {observation.suggestion && (
                <p className="suggestion">{observation.suggestion}</p>
              )}
            </div>
          </div>
        ) : speciesCorrected ? (
          <div className="result-card visible">
            <div className="result-hero">
              <div className="result-id">
                <div className="result-common">{displayName}</div>
                {observation.scientificName && (
                  <div className="result-scientific" lang="la">
                    {observation.scientificName}
                  </div>
                )}
              </div>
            </div>
            <p className="detail-corrected-note">
              {t(
                "A reviewer corrected this identification.",
                "Un revisor corrigió esta identificación.",
              )}{" "}
              {original?.scientificName || original?.commonName
                ? t(
                    `The AI had suggested ${original.scientificName || original.commonName}. Its description and species details were written for that suggestion, so they are not shown here.`,
                    `La IA había sugerido ${original.scientificName || original.commonName}. Su descripción y los detalles de la especie se escribieron para esa sugerencia, así que no se muestran aquí.`,
                  )
                : t(
                    "The AI's description and species details were written for its own suggestion, so they are not shown here.",
                    "La descripción y los detalles de la IA se escribieron para su propia sugerencia, así que no se muestran aquí.",
                  )}
            </p>
          </div>
        ) : data ? (
          <ResultTabs data={data} />
        ) : null}
      </div>

      {actionError && (
        <p className="detail-action-error" role="alert">
          {actionError}
        </p>
      )}

      {/* Drawn only for the people who can use them. Before 2026-12-18 the
          delete button was on every public page, for every visitor. */}
      {(viewer?.isOwner || (viewer?.isReviewer && isPublished)) && (
        <div className="detail-actions">
          {viewer.isReviewer && isPublished && (
            <button
              className="btn"
              onClick={handleUnpublish}
              disabled={busy !== null}
            >
              {busy === "unpublish"
                ? t("Taking down...", "Retirando...")
                : t("Take down from gallery", "Retirar de la galería")}
            </button>
          )}
          {viewer.isOwner && (
            <button
              className="btn-danger"
              onClick={handleDelete}
              disabled={busy !== null}
            >
              <TrashIcon className="icon icon-sm" />
              {busy === "delete"
                ? t("Deleting...", "Eliminando...")
                : t("Delete", "Eliminar")}
            </button>
          )}
        </div>
      )}
    </>
  );
}
