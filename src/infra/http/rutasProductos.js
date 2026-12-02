import { Router } from 'express';

import { ErrorHttp } from './errores.js';

function serializarProducto(producto) {
  return {
    id: producto.id,
    nombre: producto.nombre,
    precioCentavos: producto.precioCentavos,
    stock: producto.stock,
  };
}

export function crearRutasProductos({ listarProductos }) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    if (!listarProductos) {
      next(new ErrorHttp(501, 'NoImplementado', 'Listado de productos no disponible.'));
      return;
    }
    const productos = await listarProductos();
    res.json(productos.map(serializarProducto));
  });

  return router;
}
