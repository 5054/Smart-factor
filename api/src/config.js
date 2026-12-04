// Reads settings from the environment. Real values live in api/.env on each
// developer's machine (never committed); .env.example lists the names.

const MIN_SECRET_LENGTH = 32;

export function loadConfig(env = process.env) {
  const jwtSecret = env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be set and at least ${MIN_SECRET_LENGTH} characters`);
  }
  return Object.freeze({
    port: toPort(env.PORT, 4000),
    databaseUrl: env.DATABASE_URL || null,
    jwtSecret,
    services: Object.freeze({
      vsdc: env.VSDC_URL || null,
      lender: env.LENDER_URL || null,
      zamtel: env.ZAMTEL_URL || null,
    }),
    serviceTimeoutMs: toPositiveInt(env.SERVICE_TIMEOUT_MS, 5000),
  });
}

function toPort(value, fallback) {
  if (value === undefined || value === '') return fallback;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`PORT must be 1-65535, got ${value}`);
  return port;
}

function toPositiveInt(value, fallback) {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`Expected a positive integer, got ${value}`);
  return n;
}
