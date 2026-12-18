import { sql } from "drizzle-orm";
import { checkRateLimitStore } from "./rate-limit";
import { PIPELINE } from "./pipeline-config";
import { getLocalSpecies } from "./inaturalist";
import { reverseGeocode } from "./nominatim";
import { getElevation } from "./elevation";
import { checkVisionModel } from "./openai";
import { enrichFromGBIF } from "./gbif";
import { enrichFromEncicloVida } from "./enciclovida";
import type { ProbeResult, ServiceId, StatusResponse, Text } from "./workflow";

/**
 * Live checks of every service the pipeline depends on, for the admin workflow
 * diagram. Called only by GET /api/admin/status, which does the admin check
 * and the rate limiting.
 *
 * Each probe goes through the app's own client code (lib/*), so a green light
 * means the real pipeline can reach that service right now, with the keys this
 * deployment actually has. Nothing is written anywhere, and the model probe
 * reads metadata only: it spends nothing.
 */

// A fixed, well-observed spot (central Guadalajara) and a species every source
// knows. If these come back empty, the service is not answering.
const REFERENCE = { latitude: 20.6736, longitude: -103.344 };
const REFERENCE_SPECIES = "Panthera onca";

const same = (value: string): Text => ({ en: value, es: value });

const NO_ANSWER: Text = { en: "No answer", es: "Sin respuesta" };
const NOT_CONFIGURED: Text = { en: "Not configured", es: "Sin configurar" };

type Probe = () => Promise<Omit<ProbeResult, "ms"> | "unconfigured">;

async function run(probe: Probe): Promise<ProbeResult> {
  const started = Date.now();
  try {
    const outcome = await Promise.race([
      probe(),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error("probe timed out")),
          PIPELINE.adminStatus.probeTimeoutMs,
        ),
      ),
    ]);
    if (outcome === "unconfigured") {
      return { state: "unconfigured", detail: NOT_CONFIGURED };
    }
    return { ...outcome, ms: Date.now() - started };
  } catch (error) {
    // Only the error's type is returned. Messages from database and HTTP
    // clients can carry connection details, and this goes to a browser.
    const kind = error instanceof Error ? error.name : "Error";
    console.warn("[admin-status] probe failed:", kind);
    return {
      state: "down",
      ms: Date.now() - started,
      detail: { en: `Failed (${kind})`, es: `Falló (${kind})` },
    };
  }
}

const PROBES: Record<ServiceId, Probe> = {
  clerk: async () => {
    if (!process.env.CLERK_SECRET_KEY) return "unconfigured";
    const { clerkClient } = await import("@clerk/nextjs/server");
    const client = await clerkClient();
    const count = await client.users.getCount();
    return {
      state: "ok",
      detail: { en: `${count} members`, es: `${count} miembros` },
    };
  },

  upstash: async () => {
    const store = await checkRateLimitStore();
    if (store === "memory") {
      // Not "unconfigured" in the harmless sense: limits are not being
      // enforced across instances. Shown as down so it is not missed.
      return {
        state: "down",
        detail: {
          en: "Not configured: limits are per instance",
          es: "Sin configurar: los límites son por instancia",
        },
      };
    }
    if (store === "throttled") {
      // Upstash answered, and refused: the database is over its quota or
      // suspended. Same consequence as not configured. The cure is in the
      // Upstash console, not in this code.
      return {
        state: "down",
        detail: {
          en: "Refused by Upstash (quota or suspension): limits are per instance",
          es: "Rechazado por Upstash (cuota o suspensión): los límites son por instancia",
        },
      };
    }
    return { state: "ok", detail: same("PING") };
  },

  inaturalist: async () => {
    const species = await getLocalSpecies(
      REFERENCE.latitude,
      REFERENCE.longitude,
    );
    if (species.length === 0) return { state: "down", detail: NO_ANSWER };
    return {
      state: "ok",
      detail: {
        en: `${species.length} species near Guadalajara`,
        es: `${species.length} especies cerca de Guadalajara`,
      },
    };
  },

  nominatim: async () => {
    const place = await reverseGeocode(REFERENCE.latitude, REFERENCE.longitude);
    if (!place) return { state: "down", detail: NO_ANSWER };
    return { state: "ok", detail: same(place.displayName) };
  },

  openMeteo: async () => {
    const metres = await getElevation(REFERENCE.latitude, REFERENCE.longitude);
    if (metres == null) return { state: "down", detail: NO_ANSWER };
    return { state: "ok", detail: same(`${Math.round(metres)} m`) };
  },

  openai: async () => {
    if (!process.env.OPENAI_API_KEY) return "unconfigured";
    const model = await checkVisionModel();
    return {
      state: "ok",
      detail: { en: `${model} available`, es: `${model} disponible` },
    };
  },

  gbif: async () => {
    const match = await enrichFromGBIF(REFERENCE_SPECIES);
    if (!match) return { state: "down", detail: NO_ANSWER };
    return {
      state: "ok",
      detail: {
        en: `${REFERENCE_SPECIES}: match ${match.matchConfidence}`,
        es: `${REFERENCE_SPECIES}: coincidencia ${match.matchConfidence}`,
      },
    };
  },

  enciclovida: async () => {
    const match = await enrichFromEncicloVida(REFERENCE_SPECIES);
    if (!match) return { state: "down", detail: NO_ANSWER };
    return {
      state: "ok",
      detail: same(
        `${REFERENCE_SPECIES}: ${match.nom059Status || match.commonNameEs || `#${match.speciesId}`}`,
      ),
    };
  },

  blob: async () => {
    if (!process.env.BLOB_READ_WRITE_TOKEN) return "unconfigured";
    const { list } = await import("@vercel/blob");
    const page = await list({ prefix: "observations/", limit: 1 });
    return {
      state: "ok",
      detail:
        page.blobs.length > 0
          ? { en: "Store reachable", es: "Almacén disponible" }
          : { en: "Store reachable, empty", es: "Almacén disponible, vacío" },
    };
  },

  neon: async () => {
    if (!process.env.DATABASE_URL) return "unconfigured";
    const { db } = await import("./db");
    const { observations } = await import("./db/schema");
    const rows = await db
      .select({
        status: observations.status,
        count: sql<number>`count(*)::int`,
      })
      .from(observations)
      .groupBy(observations.status);
    const by = (status: string) =>
      rows.find((row) => row.status === status)?.count ?? 0;
    return {
      state: "ok",
      detail: {
        en: `${by("approved")} approved · ${by("pending")} pending · ${by("rejected")} rejected`,
        es: `${by("approved")} aprobadas · ${by("pending")} pendientes · ${by("rejected")} rechazadas`,
      },
    };
  },

  sentry: async () => {
    // No network call: the SDK is either switched on by its DSN or it is not.
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return "unconfigured";
    return {
      state: "ok",
      detail: { en: "Reporting is on", es: "El reporte está activo" },
    };
  },
};

/** Runs every probe at once. Never throws: a failed probe is a "down" result. */
export async function checkServices(): Promise<StatusResponse> {
  const ids = Object.keys(PROBES) as ServiceId[];
  const results = await Promise.all(ids.map((id) => run(PROBES[id])));
  const services = Object.fromEntries(
    ids.map((id, index) => [id, results[index]]),
  ) as Record<ServiceId, ProbeResult>;
  return { checkedAt: new Date().toISOString(), services };
}
