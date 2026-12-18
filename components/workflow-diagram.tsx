"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLanguage } from "@/hooks/use-language";
import {
  SERVICE_LABEL,
  WHERE_LABEL,
  WORKFLOW,
  WORKFLOW_NODES,
  type IconId,
  type ProbeResult,
  type ServiceId,
  type StatusResponse,
  type Text,
  type WorkflowNode,
  type WorkflowStage,
} from "@/lib/workflow";
import "./workflow-diagram.css";

/**
 * The admin workflow diagram.
 *
 * Layout: one stage per row, read top to bottom. A "sequence" stage is one card
 * with its steps side by side; a "parallel" stage is several cards side by
 * side. Nodes are real buttons, so text wraps, both languages fit, and the
 * whole diagram works from the keyboard. Only the connectors are SVG.
 *
 * Connector geometry: stage columns are equal and have no gap, so the centre
 * of column i of n is exactly (i + 0.5) / n of the width. The connector SVG is
 * stretched over that same width, which is what lets its lines land on the
 * centre of each card without measuring anything.
 */

// ── Icons ─────────────────────────────────────────────────────────────

const ICON_PATHS: Record<IconId, React.ReactNode> = {
  camera: (
    <>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s7-6.2 7-11.500A7 7 0 0 0 5 9.500C5 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  shrink: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2.5" />
      <rect x="3" y="11" width="10" height="10" rx="2" />
      <path d="M19 5l-4 4" />
      <path d="M15 5.500V9h3.5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  stopwatch: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 13.500l3-3" />
      <path d="M9.5 2.500h5" />
      <path d="M12 2.500V6" />
    </>
  ),
  fileCheck: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" />
      <path d="M14 3v5h5" />
      <path d="M9 14.500l2 2 4-4" />
    </>
  ),
  leaf: (
    <>
      <path d="M5 19C5 10.5 10.5 5 20 5c0 9.5-5.5 15-14 15" />
      <path d="M4 21c2.5-5.5 6-9 11-11" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
    </>
  ),
  mountain: (
    <>
      <path d="M2.5 20l6.5-12 4 7 2.5-3.5 6 8.500h-19z" />
      <path d="M7.2 11.300l1.8 1.2 1.7-1.4" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  tree: (
    <>
      <circle cx="12" cy="5" r="2" />
      <circle cx="6" cy="19" r="2" />
      <circle cx="18" cy="19" r="2" />
      <path d="M12 7v5" />
      <path d="M6 17v-3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3" />
    </>
  ),
  book: (
    <>
      <path d="M6 3h13v15H6a2 2 0 0 0-2 2V5a2 2 0 0 1 2-2z" />
      <path d="M4 20a2 2 0 0 0 2 2h13v-4" />
      <path d="M9 8h6" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="M21 16l-5-5-9 9" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
      <path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
    </>
  ),
  reply: (
    <>
      <path d="M9 14l-4-4 4-4" />
      <path d="M5 10h9a5 5 0 0 1 5 5v3" />
    </>
  ),
  clipboard: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" />
      <path d="M9 10h6" />
      <path d="M9 14h6" />
    </>
  ),
  check: <path d="M5 12.500l4.5 4.500L19 7.5" />,
  edit: (
    <>
      <path d="M4 20h4l10.5-10.500a2.1 2.1 0 0 0-3-3L5 17v3z" />
      <path d="M14 8l3 3" />
    </>
  ),
  x: (
    <>
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="3" width="8" height="5" rx="1.5" />
      <rect x="13" y="10" width="8" height="11" rx="1.5" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.700l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.700l1-1" />
    </>
  ),
};

function Icon({ id }: { id: IconId }) {
  return (
    <svg
      className="wf-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS[id]}
    </svg>
  );
}

function Chevron() {
  return (
    <svg
      className="wf-icon wf-icon-sm"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

// ── Geometry ──────────────────────────────────────────────────────────

/** Horizontal centres, in percent, of the cards a stage shows. */
function centres(stage: WorkflowStage): number[] {
  if (stage.layout === "sequence") return [50];
  const n = stage.nodes.length;
  return stage.nodes.map((_, i) => ((i + 0.5) / n) * 100);
}

/** Centres of the cards whose flow carries on to the next stage. */
function exits(stage: WorkflowStage): number[] {
  const all = centres(stage);
  return stage.continues ? stage.continues.map((i) => all[i]) : all;
}

/** 16.67 -> "wf-x-17". The stylesheet defines the five positions that occur. */
const xClass = (x: number) => `wf-x-${Math.round(x)}`;

type TraceState = "idle" | "past" | "current" | "future";

function Connector({
  from,
  to,
  label,
  trace,
}: {
  from: number[];
  to: number[];
  label?: string;
  trace: TraceState;
}) {
  const links: Array<[number, number]> =
    from.length === 1
      ? to.map((x) => [from[0], x])
      : from.map((x, i) => [x, to[Math.min(i, to.length - 1)]]);
  const path = ([a, b]: [number, number]) =>
    `M ${a} 0 C ${a} 30, ${b} 26, ${b} 56`;

  return (
    <div className="wf-connector" data-trace={trace}>
      <svg
        className="wf-connector-svg"
        viewBox="0 0 100 56"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        {links.map((link) => (
          <path
            key={`base-${link.join("-")}`}
            className="wf-link"
            d={path(link)}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {links.map((link) => (
          <path
            key={`flow-${link.join("-")}`}
            className="wf-link-flow"
            d={path(link)}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      {to.map((x) => (
        <span
          key={x}
          className={`wf-arrowhead ${xClass(x)}`}
          aria-hidden="true"
        />
      ))}
      <span className="wf-connector-straight" aria-hidden="true" />
      {label && <span className="wf-connector-label">{label}</span>}
    </div>
  );
}

// ── Status ────────────────────────────────────────────────────────────

type Translate = (en: string, es: string) => string;

function pipText(
  probe: ProbeResult | undefined,
  loading: boolean,
  t: Translate,
): string {
  if (!probe)
    return loading ? t("Checking", "Verificando") : t("Unknown", "Sin dato");
  if (probe.state === "ok")
    return probe.ms != null ? `OK · ${probe.ms} ms` : "OK";
  if (probe.state === "down") return t("Failing", "Con falla");
  return t("Not set up", "Sin configurar");
}

function StatusPip({
  probe,
  loading,
}: {
  probe: ProbeResult | undefined;
  loading: boolean;
}) {
  const { t } = useLanguage();
  const state = probe ? probe.state : loading ? "loading" : "unknown";
  return (
    <span className="wf-pip" data-state={state}>
      <span className="wf-pip-mark" aria-hidden="true" />
      {pipText(probe, loading, t)}
    </span>
  );
}

// ── Nodes ─────────────────────────────────────────────────────────────

function NodeButton({
  node,
  variant,
  selected,
  probe,
  loading,
  onSelect,
}: {
  node: WorkflowNode;
  variant: "card" | "step" | "hero";
  selected: boolean;
  probe: ProbeResult | undefined;
  loading: boolean;
  onSelect: (id: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      className={`wf-node wf-node-${variant}`}
      aria-pressed={selected}
      data-terminal={node.terminal ? "true" : undefined}
      onClick={() => onSelect(node.id)}
    >
      <span className="wf-node-icon">
        <Icon id={node.icon} />
      </span>
      <span className="wf-node-text">
        <span className="wf-node-title">{t(node.title.en, node.title.es)}</span>
        <span className="wf-node-meta">{t(node.meta.en, node.meta.es)}</span>
        {node.service && <StatusPip probe={probe} loading={loading} />}
        {node.terminal && (
          <span className="wf-node-end">
            {t("Flow ends here", "El flujo termina aquí")}
          </span>
        )}
      </span>
    </button>
  );
}

// ── The diagram ───────────────────────────────────────────────────────

const TRACE_STEP_MS = 1150;

/** The node with this id, with the stage it belongs to and that stage's number. */
function locate(id: string): {
  node: WorkflowNode;
  stage: WorkflowStage;
  number: number;
} {
  for (let s = 0; s < WORKFLOW.length; s++) {
    const node = WORKFLOW[s].nodes.find((n) => n.id === id);
    if (node) return { node, stage: WORKFLOW[s], number: s + 1 };
  }
  return { node: WORKFLOW[0].nodes[0], stage: WORKFLOW[0], number: 1 };
}

export function WorkflowDiagram() {
  const { t, lang } = useLanguage();
  const tx = useCallback((text: Text) => t(text.en, text.es), [t]);

  const [selectedId, setSelectedId] = useState<string>(WORKFLOW_NODES[0].id);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusError, setStatusError] = useState<Text | null>(null);
  const [trace, setTrace] = useState<number | null>(null);

  const stageRefs = useRef<Array<HTMLLIElement | null>>([]);
  const inspectorRef = useRef<HTMLElement | null>(null);

  // ── Live status ──
  const loadStatus = useCallback((signal?: AbortSignal) => {
    return fetch("/api/admin/status", { cache: "no-store", signal })
      .then(async (res) => {
        if (res.status === 429) {
          setStatusError({
            en: "Too many checks in a short time. Wait a few minutes and check again.",
            es: "Demasiadas verificaciones en poco tiempo. Espera unos minutos y verifica de nuevo.",
          });
          return;
        }
        if (!res.ok) {
          setStatusError({
            en: `The status check could not run (${res.status}).`,
            es: `No se pudo ejecutar la verificación (${res.status}).`,
          });
          return;
        }
        setStatus((await res.json()) as StatusResponse);
        setStatusError(null);
      })
      .catch(() => {
        if (signal?.aborted) return;
        setStatusError({
          en: "The status check could not be reached.",
          es: "No se pudo contactar la verificación de estado.",
        });
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadStatus(controller.signal);
    return () => controller.abort();
  }, [loadStatus]);

  const recheck = () => {
    setLoading(true);
    void loadStatus();
  };

  // ── Trace: walk the highlight down the stages, one at a time ──
  useEffect(() => {
    if (trace === null) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    stageRefs.current[trace]?.scrollIntoView({
      block: "center",
      behavior: reduceMotion ? "auto" : "smooth",
    });
    const timer = window.setTimeout(() => {
      setTrace(trace + 1 < WORKFLOW.length ? trace + 1 : null);
    }, TRACE_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [trace]);

  const traceState = (index: number): TraceState => {
    if (trace === null) return "idle";
    if (index < trace) return "past";
    return index === trace ? "current" : "future";
  };

  // ── Selection ──
  const select = (id: string) => {
    setSelectedId(id);
    // Below the two-column breakpoint the inspector sits under the diagram.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      inspectorRef.current?.scrollIntoView({
        block: "start",
        behavior: reduceMotion ? "auto" : "smooth",
      });
    }
  };

  const selected = locate(selectedId);

  const probeFor = (service: ServiceId | undefined) =>
    service && status ? status.services[service] : undefined;

  // ── Summary line ──
  const summary = useMemo(() => {
    if (!status) return null;
    const entries = Object.entries(status.services) as Array<
      [ServiceId, ProbeResult]
    >;
    return {
      total: entries.length,
      ok: entries.filter(([, p]) => p.state === "ok").length,
      down: entries
        .filter(([, p]) => p.state === "down")
        .map(([id]) => SERVICE_LABEL[id]),
      off: entries
        .filter(([, p]) => p.state === "unconfigured")
        .map(([id]) => SERVICE_LABEL[id]),
      at: new Date(status.checkedAt).toLocaleTimeString(
        lang === "es" ? "es-MX" : "en-US",
        {
          hour: "2-digit",
          minute: "2-digit",
        },
      ),
    };
  }, [status, lang]);

  const selectedProbe = probeFor(selected.node.service);
  const sentry = probeFor("sentry");
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="wf" data-tracing={trace !== null ? "true" : "false"}>
      <header className="wf-head">
        <div>
          <p className="wf-eyebrow">
            {t("Admin · Workflow", "Administración · Flujo de trabajo")}
          </p>
          <h1>
            {lang === "es" ? (
              <>
                El recorrido de una <em>identificación</em>
              </>
            ) : (
              <>
                How an identification <em>travels</em>
              </>
            )}
          </h1>
          <p className="wf-lede">
            {t(
              "Every step a photo takes, from the member's camera to the public gallery. Each number here is read from the settings the pipeline runs on, and each light is a live check made through the app's own code.",
              "Cada paso que sigue una foto, desde la cámara del miembro hasta la galería pública. Cada número se lee de la configuración con la que opera el flujo, y cada indicador es una verificación en vivo hecha con el código de la propia aplicación.",
            )}
          </p>
        </div>

        <div className="wf-actions">
          <div className="wf-buttons">
            <button
              type="button"
              className="wf-btn wf-btn-primary"
              onClick={() => setTrace(trace === null ? 0 : null)}
            >
              {trace === null
                ? t("Trace a request", "Seguir una solicitud")
                : t("Stop", "Detener")}
            </button>
            <button
              type="button"
              className="wf-btn"
              onClick={recheck}
              disabled={loading}
            >
              {loading
                ? t("Checking…", "Verificando…")
                : t("Check again", "Verificar de nuevo")}
            </button>
          </div>
          <div className="wf-summary" role="status">
            {statusError ? (
              <p className="wf-summary-error">{tx(statusError)}</p>
            ) : summary ? (
              <>
                <p
                  className="wf-summary-main"
                  data-ok={summary.down.length === 0 ? "true" : "false"}
                >
                  {t(
                    `${summary.ok} of ${summary.total} services responding`,
                    `${summary.ok} de ${summary.total} servicios responden`,
                  )}
                  <span className="wf-summary-time">
                    {t(
                      `checked at ${summary.at}`,
                      `verificado a las ${summary.at}`,
                    )}
                  </span>
                </p>
                {summary.down.length > 0 && (
                  <p className="wf-summary-error">
                    {t("Needs attention: ", "Requiere atención: ")}
                    {summary.down.join(", ")}
                  </p>
                )}
                {summary.off.length > 0 && (
                  <p className="wf-summary-note">
                    {t("Not set up: ", "Sin configurar: ")}
                    {summary.off.join(", ")}
                  </p>
                )}
              </>
            ) : (
              <p className="wf-summary-note">
                {t("Checking the services…", "Verificando los servicios…")}
              </p>
            )}
          </div>
        </div>
      </header>

      <div className="wf-body">
        <section
          className="wf-canvas"
          aria-label={t("Workflow diagram", "Diagrama del flujo de trabajo")}
        >
          <ol className="wf-stages">
            {WORKFLOW.map((stage, index) => {
              const state = traceState(index);
              const previous = index > 0 ? WORKFLOW[index - 1] : null;
              return (
                <li
                  key={stage.id}
                  className="wf-stage"
                  data-trace={state}
                  ref={(element) => {
                    stageRefs.current[index] = element;
                  }}
                >
                  {previous && (
                    <Connector
                      from={exits(previous)}
                      to={centres(stage)}
                      label={stage.entry ? tx(stage.entry) : undefined}
                      trace={state}
                    />
                  )}

                  <div className="wf-stage-label">
                    <span className="wf-stage-num" aria-hidden="true">
                      {pad(index + 1)}
                    </span>
                    <h2 className="wf-stage-title">{tx(stage.title)}</h2>
                    <span className="wf-where" data-where={stage.where}>
                      {tx(WHERE_LABEL[stage.where])}
                    </span>
                  </div>

                  {stage.layout === "sequence" ? (
                    <div className="wf-stage-nodes wf-cols-1">
                      <div className="wf-cell">
                        <div className="wf-seq">
                          {stage.nodes.map((node, i) => (
                            <Fragment key={node.id}>
                              {i > 0 && (
                                <span
                                  className="wf-seq-arrow"
                                  aria-hidden="true"
                                >
                                  <Chevron />
                                </span>
                              )}
                              <NodeButton
                                node={node}
                                variant="step"
                                selected={node.id === selectedId}
                                probe={probeFor(node.service)}
                                loading={loading}
                                onSelect={select}
                              />
                            </Fragment>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`wf-stage-nodes wf-cols-${stage.nodes.length}`}
                    >
                      {stage.nodes.map((node) => (
                        <div className="wf-cell" key={node.id}>
                          <NodeButton
                            node={node}
                            variant={stage.nodes.length === 1 ? "hero" : "card"}
                            selected={node.id === selectedId}
                            probe={probeFor(node.service)}
                            loading={loading}
                            onSelect={select}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          <footer className="wf-legend">
            <ul
              className="wf-legend-list"
              aria-label={t(
                "Where each stage runs",
                "Dónde se ejecuta cada etapa",
              )}
            >
              {(
                Object.keys(WHERE_LABEL) as Array<keyof typeof WHERE_LABEL>
              ).map((where) => (
                <li key={where}>
                  <span className="wf-where" data-where={where}>
                    {tx(WHERE_LABEL[where])}
                  </span>
                </li>
              ))}
            </ul>
            <p className="wf-legend-note">
              <span className="wf-legend-sentry">
                Sentry
                <StatusPip probe={sentry} loading={loading} />
              </span>
              {t(
                "Every failure of an outside service is logged and reported. A source answering “not found” is a normal answer and is not reported.",
                "Cada falla de un servicio externo se registra y se reporta. Que una fuente responda “no encontrado” es una respuesta normal y no se reporta.",
              )}
            </p>
          </footer>
        </section>

        <aside
          className="wf-inspector glass-card"
          ref={inspectorRef}
          aria-label={t("Step details", "Detalles del paso")}
        >
          <span className="corner corner-tl" aria-hidden="true" />
          <span className="corner corner-tr" aria-hidden="true" />

          <div aria-live="polite">
            <p className="wf-inspector-eyebrow">
              <span className="wf-inspector-stage">
                {pad(selected.number)} · {tx(selected.stage.title)}
              </span>
              <span className="wf-where" data-where={selected.node.where}>
                {tx(WHERE_LABEL[selected.node.where])}
              </span>
            </p>
            <h2 className="wf-inspector-title">{tx(selected.node.title)}</h2>
            <p className="wf-inspector-meta">{tx(selected.node.meta)}</p>
          </div>

          <p className="wf-inspector-what">{tx(selected.node.what)}</p>

          {(selected.node.sends || selected.node.returns) && (
            <dl className="wf-facts">
              {selected.node.sends && (
                <div>
                  <dt>{t("Sends", "Envía")}</dt>
                  <dd>{tx(selected.node.sends)}</dd>
                </div>
              )}
              {selected.node.returns && (
                <div>
                  <dt>{t("Gets back", "Recibe")}</dt>
                  <dd>{tx(selected.node.returns)}</dd>
                </div>
              )}
            </dl>
          )}

          {selected.node.limits && selected.node.limits.length > 0 && (
            <div className="wf-block">
              <h3>{t("Settings in force", "Configuración vigente")}</h3>
              <dl className="wf-limits">
                {selected.node.limits.map((limit) => (
                  <div key={limit.label.en}>
                    <dt>{tx(limit.label)}</dt>
                    <dd>{tx(limit.value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {selected.node.onFail && (
            <div className="wf-block wf-fail">
              <h3>{t("If it goes wrong", "Si algo falla")}</h3>
              <p>{tx(selected.node.onFail)}</p>
            </div>
          )}

          {selected.node.service && (
            <div className="wf-block">
              <h3>{t("Right now", "En este momento")}</h3>
              <p className="wf-live">
                <span className="wf-live-name">
                  {SERVICE_LABEL[selected.node.service]}
                </span>
                <StatusPip probe={selectedProbe} loading={loading} />
              </p>
              {selectedProbe?.detail && (
                <p className="wf-live-detail">{tx(selectedProbe.detail)}</p>
              )}
            </div>
          )}

          <div className="wf-block">
            <h3>{t("In the code", "En el código")}</h3>
            <ul className="wf-code">
              {selected.node.code.map((path) => (
                <li key={path}>
                  <code>{path}</code>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
