export function crearAlmacenIdempotenciaSqlite(db) {
  const stmtObtener = db.prepare('SELECT * FROM idempotencia WHERE clave = ?');
  const stmtUpsert = db.prepare(`
    INSERT INTO idempotencia (clave, cajero_id, huella, venta_id)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(clave) DO UPDATE SET cajero_id=excluded.cajero_id, huella=excluded.huella, venta_id=excluded.venta_id
  `);

  return {
    async obtener(clave) {
      const row = stmtObtener.get(clave);
      if (!row) return null;
      return { cajeroId: row.cajero_id, huella: row.huella, ventaId: row.venta_id };
    },
    async guardar(clave, registro) {
      stmtUpsert.run(clave, registro.cajeroId, registro.huella, registro.ventaId);
    },
  };
}
