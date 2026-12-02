import { Venta } from '../../dominio/venta.js';
import { obtenerClienteActual } from './contexto.js';

function db(pool) { return obtenerClienteActual() ?? pool; }
function json(v) { return typeof v === 'string' ? JSON.parse(v) : v; }
function aVenta(row) {
  if (!row) return null;
  return new Venta({
    id: row.id,
    cajaId: row.caja_id,
    cajeroId: row.cajero_id,
    items: json(row.items_json),
    pagos: json(row.pagos_json),
    descuentoCentavos: row.descuento_centavos,
    totalCentavos: row.total_centavos,
    fecha: new Date(row.fecha),
  });
}

export function crearRepositorioVentasPostgres(pool) {
  return {
    async obtenerPorId(id) {
      const { rows } = await db(pool).query('SELECT * FROM ventas WHERE id=$1', [id]);
      return aVenta(rows[0]);
    },
    async guardar(venta) {
      await db(pool).query(
        `INSERT INTO ventas (id,caja_id,cajero_id,items_json,pagos_json,descuento_centavos,total_centavos,fecha)
         VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,$8)
         ON CONFLICT(id) DO UPDATE SET caja_id=EXCLUDED.caja_id,cajero_id=EXCLUDED.cajero_id,items_json=EXCLUDED.items_json,
           pagos_json=EXCLUDED.pagos_json,descuento_centavos=EXCLUDED.descuento_centavos,total_centavos=EXCLUDED.total_centavos,fecha=EXCLUDED.fecha`,
        [venta.id, venta.cajaId, venta.cajeroId, JSON.stringify(venta.items), JSON.stringify(venta.pagos), venta.descuentoCentavos, venta.totalCentavos, venta.fecha.toISOString()],
      );
    },
    async listar() {
      const { rows } = await db(pool).query('SELECT * FROM ventas ORDER BY fecha, id');
      return rows.map(aVenta);
    },
    async listarPorCajero(cajeroId) {
      const { rows } = await db(pool).query('SELECT * FROM ventas WHERE cajero_id=$1 ORDER BY fecha, id', [cajeroId]);
      return rows.map(aVenta);
    },
  };
}
