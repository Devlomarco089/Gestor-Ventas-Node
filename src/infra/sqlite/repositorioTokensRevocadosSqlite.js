export function crearRepositorioTokensRevocadosSqlite(db) {
  const stmtRevocar = db.prepare(
    'INSERT INTO tokens_revocados (jti, exp) VALUES (?, ?) ON CONFLICT(jti) DO NOTHING',
  );
  const stmtEsta = db.prepare('SELECT jti FROM tokens_revocados WHERE jti = ?');
  return {
    async revocar(jti, exp) {
      if (jti) stmtRevocar.run(jti, exp ?? 0);
    },
    async estaRevocado(jti) {
      if (!jti) return false;
      return Boolean(stmtEsta.get(jti));
    },
  };
}
