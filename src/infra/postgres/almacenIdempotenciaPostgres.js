import { obtenerClienteActual } from './contexto.js';

function db(pool) { return obtenerClienteActual() ?? pool; }

export function crearAlmacenIdempotenciaPostgres(pool) {
  return {
    async obtener(clave) {
      const { rows } = await db(pool).query('SELECT * FROM idempotencia WHERE clave=$1', [clave]);
      const row = rows[0];
      if (!row) return null;
      return { cajeroId: row.cajero_id, huella: row.huella, ventaId: row.venta_id };
    },
    async guardar(clave, registro) {
      await db(pool).query(
        `INSERT INTO idempotencia (clave,cajero_id,huella,venta_id) VALUES ($1,$2,$3,$4)
         ON CONFLICT(clave) DO UPDATE SET cajero_id=EXCLUDED.cajero_id, huella=EXCLUDED.huella, venta_id=EXCLUDED.venta_id`,
        [clave, registro.cajeroId, registro.huella, registro.ventaId],
      );
    },
  };
}
