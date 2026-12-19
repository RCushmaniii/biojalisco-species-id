"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/hooks/use-language";
import type { Observation } from "@/lib/types";
import { CheckIcon, XIcon, EditIcon } from "@/components/icons";

interface ReviewQueueProps {
  observations: Observation[];
}

/**
 * Which card has a form open, and which one. Only one card can have one open
 * at a time, and opening or closing a card clears it, so text typed for one
 * observation can never be submitted against another.
 */
type Mode = { id: string; kind: "approve" | "correct" | "reject" } | null;

const NO_CORRECTIONS = { commonName: "", nombreComun: "", scientificName: "" };

export function ReviewQueue({ observations }: ReviewQueueProps) {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [rejectNotes, setRejectNotes] = useState("");
  const [corrections, setCorrections] = useState(NO_CORRECTIONS);
  const [failure, setFailure] = useState<{
    id: string;
    message: string;
  } | null>(null);

  const closeMode = () => {
    setMode(null);
    setRejectNotes("");
    setCorrections(NO_CORRECTIONS);
  };

  const openMode = (obs: Observation, kind: NonNullable<Mode>["kind"]) => {
    setFailure(null);
    setRejectNotes("");
    setCorrections(
      kind === "correct"
        ? {
            commonName: obs.commonName || "",
            nombreComun: obs.nombreComun || "",
            scientificName: obs.scientificName || "",
          }
        : NO_CORRECTIONS,
    );
    setMode({ id: obs.id, kind });
  };

  const toggleExpanded = (id: string) => {
    closeMode();
    setFailure(null);
    setExpandedId((current) => (current === id ? null : id));
  };

  const handleAction = async (
    id: string,
    action: "approve" | "reject",
    notes?: string,
    correctionData?: Record<string, string>,
  ) => {
    setProcessingId(id);
    setFailure(null);
    try {
      const body: Record<string, unknown> = { action };
      if (notes) body.notes = notes;
      if (correctionData) body.corrections = correctionData;

      const res = await fetch(`/api/review/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.status === 409) {
        // Another reviewer got there first. The queue on screen is stale.
        setFailure({
          id,
          message: t(
            "Someone has already reviewed this observation. The queue has been refreshed.",
            "Alguien ya revisó esta observación. La lista se actualizó.",
          ),
        });
        router.refresh();
        return;
      }

      if (!res.ok) {
        setFailure({
          id,
          message:
            res.status === 401 || res.status === 403 || res.status === 404
              ? t(
                  "Your session does not have reviewer access. Sign in again and retry.",
                  "Tu sesión no tiene acceso de revisor. Inicia sesión de nuevo e inténtalo otra vez.",
                )
              : t(
                  "The review could not be saved. Nothing was published. Try again.",
                  "No se pudo guardar la revisión. No se publicó nada. Inténtalo de nuevo.",
                ),
        });
        return;
      }

      closeMode();
      setExpandedId(null);
      router.refresh();
    } catch {
      setFailure({
        id,
        message: t(
          "No connection. Nothing was published. Check your network and try again.",
          "Sin conexión. No se publicó nada. Revisa tu red e inténtalo de nuevo.",
        ),
      });
    } finally {
      setProcessingId(null);
    }
  };

  if (observations.length === 0) {
    return (
      <div className="dashboard-empty">
        <div className="dashboard-empty-card">
          <h2>{t("All Caught Up", "Todo al día")}</h2>
          <p>
            {t(
              "No observations are waiting for review. New submissions will appear here automatically.",
              "No hay observaciones esperando revisión. Las nuevas aparecerán aquí automáticamente.",
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="review-queue">
      {observations.map((obs) => {
        const isExpanded = expandedId === obs.id;
        const isProcessing = processingId === obs.id;
        const cardMode = mode?.id === obs.id ? mode.kind : null;
        const date = new Date(obs.createdAt).toLocaleDateString(
          lang === "es" ? "es-MX" : "en-US",
          { weekday: "long", year: "numeric", month: "long", day: "numeric" },
        );
        const location =
          obs.locationInfo?.displayName ||
          (obs.latitude != null
            ? `${obs.latitude.toFixed(4)}, ${obs.longitude?.toFixed(4)}`
            : null);
        const unknown = t("Unknown", "Sin identificar");
        const speciesLine = [
          obs.commonName,
          obs.nombreComun && obs.nombreComun !== obs.commonName
            ? obs.nombreComun
            : null,
        ]
          .filter(Boolean)
          .join(" · ");

        // Only what the reviewer actually changed is sent, so approving from
        // the correction form without editing anything is a plain approval.
        const changed: Record<string, string> = {};
        if (cardMode === "correct") {
          const pairs = [
            ["commonName", obs.commonName],
            ["nombreComun", obs.nombreComun],
            ["scientificName", obs.scientificName],
          ] as const;
          for (const [field, original] of pairs) {
            const value = corrections[field].trim();
            if (value && value !== (original || "")) changed[field] = value;
          }
        }
        const hasChanges = Object.keys(changed).length > 0;
        const changesSpecies = "scientificName" in changed;

        return (
          <div
            key={obs.id}
            className={`review-card ${isProcessing ? "processing" : ""}`}
          >
            <button
              type="button"
              className="review-card-summary"
              aria-expanded={isExpanded}
              onClick={() => toggleExpanded(obs.id)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={obs.imageUrl} alt="" className="review-thumb" />
              <span className="review-info">
                <span className="review-species">
                  {obs.commonName || unknown}
                </span>
                {obs.scientificName && (
                  <span className="review-sci" lang="la">
                    {obs.scientificName}
                  </span>
                )}
                <span className="review-meta">
                  {obs.confidence != null && (
                    <span>
                      {obs.confidence}%{" "}
                      {t("AI confidence", "confianza de la IA")}
                    </span>
                  )}
                  {location && <span>{location}</span>}
                </span>
                <span className="review-date">{date}</span>
              </span>
            </button>

            {isExpanded && (
              <div className="review-expanded">
                <div className="review-image-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={obs.imageUrl} alt={obs.commonName || unknown} />
                </div>

                {/* Everything the public page will show, in both languages:
                    the reviewer is the last person to read it before it is
                    published. */}
                <div className="review-details">
                  <div className="review-names">
                    <strong>
                      {t(
                        "Names to be published:",
                        "Nombres que se publicarán:",
                      )}
                    </strong>{" "}
                    <span lang="en">{obs.commonName || unknown}</span>
                    {" · "}
                    <span lang="es-MX">{obs.nombreComun || unknown}</span>
                    {obs.scientificName && (
                      <>
                        {" · "}
                        <em lang="la">{obs.scientificName}</em>
                      </>
                    )}
                  </div>
                  {obs.description && (
                    <div className="review-description" lang="en">
                      <strong>
                        {t(
                          "AI description (English):",
                          "Descripción de la IA (inglés):",
                        )}
                      </strong>{" "}
                      {obs.description}
                    </div>
                  )}
                  {obs.descripcion && (
                    <div className="review-description" lang="es-MX">
                      <strong>
                        {t(
                          "AI description (Spanish):",
                          "Descripción de la IA (español):",
                        )}
                      </strong>{" "}
                      {obs.descripcion}
                    </div>
                  )}
                  {obs.taxonomy && (
                    <div className="review-taxonomy">
                      <strong>{t("Taxonomy:", "Taxonomía:")}</strong>{" "}
                      {obs.taxonomy.order} &gt; {obs.taxonomy.family} &gt;{" "}
                      {obs.taxonomy.genus}
                    </div>
                  )}
                  {obs.conservation && (
                    <div className="review-conservation">
                      <strong>IUCN:</strong>{" "}
                      {obs.conservation.iucn_status || unknown}
                    </div>
                  )}
                  {obs.environmentNotes && (
                    <div className="review-env-notes">
                      <strong>{t("Field notes:", "Notas de campo:")}</strong>{" "}
                      {obs.environmentNotes}
                    </div>
                  )}
                </div>

                {failure?.id === obs.id && (
                  <p className="review-failure" role="alert">
                    {failure.message}
                  </p>
                )}

                {cardMode === "approve" && (
                  <div className="review-confirm">
                    <h4>
                      {t(
                        "Publish this observation to the public gallery?",
                        "¿Publicar esta observación en la galería pública?",
                      )}
                    </h4>
                    <p>
                      <strong>{speciesLine || unknown}</strong>
                      {obs.scientificName && (
                        <>
                          {" "}
                          (<em lang="la">{obs.scientificName}</em>)
                        </>
                      )}
                    </p>
                    <p>
                      {t(
                        "Anyone will be able to see the photo, the names and descriptions above, and where it was taken. You can take it down again from its page.",
                        "Cualquier persona podrá ver la foto, los nombres y las descripciones de arriba, y el lugar donde se tomó. Puedes retirarla después desde su página.",
                      )}
                    </p>
                    <div className="review-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={isProcessing}
                        onClick={() => handleAction(obs.id, "approve")}
                      >
                        <CheckIcon className="icon icon-sm" />
                        {t("Publish", "Publicar")}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={isProcessing}
                        onClick={closeMode}
                      >
                        {t("Cancel", "Cancelar")}
                      </button>
                    </div>
                  </div>
                )}

                {cardMode === "correct" && (
                  <div className="review-corrections">
                    <h4>
                      {t(
                        "Correct the identification",
                        "Corregir la identificación",
                      )}
                    </h4>
                    <div className="review-correction-fields">
                      <label>
                        {t("Common name (English)", "Nombre común (inglés)")}
                        <input
                          type="text"
                          value={corrections.commonName}
                          maxLength={200}
                          onChange={(e) =>
                            setCorrections((c) => ({
                              ...c,
                              commonName: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <label>
                        {t("Common name (Spanish)", "Nombre común (español)")}
                        <input
                          type="text"
                          value={corrections.nombreComun}
                          maxLength={200}
                          onChange={(e) =>
                            setCorrections((c) => ({
                              ...c,
                              nombreComun: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <label>
                        {t("Scientific name", "Nombre científico")}
                        <input
                          type="text"
                          value={corrections.scientificName}
                          maxLength={200}
                          onChange={(e) =>
                            setCorrections((c) => ({
                              ...c,
                              scientificName: e.target.value,
                            }))
                          }
                        />
                      </label>
                    </div>
                    <p className="review-correction-note">
                      {changesSpecies
                        ? t(
                            "You changed the species. The AI wrote its description, taxonomy and ecology for its own suggestion, so the public page will show your corrected names and leave those details out.",
                            "Cambiaste la especie. La IA escribió su descripción, taxonomía y ecología para su propia sugerencia, así que la página pública mostrará los nombres corregidos y omitirá esos detalles.",
                          )
                        : t(
                            "Changing the scientific name hides the AI's description and species details on the public page, because they were written for its original suggestion.",
                            "Si cambias el nombre científico, la página pública oculta la descripción y los detalles de la IA, porque se escribieron para su sugerencia original.",
                          )}
                    </p>
                    <div className="review-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={isProcessing}
                        onClick={() =>
                          hasChanges
                            ? handleAction(
                                obs.id,
                                "approve",
                                "Corrected by reviewer",
                                changed,
                              )
                            : handleAction(obs.id, "approve")
                        }
                      >
                        <CheckIcon className="icon icon-sm" />
                        {hasChanges
                          ? t("Correct and publish", "Corregir y publicar")
                          : t(
                              "Publish without changes",
                              "Publicar sin cambios",
                            )}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={isProcessing}
                        onClick={closeMode}
                      >
                        {t("Cancel", "Cancelar")}
                      </button>
                    </div>
                  </div>
                )}

                {cardMode === "reject" && (
                  <div className="review-reject-form">
                    <label>
                      {t(
                        "Reason for rejection (the member will see this)",
                        "Motivo del rechazo (el miembro lo verá)",
                      )}
                      <textarea
                        value={rejectNotes}
                        onChange={(e) => setRejectNotes(e.target.value)}
                        rows={3}
                        maxLength={1000}
                        className="review-reject-textarea"
                      />
                    </label>
                    <div className="review-actions">
                      <button
                        type="button"
                        className="btn btn-danger"
                        disabled={isProcessing || !rejectNotes.trim()}
                        onClick={() =>
                          handleAction(obs.id, "reject", rejectNotes.trim())
                        }
                      >
                        <XIcon className="icon icon-sm" />
                        {t("Confirm rejection", "Confirmar rechazo")}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={isProcessing}
                        onClick={closeMode}
                      >
                        {t("Cancel", "Cancelar")}
                      </button>
                    </div>
                  </div>
                )}

                {cardMode === null && (
                  <div className="review-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={isProcessing}
                      onClick={() => openMode(obs, "approve")}
                    >
                      <CheckIcon className="icon icon-sm" />
                      {t("Approve", "Aprobar")}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={isProcessing}
                      onClick={() => openMode(obs, "correct")}
                    >
                      <EditIcon className="icon icon-sm" />
                      {t("Correct", "Corregir")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={isProcessing}
                      onClick={() => openMode(obs, "reject")}
                    >
                      <XIcon className="icon icon-sm" />
                      {t("Reject", "Rechazar")}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
