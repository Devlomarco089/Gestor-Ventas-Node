import { Venta } from '../../dominio/venta.js';

function aVenta(row) {
  if (!row) return null;
  return new Venta({
    id: row.id,
    cajaId: row.caja_id,
    cajeroId: row.cajero_id,
    items: JSON.parse(row.items_json),
    pagos: JSON.parse(row.pagos_json),
    descuentoCentavos: row.descuento_centavos,
    totalCentavos: row.total_centavos,
    fecha: new Date(row.fecha),
  });
}

export function crearRepositorioVentasSqlite(db) {
  const stmtObtener = db.prepare('SELECT * FROM ventas WHERE id = ?');
  const stmtListar = db.prepare('SELECT * FROM ventas ORDER BY fecha, id');
  const stmtListarPorCajero = db.prepare(
    'SELECT * FROM ventas WHERE cajero_id = ? ORDER BY fecha, id',
  );
  const stmtUpsert = db.prepare(`
    INSERT INTO ventas (id, caja_id, cajero_id, items_json, pagos_json, descuento_centavos, total_centavos, fecha)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      caja_id=excluded.caja_id, cajero_id=excluded.cajero_id, items_json=excluded.items_json,
      pagos_json=excluded.pagos_json, descuento_centavos=excluded.descuento_centavos,
      total_centavos=excluded.total_centavos, fecha=excluded.fecha
  `);

  return {
    async obtenerPorId(id) {
      return aVenta(stmtObtener.get(id));
    },
    async guardar(venta) {
      stmtUpsert.run(
        venta.id,
        venta.cajaId,
        venta.cajeroId,
        JSON.stringify(venta.items),
        JSON.stringify(venta.pagos),
        venta.descuentoCentavos,
        venta.totalCentavos,
        venta.fecha.toISOString(),
      );
    },
    listar() {
      return stmtListar.all().map(aVenta);
    },
    listarPorCajero(cajeroId) {
      return stmtListarPorCajero.all(cajeroId).map(aVenta);
    },
  };
}
