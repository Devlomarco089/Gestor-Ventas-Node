import { obtenerClienteActual } from './contexto.js';

function db(pool) { return obtenerClienteActual() ?? pool; }

export function crearRepositorioTokensRevocadosPostgres(pool) {
  return {
    async revocar(jti, exp) {
      if (!jti) return;
      await db(pool).query('INSERT INTO tokens_revocados (jti, exp) VALUES ($1,$2) ON CONFLICT(jti) DO NOTHING', [jti, exp ?? 0]);
    },
    async estaRevocado(jti) {
      if (!jti) return false;
      const { rows } = await db(pool).query('SELECT jti FROM tokens_revocados WHERE jti=$1', [jti]);
      return rows.length > 0;
    },
  };
}
