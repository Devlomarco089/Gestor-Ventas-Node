import { randomUUID } from 'node:crypto';

import express from 'express';

import { config as configPorDefecto } from '../../config/index.js';
import { crearRelojSistema } from '../reloj.js';
import { crearAutenticacion } from './autenticacion.js';
import { ErrorHttp, middlewareErrores } from './errores.js';
import { crearRutasAuth } from './rutasAuth.js';
import { crearRutasCajas } from './rutasCajas.js';
import { crearRutasProductos } from './rutasProductos.js';
import { crearRutasVentas } from './rutasVentas.js';

export function crearApp({
  abrirCaja,
  registrarVenta,
  anularVenta,
  cerrarCaja,
  obtenerCajaActual,
  obtenerVenta,
  listarProductos,
  guardarProducto,
  obtenerProductoPorId,
  listarVentas,
  estaRevocadoToken,
  revocarToken,
  config = configPorDefecto,
  reloj = crearRelojSistema(),
}) {
  const app = express();
  const autenticacion = crearAutenticacion({ config, reloj, estaRevocado: estaRevocadoToken });

  app.use((req, res, next) => {
    const inicio = Date.now();
    req.idCorrelacion = req.get('X-Correlation-Id')?.trim() || randomUUID();
    res.set('X-Correlation-Id', req.idCorrelacion);
    res.on('finish', () => {
      if (config.logSilencioso) return;
      const duracionMs = Date.now() - inicio;
      console.log(
        JSON.stringify({
          nivel: 'info',
          tipo: 'http',
          idCorrelacion: req.idCorrelacion,
          metodo: req.method,
          ruta: req.originalUrl,
          estado: res.statusCode,
          duracionMs,
        }),
      );
    });
    next();
  });

  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/auth', crearRutasAuth({ config, reloj, autenticacion, revocarToken }));

  app.use(
    '/productos',
    autenticacion,
    crearRutasProductos({ listarProductos, guardarProducto, obtenerProductoPorId }),
  );

  app.use(
    '/cajas',
    autenticacion,
    crearRutasCajas({ abrirCaja, cerrarCaja, obtenerCajaActual }),
  );

  app.use(
    '/ventas',
    autenticacion,
    crearRutasVentas({ registrarVenta, obtenerVenta, anularVenta, listarVentas }),
  );

  app.use((_req, _res, next) => {
    next(new ErrorHttp(404, 'RutaNoEncontrada', 'La ruta solicitada no existe.'));
  });

  app.use(middlewareErrores);

  return app;
}
