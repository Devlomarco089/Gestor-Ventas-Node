import { Router } from 'express';

import { ErrorHttp } from './errores.js';
import { Producto } from '../../dominio/producto.js';

function serializarProducto(producto) {
  return {
    id: producto.id,
    nombre: producto.nombre,
    precioCentavos: producto.precioCentavos,
    stock: producto.stock,
  };
}

function parsearPaginacion(query) {
  const limit = query.limit === undefined ? 50 : Number(query.limit);
  const offset = query.offset === undefined ? 0 : Number(query.offset);
  return {
    limit: Number.isInteger(limit) && limit > 0 ? Math.min(limit, 200) : 50,
    offset: Number.isInteger(offset) && offset >= 0 ? offset : 0,
  };
}

export function crearRutasProductos({ listarProductos, guardarProducto, obtenerProductoPorId }) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      if (!listarProductos) {
        next(new ErrorHttp(501, 'NoImplementado', 'Listado de productos no disponible.'));
        return;
      }
      const { limit, offset } = parsearPaginacion(req.query);
      const productos = await listarProductos({ limit, offset });
      res.json(productos.map(serializarProducto));
    } catch (e) {
      next(e);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      if (req.usuario?.rol !== 'supervisor') {
        throw new ErrorHttp(403, 'SinPermiso', 'Se requiere rol supervisor.');
      }
      if (!guardarProducto) throw new ErrorHttp(501, 'NoImplementado', 'No disponible.');
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new ErrorHttp(400, 'SolicitudInvalida', 'El cuerpo debe ser un objeto JSON.');
      }
      const producto = new Producto({
        id: String(body.id ?? '').trim(),
        nombre: String(body.nombre ?? '').trim(),
        precioCentavos: body.precioCentavos,
        stock: body.stock,
      });
      await guardarProducto(producto);
      res.status(201).json(serializarProducto(producto));
    } catch (e) {
      next(e);
    }
  });

  router.patch('/:id', async (req, res, next) => {
    try {
      if (req.usuario?.rol !== 'supervisor') {
        throw new ErrorHttp(403, 'SinPermiso', 'Se requiere rol supervisor.');
      }
      if (!guardarProducto || !obtenerProductoPorId) {
        throw new ErrorHttp(501, 'NoImplementado', 'No disponible.');
      }
      const actual = await obtenerProductoPorId(req.params.id);
      if (!actual) throw new ErrorHttp(404, 'ProductoNoEncontrado', 'El producto no existe.');
      const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
      const producto = new Producto({
        id: actual.id,
        nombre: body.nombre !== undefined ? String(body.nombre).trim() : actual.nombre,
        precioCentavos: body.precioCentavos !== undefined ? body.precioCentavos : actual.precioCentavos,
        stock: body.stock !== undefined ? body.stock : actual.stock,
      });
      await guardarProducto(producto);
      res.json(serializarProducto(producto));
    } catch (e) {
      next(e);
    }
  });

  return router;
}
