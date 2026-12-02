import { ErrorHttp } from './errores.js';
import { verificarToken } from '../auth/tokens.js';

export function crearAutenticacion({ config, reloj, estaRevocado }) {
  return async function autenticacion(req, _res, next) {
    const auth = req.get('Authorization');

    if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
      const token = auth.slice('Bearer '.length).trim();
      const resultado = verificarToken(token, {
        secret: config.authSecret,
        ahora: reloj.ahora(),
      });

      if (!resultado.ok) {
        const mensaje =
          resultado.motivo === 'expirado'
            ? 'El token expiró.'
            : 'El token no es válido.';
        next(new ErrorHttp(401, 'NoAutenticado', mensaje));
        return;
      }

      if (estaRevocado && (await estaRevocado(resultado.payload.jti))) {
        next(new ErrorHttp(401, 'NoAutenticado', 'El token fue revocado.'));
        return;
      }

      req.usuario = resultado.usuario;
      req.auth = { tipo: 'bearer', jti: resultado.payload.jti, exp: resultado.payload.exp };
      next();
      return;
    }

    if (config.permitirHeadersLegado) {
      const id = req.get('X-Usuario-Id');
      const rol = req.get('X-Rol');
      if (id?.trim() && rol?.trim()) {
        req.usuario = { id: id.trim(), rol: rol.trim() };
        req.auth = { tipo: 'legado' };
        next();
        return;
      }
    }

    next(
      new ErrorHttp(
        401,
        'NoAutenticado',
        'Se requiere Authorization: Bearer <token> (o headers legacy habilitados).',
      ),
    );
  };
}

// Compatibilidad para imports antiguos; usa valores por defecto de desarrollo.
export function autenticacionTemporal(req, res, next) {
  return crearAutenticacion({
    config: { authSecret: 'dev-secret-cambiar-en-produccion', permitirHeadersLegado: true },
    reloj: { ahora: () => new Date() },
  })(req, res, next);
}
