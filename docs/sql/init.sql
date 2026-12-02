CREATE TABLE IF NOT EXISTS productos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  precio_centavos INTEGER NOT NULL,
  stock INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cajas (
  id TEXT PRIMARY KEY,
  cajero_id TEXT NOT NULL,
  monto_inicial_centavos INTEGER NOT NULL,
  estado TEXT NOT NULL,
  movimientos_json JSONB NOT NULL,
  cierre_json JSONB
);

CREATE TABLE IF NOT EXISTS ventas (
  id TEXT PRIMARY KEY,
  caja_id TEXT NOT NULL,
  cajero_id TEXT NOT NULL,
  items_json JSONB NOT NULL,
  pagos_json JSONB NOT NULL,
  descuento_centavos INTEGER NOT NULL DEFAULT 0,
  total_centavos INTEGER NOT NULL,
  fecha TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS anulaciones (
  venta_id TEXT PRIMARY KEY,
  id TEXT NOT NULL,
  supervisor_id TEXT NOT NULL,
  motivo TEXT NOT NULL,
  fecha TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS idempotencia (
  clave TEXT PRIMARY KEY,
  cajero_id TEXT NOT NULL,
  huella TEXT NOT NULL,
  venta_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS descuentos (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,
  producto_id TEXT,
  cantidad_minima INTEGER,
  porcentaje_bp INTEGER NOT NULL
);
