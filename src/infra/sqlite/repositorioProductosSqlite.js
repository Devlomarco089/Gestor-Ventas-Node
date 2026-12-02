import { Producto } from '../../dominio/producto.js';

export function crearRepositorioProductosSqlite(db) {
  const stmtObtener = db.prepare('SELECT * FROM productos WHERE id = ?');
  const stmtListar = db.prepare('SELECT * FROM productos ORDER BY id');
  const stmtUpsert = db.prepare(`
    INSERT INTO productos (id, nombre, precio_centavos, stock)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET nombre=excluded.nombre, precio_centavos=excluded.precio_centavos, stock=excluded.stock
  `);

  function aProducto(row) {
    if (!row) return null;
    return new Producto({
      id: row.id,
      nombre: row.nombre,
      precioCentavos: row.precio_centavos,
      stock: row.stock,
    });
  }

  return {
    async obtenerPorId(id) {
      return aProducto(stmtObtener.get(id));
    },
    async obtenerPorIds(ids) {
      return ids.map((id) => aProducto(stmtObtener.get(id))).filter(Boolean);
    },
    async guardar(producto) {
      stmtUpsert.run(producto.id, producto.nombre, producto.precioCentavos, producto.stock);
    },
    listar() {
      return stmtListar.all().map(aProducto);
    },
  };
}
