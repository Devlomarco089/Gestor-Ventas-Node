import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function crearDbSqlite(path) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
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
      movimientos_json TEXT NOT NULL,
      cierre_json TEXT
    );
    CREATE TABLE IF NOT EXISTS ventas (
      id TEXT PRIMARY KEY,
      caja_id TEXT NOT NULL,
      cajero_id TEXT NOT NULL,
      items_json TEXT NOT NULL,
      pagos_json TEXT NOT NULL,
      descuento_centavos INTEGER NOT NULL DEFAULT 0,
      total_centavos INTEGER NOT NULL,
      fecha TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS anulaciones (
      venta_id TEXT PRIMARY KEY,
      id TEXT NOT NULL,
      supervisor_id TEXT NOT NULL,
      motivo TEXT NOT NULL,
      fecha TEXT NOT NULL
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
    CREATE TABLE IF NOT EXISTS tokens_revocados (
      jti TEXT PRIMARY KEY,
      exp INTEGER NOT NULL
    );
  `);
  return db;
}
