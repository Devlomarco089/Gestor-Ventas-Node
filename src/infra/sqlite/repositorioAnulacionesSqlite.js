import { Anulacion } from '../../dominio/anulacion.js';

function aAnulacion(row) {
  if (!row) return null;
  return new Anulacion({
    id: row.id,
    ventaId: row.venta_id,
    supervisorId: row.supervisor_id,
    motivo: row.motivo,
    fecha: new Date(row.fecha),
  });
}

export function crearRepositorioAnulacionesSqlite(db) {
  const stmtObtener = db.prepare('SELECT * FROM anulaciones WHERE venta_id = ?');
  const stmtUpsert = db.prepare(`
    INSERT INTO anulaciones (venta_id, id, supervisor_id, motivo, fecha)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(venta_id) DO UPDATE SET id=excluded.id, supervisor_id=excluded.supervisor_id, motivo=excluded.motivo, fecha=excluded.fecha
  `);
  const stmtEliminar = db.prepare('DELETE FROM anulaciones WHERE venta_id = ?');

  return {
    async obtenerPorVentaId(ventaId) {
      return aAnulacion(stmtObtener.get(ventaId));
    },
    async guardar(anulacion) {
      stmtUpsert.run(
        anulacion.ventaId,
        anulacion.id,
        anulacion.supervisorId,
        anulacion.motivo,
        anulacion.fecha.toISOString(),
      );
    },
    async eliminarPorVentaId(ventaId) {
      stmtEliminar.run(ventaId);
    },
  };
}
