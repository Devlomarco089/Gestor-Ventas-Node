import { Producto } from '../../dominio/producto.js';
import { obtenerClienteActual } from './contexto.js';

function db(pool) { return obtenerClienteActual() ?? pool; }
function aProducto(row) {
  if (!row) return null;
  return new Producto({ id: row.id, nombre: row.nombre, precioCentavos: row.precio_centavos, stock: row.stock });
}

export function crearRepositorioProductosPostgres(pool) {
  return {
    async obtenerPorId(id) {
      const { rows } = await db(pool).query('SELECT * FROM productos WHERE id=$1', [id]);
      return aProducto(rows[0]);
    },
    async obtenerPorIds(ids) {
      if (ids.length === 0) return [];
      const { rows } = await db(pool).query('SELECT * FROM productos WHERE id = ANY($1::text[])', [ids]);
      return rows.map(aProducto);
    },
    async guardar(producto) {
      await db(pool).query(
        `INSERT INTO productos (id,nombre,precio_centavos,stock) VALUES ($1,$2,$3,$4)
         ON CONFLICT(id) DO UPDATE SET nombre=EXCLUDED.nombre, precio_centavos=EXCLUDED.precio_centavos, stock=EXCLUDED.stock`,
        [producto.id, producto.nombre, producto.precioCentavos, producto.stock],
      );
    },
    async listar() {
      const { rows } = await db(pool).query('SELECT * FROM productos ORDER BY id');
      return rows.map(aProducto);
    },
  };
}
