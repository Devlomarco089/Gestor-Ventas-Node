export function crearRepositorioDescuentosSqlite(db) {
  const stmtListar = db.prepare('SELECT * FROM descuentos ORDER BY id');
  const stmtUpsert = db.prepare(`
    INSERT INTO descuentos (id, tipo, producto_id, cantidad_minima, porcentaje_bp)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET tipo=excluded.tipo, producto_id=excluded.producto_id,
      cantidad_minima=excluded.cantidad_minima, porcentaje_bp=excluded.porcentaje_bp
  `);

  return {
    async listar() {
      return stmtListar.all().map((row) => {
        const base = { id: row.id, tipo: row.tipo, porcentajeBp: row.porcentaje_bp };
        if (row.tipo === 'producto') base.productoId = row.producto_id;
        if (row.tipo === 'cantidad') {
          base.productoId = row.producto_id;
          base.cantidadMinima = row.cantidad_minima;
        }
        return base;
      });
    },
    async guardar(regla) {
      stmtUpsert.run(
        regla.id,
        regla.tipo,
        regla.productoId ?? null,
        regla.cantidadMinima ?? null,
        regla.porcentajeBp,
      );
    },
  };
}
