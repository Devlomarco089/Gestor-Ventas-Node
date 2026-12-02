import { obtenerClienteActual } from './contexto.js';

function db(pool) { return obtenerClienteActual() ?? pool; }

export function crearRepositorioDescuentosPostgres(pool) {
  return {
    async listar() {
      const { rows } = await db(pool).query('SELECT * FROM descuentos ORDER BY id');
      return rows.map((row) => {
        const base = { id: row.id, tipo: row.tipo, porcentajeBp: row.porcentaje_bp };
        if (row.tipo === 'producto') base.productoId = row.producto_id;
        if (row.tipo === 'cantidad') { base.productoId = row.producto_id; base.cantidadMinima = row.cantidad_minima; }
        return base;
      });
    },
    async guardar(regla) {
      await db(pool).query(
        `INSERT INTO descuentos (id,tipo,producto_id,cantidad_minima,porcentaje_bp) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT(id) DO UPDATE SET tipo=EXCLUDED.tipo, producto_id=EXCLUDED.producto_id, cantidad_minima=EXCLUDED.cantidad_minima, porcentaje_bp=EXCLUDED.porcentaje_bp`,
        [regla.id, regla.tipo, regla.productoId ?? null, regla.cantidadMinima ?? null, regla.porcentajeBp],
      );
    },
  };
}
