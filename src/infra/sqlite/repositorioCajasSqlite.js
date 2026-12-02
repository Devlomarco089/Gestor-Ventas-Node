import { Caja } from '../../dominio/caja.js';

function revivirFechas(obj) {
  if (obj == null) return obj;
  if (Array.isArray(obj)) return obj.map(revivirFechas);
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if ((k === 'fecha' || k === 'fechaCierre') && typeof v === 'string') {
        out[k] = new Date(v);
      } else {
        out[k] = revivirFechas(v);
      }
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
    movimientos: revivirFechas(JSON.parse(row.movimientos_json)),
    cierre: row.cierre_json ? revivirFechas(JSON.parse(row.cierre_json)) : null,
  });
}

export function crearRepositorioCajasSqlite(db) {
  const stmtObtener = db.prepare('SELECT * FROM cajas WHERE id = ?');
  const stmtAbiertaPorCajero = db.prepare(
    "SELECT * FROM cajas WHERE cajero_id = ? AND estado = 'abierta' LIMIT 1",
  );
  const stmtUpsert = db.prepare(`
    INSERT INTO cajas (id, cajero_id, monto_inicial_centavos, estado, movimientos_json, cierre_json)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      cajero_id=excluded.cajero_id,
      monto_inicial_centavos=excluded.monto_inicial_centavos,
      estado=excluded.estado,
      movimientos_json=excluded.movimientos_json,
      cierre_json=excluded.cierre_json
  `);

  return {
    async obtenerPorId(id) {
      return aCaja(stmtObtener.get(id));
    },
    async obtenerAbiertaPorCajero(cajeroId) {
      return aCaja(stmtAbiertaPorCajero.get(cajeroId));
    },
    async guardar(caja) {
      stmtUpsert.run(
        caja.id,
        caja.cajeroId,
        caja.montoInicialCentavos,
        caja.estado,
        JSON.stringify(caja.movimientos),
        caja.cierre ? JSON.stringify(caja.cierre) : null,
      );
    },
  };
}
