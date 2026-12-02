import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { crearApp } from '../../src/infra/http/crearApp.js';
import { crearComposicion } from '../../src/composicion.js';

let servidor;
let baseUrl;

before(async () => {
  const app = crearApp(crearComposicion());
  await new Promise((resolve) => {
    servidor = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${servidor.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve, reject) => servidor.close((e) => (e ? reject(e) : resolve())));
});

async function pedir(ruta, { metodo = 'GET', headers = {}, body } = {}) {
  const resp = await fetch(`${baseUrl}${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const texto = await resp.text();
  return { resp, json: texto ? JSON.parse(texto) : null };
}

test('auth login emite token y permite acceder con Bearer', async () => {
  const login = await pedir('/auth/login', {
    metodo: 'POST',
    body: { id: 'cajero-1', password: 'cajero123' },
  });
  assert.equal(login.resp.status, 200);
  assert.equal(login.json.usuario.rol, 'cajero');
  assert.equal(typeof login.json.token, 'string');

  const productos = await pedir('/productos', {
    headers: { Authorization: `Bearer ${login.json.token}` },
  });
  assert.equal(productos.resp.status, 200);
  assert.ok(Array.isArray(productos.json));
  assert.ok(productos.json.length >= 1);
});

test('auth login rechaza credenciales inválidas', async () => {
  const login = await pedir('/auth/login', {
    metodo: 'POST',
    body: { id: 'cajero-1', password: 'mal' },
  });
  assert.equal(login.resp.status, 401);
  assert.equal(login.json.error.codigo, 'NoAutenticado');
});

test('GET /productos lista productos con headers legacy', async () => {
  const resp = await pedir('/productos', {
    headers: { 'X-Usuario-Id': 'cajero-a', 'X-Rol': 'cajero' },
  });
  assert.equal(resp.resp.status, 200);
  assert.ok(resp.json.some((p) => p.id === 'prod-1'));
});

test('GET /ventas lista solo ventas propias del cajero', async () => {
  const usuario = 'cajero-listado';
  await pedir('/cajas/abrir', {
    metodo: 'POST',
    headers: { 'X-Usuario-Id': usuario, 'X-Rol': 'cajero' },
    body: { montoInicialCentavos: 1000 },
  });
  const venta = await pedir('/ventas', {
    metodo: 'POST',
    headers: { 'X-Usuario-Id': usuario, 'X-Rol': 'cajero', 'Idempotency-Key': 'list-1' },
    body: {
      items: [{ productoId: 'prod-5', cantidad: 1 }],
      pagos: [{ medio: 'efectivo', montoCentavos: 198000 }],
    },
  });
  assert.equal(venta.resp.status, 201);

  const listado = await pedir('/ventas', {
    headers: { 'X-Usuario-Id': usuario, 'X-Rol': 'cajero' },
  });
  assert.equal(listado.resp.status, 200);
  assert.ok(listado.json.every((v) => v.cajeroId === usuario));
  assert.ok(listado.json.some((v) => v.id === venta.json.id));
});

test('smoke sqlite: persiste y consulta con PERSISTENCIA sqlite', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'gestor-ventas-sqlite-'));
  const dbPath = join(dir, 'test.db');
  const appSqlite = crearApp(
    crearComposicion({ persistencia: 'sqlite', sqlitePath: dbPath }),
  );
  const srv = await new Promise((resolve) => {
    const s = appSqlite.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const login = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'cajero-1', password: 'cajero123' }),
    }).then(async (r) => ({ status: r.status, json: await r.json() }));
    assert.equal(login.status, 200);

    const productos = await fetch(`${base}/productos`, {
      headers: { Authorization: `Bearer ${login.json.token}` },
    }).then(async (r) => ({ status: r.status, json: await r.json() }));
    assert.equal(productos.status, 200);
    assert.ok(productos.json.length >= 1);
  } finally {
    await new Promise((resolve, reject) => srv.close((e) => (e ? reject(e) : resolve())));
    rmSync(dir, { recursive: true, force: true });
  }
});
