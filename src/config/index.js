const rawPort = process.env.PORT;
const port = rawPort === undefined ? 3000 : Number(rawPort);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(
    `[config] La variable de entorno PORT es inválida (valor recibido: ${JSON.stringify(rawPort)}). Debe ser un número entero entre 1 y 65535.`,
  );
  process.exit(1);
}

const authSecret = process.env.AUTH_SECRET?.trim() || 'dev-secret-cambiar-en-produccion';
const authTokenTtlSeconds = Number(process.env.AUTH_TOKEN_TTL_SECONDS ?? 28800);
const permitirHeadersLegado =
  (process.env.AUTH_LEGACY_HEADERS ?? 'true').trim().toLowerCase() !== 'false';
const persistencia = (process.env.PERSISTENCIA ?? 'memoria').trim().toLowerCase();
const sqlitePath = process.env.SQLITE_PATH?.trim() || './data/gestor-ventas.db';
const databaseUrl = process.env.DATABASE_URL?.trim() || '';
const logLevel = (process.env.LOG_LEVEL ?? 'info').trim().toLowerCase();
const logSilencioso =
  (process.env.LOG_SILENT ?? '').trim().toLowerCase() === 'true' ||
  process.env.NODE_TEST_CONTEXT !== undefined;
const djangoWebhookUrl = (process.env.DJANGO_WEBHOOK_URL ?? '').trim();
const djangoWebhookSecret = (process.env.DJANGO_WEBHOOK_SECRET ?? '').trim();

export const config = {
  port,
  authSecret,
  authTokenTtlSeconds:
    Number.isInteger(authTokenTtlSeconds) && authTokenTtlSeconds > 0
      ? authTokenTtlSeconds
      : 28800,
  permitirHeadersLegado,
  persistencia,
  sqlitePath,
  databaseUrl,
  logLevel,
  logSilencioso,
  djangoWebhookUrl,
  djangoWebhookSecret,
};
