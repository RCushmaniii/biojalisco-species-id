import { pgTable, uuid, text, real, integer, bigint, jsonb, timestamp, boolean, index, primaryKey } from 'drizzle-orm/pg-core';

export const observations = pgTable('observations', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').notNull(),
  imageUrl: text('image_url').notNull(),
  imageBlobPathname: text('image_blob_pathname'),
  latitude: real('latitude'),
  longitude: real('longitude'),
  commonName: text('common_name'),
  nombreComun: text('nombre_comun'),
  scientificName: text('scientific_name'),
  breed: text('breed'),
  confidence: integer('confidence'),
  taxonomy: jsonb('taxonomy'),
  ecology: jsonb('ecology'),
  geography: jsonb('geography'),
  conservation: jsonb('conservation'),
  similarSpecies: jsonb('similar_species'),
  imageOrientation: text('image_orientation'),
  featured: boolean('featured').default(false),
  description: text('description'),
  descripcion: text('descripcion'),
  funFact: text('fun_fact'),
  error: text('error'),
  suggestion: text('suggestion'),
  locationInfo: jsonb('location_info'),
  imageMetadata: jsonb('image_metadata'),
  gpsSource: text('gps_source'),
  elevation: integer('elevation'),
  environmentNotes: text('environment_notes'),
  // Enrichment as returned at identification time, so a saved observation can
  // still show what an outside source confirmed. Null on older rows.
  gbif: jsonb('gbif'),
  enciclovida: jsonb('enciclovida'),
  // Approval workflow
  status: text('status').default('pending').notNull(),
  reviewerNotes: text('reviewer_notes'),
  reviewedBy: text('reviewed_by'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  originalAiIdentification: jsonb('original_ai_identification'),
  identifiedAt: timestamp('identified_at', { withTimezone: true }).defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('idx_observations_user_id').on(table.userId),
  index('idx_observations_created_at').on(table.createdAt),
  index('idx_observations_scientific_name').on(table.scientificName),
  index('idx_observations_status').on(table.status),
]);

// Request counters for lib/rate-limit.ts. One row per limiter key per time
// window. `key` never holds a raw user id or IP address: the limiter stores a
// keyed one-way hash. The limiter deletes expired rows itself, the next time
// any request is counted, so this table stays a few rows long. There is no
// scheduled job: on a day with no requests, the last rows wait for the next.
export const rateLimits = pgTable('rate_limits', {
  key: text('key').notNull(),
  // Window number: epoch milliseconds divided by the window length.
  bucket: bigint('bucket', { mode: 'number' }).notNull(),
  count: integer('count').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.key, table.bucket] }),
  index('idx_rate_limits_expires_at').on(table.expiresAt),
]);
