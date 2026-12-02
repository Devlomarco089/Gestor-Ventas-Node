import { Router } from 'express';

import {
  validarAnulacion,
  validarIdVenta,
  validarIdempotencyKey,
  validarVenta,
} from './validacion.js';

function serializarVenta(venta) {
  return {
    id: venta.id,
    cajaId: venta.cajaId,
    cajeroId: venta.cajeroId,
    items: venta.items,
    pagos: venta.pagos,
    descuentoCentavos: venta.descuentoCentavos,
    totalCentavos: venta.totalCentavos,
    fecha: venta.fecha,
  };
}

function serializarAnulacion(anulacion) {
  return {
    id: anulacion.id,
    ventaId: anulacion.ventaId,
    supervisorId: anulacion.supervisorId,
    motivo: anulacion.motivo,
    fecha: anulacion.fecha,
  };
}

function parsearPaginacion(query) {
  const limitRaw = query.limit;
  const offsetRaw = query.offset;
  const limit = limitRaw === undefined ? 50 : Number(limitRaw);
  const offset = offsetRaw === undefined ? 0 : Number(offsetRaw);
  return {
    limit: Number.isInteger(limit) && limit > 0 ? Math.min(limit, 200) : 50,
    offset: Number.isInteger(offset) && offset >= 0 ? offset : 0,
  };
}

export function crearRutasVentas({ registrarVenta, obtenerVenta, anularVenta, listarVentas }) {
  const router = Router();

  router.post('/', async (req, res) => {
    const claveIdempotencia = validarIdempotencyKey(req);
    const { items, pagos } = validarVenta(req.body);
    const { venta, replay } = await registrarVenta({
      usuario: req.usuario,
      claveIdempotencia,
      items,
      pagos,
    });

    if (replay) {
      res.set('Idempotent-Replayed', 'true');
    }

    res.status(201).json(serializarVenta(venta));
  });

  router.get('/', async (req, res) => {
    if (!listarVentas) {
      res.status(501).json({ error: { codigo: 'NoImplementado', mensaje: 'Listado no disponible.' } });
      return;
    }
    const { limit, offset } = parsearPaginacion(req.query);
    const ventas = await listarVentas({ usuario: req.usuario, limit, offset });
    res.json(ventas.map(serializarVenta));
  });

  router.get('/:id', async (req, res) => {
    const ventaId = validarIdVenta(req.params.id);
    const venta = await obtenerVenta({
      usuario: req.usuario,
      ventaId,
    });

    res.json(serializarVenta(venta));
  });

  router.post('/:id/anulacion', async (req, res) => {
    const ventaId = validarIdVenta(req.params.id);
    const claveIdempotencia = validarIdempotencyKey(req);
    const { motivo } = validarAnulacion(req.body);
    const { anulacion, replay } = await anularVenta({
      usuario: req.usuario,
      claveIdempotencia,
      ventaId,
      motivo,
    });

    if (replay) {
      res.set('Idempotent-Replayed', 'true');
    }

    res.status(201).json(serializarAnulacion(anulacion));
  });

  return router;
}
