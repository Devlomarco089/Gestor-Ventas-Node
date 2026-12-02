import { Anulacion } from '../../dominio/anulacion.js';
import { obtenerClienteActual } from './contexto.js';

function db(pool) { return obtenerClienteActual() ?? pool; }
function aAnulacion(row) {
  if (!row) return null;
  return new Anulacion({ id: row.id, ventaId: row.venta_id, supervisorId: row.supervisor_id, motivo: row.motivo, fecha: new Date(row.fecha) });
}

export function crearRepositorioAnulacionesPostgres(pool) {
  return {
    async obtenerPorVentaId(ventaId) {
      const { rows } = await db(pool).query('SELECT * FROM anulaciones WHERE venta_id=$1', [ventaId]);
      return aAnulacion(rows[0]);
    },
    async guardar(anulacion) {
      await db(pool).query(
        `INSERT INTO anulaciones (venta_id,id,supervisor_id,motivo,fecha) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT(venta_id) DO UPDATE SET id=EXCLUDED.id, supervisor_id=EXCLUDED.supervisor_id, motivo=EXCLUDED.motivo, fecha=EXCLUDED.fecha`,
        [anulacion.ventaId, anulacion.id, anulacion.supervisorId, anulacion.motivo, anulacion.fecha.toISOString()],
      );
    },
    async eliminarPorVentaId(ventaId) {
      await db(pool).query('DELETE FROM anulaciones WHERE venta_id=$1', [ventaId]);
    },
  };
}
