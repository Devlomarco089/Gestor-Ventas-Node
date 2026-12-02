export async function crearPoolPostgres(databaseUrl) {
  let pg;
  try {
    pg = await import('pg');
  } catch {
    throw new Error(
      'PERSISTENCIA=postgres requiere el paquete "pg". Instalalo con: npm install pg',
    );
  }
  const Pool = pg.default?.Pool ?? pg.Pool;
  const pool = new Pool({ connectionString: databaseUrl });
  return pool;
}
