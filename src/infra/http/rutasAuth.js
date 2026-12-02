import { Router } from 'express';

import { ErrorHttp } from './errores.js';
import { emitirToken } from '../auth/tokens.js';

function obtenerUsuariosConfigurados() {
  const raw = process.env.AUTH_USERS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // cae al default
    }
  }

  return [
    { id: 'cajero-1', rol: 'cajero', password: 'cajero123' },
    { id: 'sup-1', rol: 'supervisor', password: 'supervisor123' },
  ];
}

export function crearRutasAuth({ config, reloj, autenticacion, revocarToken }) {
  const router = Router();

  router.post('/login', (req, _res, next) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      next(new ErrorHttp(400, 'SolicitudInvalida', 'El cuerpo debe ser un objeto JSON.'));
      return;
    }

    const { id, password } = body;
    if (typeof id !== 'string' || !id.trim() || typeof password !== 'string') {
      next(new ErrorHttp(400, 'SolicitudInvalida', 'id y password son obligatorios.'));
      return;
    }

    const usuarios = obtenerUsuariosConfigurados();
    const usuario = usuarios.find((u) => u.id === id.trim() && u.password === password);

    if (!usuario) {
      next(new ErrorHttp(401, 'NoAutenticado', 'Credenciales inválidas.'));
      return;
    }

    const token = emitirToken({
      usuario: { id: usuario.id, rol: usuario.rol },
      secret: config.authSecret,
      ttlSeconds: config.authTokenTtlSeconds,
      ahora: reloj.ahora(),
    });

    _res.json({
      token,
      tipo: 'Bearer',
      expiraEnSegundos: config.authTokenTtlSeconds,
      usuario: { id: usuario.id, rol: usuario.rol },
    });
  });

  if (autenticacion) {
    router.get('/me', autenticacion, (req, res) => {
      res.json({ usuario: req.usuario, auth: { tipo: req.auth?.tipo ?? 'desconocido' } });
    });

    router.post('/logout', autenticacion, async (req, res, next) => {
      try {
        if (req.auth?.tipo === 'bearer' && req.auth.jti && revocarToken) {
          await revocarToken(req.auth.jti, req.auth.exp);
        }
        res.status(204).end();
      } catch (e) {
        next(e);
      }
    });
  }

  return router;
}
