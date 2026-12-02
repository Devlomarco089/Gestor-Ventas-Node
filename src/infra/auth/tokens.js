import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

function base64url(valor) {
  return Buffer.from(valor).toString('base64url');
}

function desdeBase64url(valor) {
  return Buffer.from(valor, 'base64url').toString('utf8');
}

function firma(payloadB64, secret) {
  return createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

export function emitirToken({ usuario, secret, ttlSeconds, ahora = new Date() }) {
  const emitidoEn = Math.floor(ahora.getTime() / 1000);
  const payload = {
    sub: usuario.id,
    rol: usuario.rol,
    jti: randomUUID(),
    iat: emitidoEn,
    exp: emitidoEn + ttlSeconds,
  };
  const payloadB64 = base64url(JSON.stringify(payload));
  const sig = firma(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

export function verificarToken(token, { secret, ahora = new Date() }) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, motivo: 'malformado' };
  }

  const [payloadB64, sig, extra] = token.split('.');
  if (!payloadB64 || !sig || extra !== undefined) {
    return { ok: false, motivo: 'malformado' };
  }

  const esperada = firma(payloadB64, secret);
  const sigBuf = Buffer.from(sig);
  const esperadaBuf = Buffer.from(esperada);
  if (sigBuf.length !== esperadaBuf.length || !timingSafeEqual(sigBuf, esperadaBuf)) {
    return { ok: false, motivo: 'firma' };
  }

  let payload;
  try {
    payload = JSON.parse(desdeBase64url(payloadB64));
  } catch {
    return { ok: false, motivo: 'malformado' };
  }

  if (typeof payload.sub !== 'string' || typeof payload.rol !== 'string' || !Number.isInteger(payload.exp)) {
    return { ok: false, motivo: 'malformado' };
  }

  const ahoraSeg = Math.floor(ahora.getTime() / 1000);
  if (payload.exp <= ahoraSeg) {
    return { ok: false, motivo: 'expirado' };
  }

  return { ok: true, usuario: { id: payload.sub, rol: payload.rol }, payload };
}
