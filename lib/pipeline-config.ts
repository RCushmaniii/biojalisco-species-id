/**
 * Every tunable number in the identification pipeline, in one place.
 *
 * Two readers depend on this file:
 *   1. the pipeline itself (lib/inaturalist.ts, lib/openai.ts, lib/blob.ts ...)
 *   2. the admin workflow diagram at /admin/workflow (lib/workflow.ts)
 *
 * Because both read the same values, the diagram cannot drift from what the
 * code does. If you change a number here, the diagram changes with it. If you
 * add a hard-coded limit somewhere else, the diagram will not know about it,
 * so add it here instead.
 *
 * Plain constants only. This file is imported by browser code (lib/exif.ts),
 * so it must never import a server-only module.
 */
export const PIPELINE = {
  /** Browser-side preparation of the photo. See lib/exif.ts. */
  upload: {
    /** Longest side, in pixels, of what the browser sends. */
    maxDimensionPx: 1920,
    /**
     * Ceiling for the encoded image, in characters. Vercel rejects request
     * bodies over 4.5 MB with a 413 before the function runs, so this must
     * stay under that. Do not raise it.
     */
    maxChars: 4_000_000,
    /** JPEG qualities tried in order until the image fits under maxChars. */
    jpegQualitySteps: [0.85, 0.72, 0.6],
    /** Largest file the picker accepts before any processing. */
    maxFileBytes: 20 * 1024 * 1024,
    /** Longest field note kept, in characters. */
    maxNotesChars: 500,
  },

  /** POST /api/identify. */
  identify: {
    rateLimitMax: 10,
    rateLimitWindowMs: 15 * 60 * 1000,
    /** Vercel function limit, in seconds. */
    maxDurationSeconds: 60,
  },

  /** iNaturalist regional species context. See lib/inaturalist.ts. */
  inaturalist: {
    /** Tight on purpose: surfaces local endemics over widespread species. */
    radiusKm: 15,
    qualityGrade: "research",
    /** Species requested from iNaturalist. */
    maxSpecies: 50,
    /** Species passed on to the model, to keep the prompt short. */
    promptSpecies: 30,
    timeoutMs: 8000,
  },

  /** OpenStreetMap Nominatim geocoding. See lib/nominatim.ts. */
  nominatim: { timeoutMs: 5000 },

  /** Open-Meteo elevation lookup. See lib/elevation.ts. */
  elevation: { timeoutMs: 3000 },

  /** The vision model call. See lib/openai.ts. */
  vision: {
    model: "gpt-4o",
    detail: "high",
    maxTokens: 1500,
    temperature: 0.3,
  },

  /** GBIF taxonomy and IUCN enrichment. See lib/gbif.ts. */
  gbif: { timeoutMs: 6000 },

  /** EncicloVida / CONABIO enrichment. See lib/enciclovida.ts. */
  enciclovida: { timeoutMs: 6000 },

  /** What is written to Vercel Blob. See lib/blob.ts. */
  storage: {
    maxDimensionPx: 1920,
    jpegQuality: 80,
    access: "private",
  },

  /** GET /api/image, the public proxy in front of private Blob storage. */
  imageProxy: {
    rateLimitMax: 300,
    rateLimitWindowMs: 60 * 1000,
  },

  /** The shared counter store behind every rate limit (lib/rate-limit.ts). */
  rateLimit: {
    /** A check with no answer from the database after this long falls back to memory. */
    storeTimeoutMs: 2_000,
  },

  /** GET /api/admin/status, the live checks behind the workflow diagram. */
  adminStatus: {
    rateLimitMax: 10,
    rateLimitWindowMs: 10 * 60 * 1000,
    /** Each probe is abandoned after this long. */
    probeTimeoutMs: 10_000,
  },
} as const;
