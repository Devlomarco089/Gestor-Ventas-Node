import { Caja } from '../../dominio/caja.js';
import { obtenerClienteActual } from './contexto.js';

function db(pool) { return obtenerClienteActual() ?? pool; }
function revivirFechas(obj) {
  if (obj == null) return obj;
  if (Array.isArray(obj)) return obj.map(revivirFechas);
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if ((k === 'fecha' || k === 'fechaCierre') && typeof v === 'string') out[k] = new Date(v);
      else out[k] = revivirFechas(v);
    }
    return out;
  }
  return obj;
}
function aCaja(row) {
  if (!row) return null;
  return new Caja({
    id: row.id,
    cajeroId: row.cajero_id,
    montoInicialCentavos: row.monto_inicial_centavos,
    estado: row.estado,
    movimientos: revivirFechas(row.movimientos_json),
    cierre: row.cierre_json ? revivirFechas(row.cierre_json) : null,
  });
}

export function crearRepositorioCajasPostgres(pool) {
  return {
    async obtenerPorId(id) {
      const { rows } = await db(pool).query('SELECT * FROM cajas WHERE id=$1', [id]);
      return aCaja(rows[0]);
    },
    async obtenerAbiertaPorCajero(cajeroId) {
      const { rows } = await db(pool).query(
        "SELECT * FROM cajas WHERE cajero_id=$1 AND estado='abierta' LIMIT 1",
        [cajeroId],
      );
      return aCaja(rows[0]);
    },
    async guardar(caja) {
      await db(pool).query(
        `INSERT INTO cajas (id,cajero_id,monto_inicial_centavos,estado,movimientos_json,cierre_json)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb)
         ON CONFLICT(id) DO UPDATE SET cajero_id=EXCLUDED.cajero_id, monto_inicial_centavos=EXCLUDED.monto_inicial_centavos,
           estado=EXCLUDED.estado, movimientos_json=EXCLUDED.movimientos_json, cierre_json=EXCLUDED.cierre_json`,
        [caja.id, caja.cajeroId, caja.montoInicialCentavos, caja.estado, JSON.stringify(caja.movimientos), caja.cierre ? JSON.stringify(caja.cierre) : null],
      );
    },
  };
}
