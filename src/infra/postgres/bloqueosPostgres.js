import { ejecutarConCliente } from './contexto.js';

function hashClave(clave) {
  let h = 0;
  for (let i = 0; i < clave.length; i++) {
    h = (h * 31 + clave.charCodeAt(i)) | 0;
  }
  return h;
}

export function crearBloqueosPostgres(pool) {
  return {
    async conBloqueo(claves, tarea) {
      const clavesOrdenadas = [...new Set(claves)].sort();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const clave of clavesOrdenadas) {
          await client.query('SELECT pg_advisory_xact_lock($1)', [hashClave(clave)]);
        }
        const resultado = await ejecutarConCliente(client, () => tarea());
        await client.query('COMMIT');
        return resultado;
      } catch (e) {
        try { await client.query('ROLLBACK'); } catch { /* ignore */ }
        throw e;
      } finally {
        client.release();
      }
    },
  };
}
