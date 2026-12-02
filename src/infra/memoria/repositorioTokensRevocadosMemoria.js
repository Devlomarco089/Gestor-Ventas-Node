export function crearRepositorioTokensRevocadosMemoria() {
  const revocados = new Map(); // jti -> exp
  return {
    async revocar(jti, exp) {
      if (jti) revocados.set(jti, exp ?? 0);
    },
    async estaRevocado(jti) {
      if (!jti) return false;
      const exp = revocados.get(jti);
      if (exp === undefined) return false;
      // limpieza oportunista
      const ahora = Math.floor(Date.now() / 1000);
      if (exp && exp <= ahora) {
        revocados.delete(jti);
        return false;
      }
      return true;
    },
  };
}
