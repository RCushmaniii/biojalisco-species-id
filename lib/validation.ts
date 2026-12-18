const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * True when the value has the shape of a UUID.
 *
 * Observation ids arrive straight from the URL. The `id` column is a Postgres
 * `uuid`, and comparing it to anything else makes the query throw (a 500)
 * where the honest answer is "no such observation" (a 404). Check with this
 * before the value reaches the database.
 */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
