import { abrirCaja } from './dominio/casos-uso/abrirCaja.js';
import { anularVenta } from './dominio/casos-uso/anularVenta.js';
import { cerrarCaja } from './dominio/casos-uso/cerrarCaja.js';
import { obtenerCajaActual } from './dominio/casos-uso/obtenerCajaActual.js';
import { obtenerVenta } from './dominio/casos-uso/obtenerVenta.js';
import { registrarVenta } from './dominio/casos-uso/registrarVenta.js';
import { SinPermiso } from './dominio/errores.js';
import { Producto } from './dominio/producto.js';
import { config } from './config/index.js';
import { crearGeneradorIds } from './infra/generadorIds.js';
import { crearAlmacenIdempotenciaMemoria } from './infra/memoria/almacenIdempotenciaMemoria.js';
import { crearBloqueosMemoria } from './infra/memoria/bloqueosMemoria.js';
import { datosSemilla, reglasDescuentoSemilla } from './infra/memoria/datosSemilla.js';
import { crearRepositorioAnulacionesMemoria } from './infra/memoria/repositorioAnulacionesMemoria.js';
import { crearRepositorioDescuentosMemoria } from './infra/memoria/repositorioDescuentosMemoria.js';
import { crearRepositorioCajasMemoria } from './infra/memoria/repositorioCajasMemoria.js';
import { crearRepositorioProductosMemoria } from './infra/memoria/repositorioProductosMemoria.js';
import { crearRepositorioVentasMemoria } from './infra/memoria/repositorioVentasMemoria.js';
import { crearRepositorioTokensRevocadosMemoria } from './infra/memoria/repositorioTokensRevocadosMemoria.js';
import { crearRelojSistema } from './infra/reloj.js';
import { crearNotificadorVentas } from './infra/integraciones/webhookVentas.js';

function crearReposMemoria() {
  return {
    repositorioProductos: crearRepositorioProductosMemoria(
      datosSemilla.map((producto) => new Producto(producto)),
    ),
    repositorioCajas: crearRepositorioCajasMemoria(),
    repositorioVentas: crearRepositorioVentasMemoria(),
    repositorioAnulaciones: crearRepositorioAnulacionesMemoria(),
    almacenIdempotencia: crearAlmacenIdempotenciaMemoria(),
    repositorioDescuentos: crearRepositorioDescuentosMemoria(reglasDescuentoSemilla),
    repositorioTokensRevocados: crearRepositorioTokensRevocadosMemoria(),
  };
}

async function crearReposSqlite(cfg = config) {
  const { crearDbSqlite } = await import('./infra/sqlite/db.js');
  const { crearRepositorioProductosSqlite } = await import('./infra/sqlite/repositorioProductosSqlite.js');
  const { crearRepositorioCajasSqlite } = await import('./infra/sqlite/repositorioCajasSqlite.js');
  const { crearRepositorioVentasSqlite } = await import('./infra/sqlite/repositorioVentasSqlite.js');
  const { crearRepositorioAnulacionesSqlite } = await import('./infra/sqlite/repositorioAnulacionesSqlite.js');
  const { crearAlmacenIdempotenciaSqlite } = await import('./infra/sqlite/almacenIdempotenciaSqlite.js');
  const { crearRepositorioDescuentosSqlite } = await import('./infra/sqlite/repositorioDescuentosSqlite.js');
  const { crearRepositorioTokensRevocadosSqlite } = await import('./infra/sqlite/repositorioTokensRevocadosSqlite.js');

  const db = crearDbSqlite(cfg.sqlitePath);
  const repositorioProductos = crearRepositorioProductosSqlite(db);
  const repositorioDescuentos = crearRepositorioDescuentosSqlite(db);

  // Seed inicial si está vacío.
  if (repositorioProductos.listar().length === 0) {
    for (const p of datosSemilla) {
      await repositorioProductos.guardar(new Producto(p));
    }
  }
  if ((await repositorioDescuentos.listar()).length === 0) {
    for (const r of reglasDescuentoSemilla) {
      await repositorioDescuentos.guardar(r);
    }
  }

  return {
    repositorioProductos,
    repositorioCajas: crearRepositorioCajasSqlite(db),
    repositorioVentas: crearRepositorioVentasSqlite(db),
    repositorioAnulaciones: crearRepositorioAnulacionesSqlite(db),
    almacenIdempotencia: crearAlmacenIdempotenciaSqlite(db),
    repositorioDescuentos,
    repositorioTokensRevocados: crearRepositorioTokensRevocadosSqlite(db),
    db,
  };
}

async function crearReposPostgres(cfg = config) {
  const { crearPoolPostgres } = await import('./infra/postgres/db.js');
  const { crearRepositorioProductosPostgres } = await import('./infra/postgres/repositorioProductosPostgres.js');
  const { crearRepositorioCajasPostgres } = await import('./infra/postgres/repositorioCajasPostgres.js');
  const { crearRepositorioVentasPostgres } = await import('./infra/postgres/repositorioVentasPostgres.js');
  const { crearRepositorioAnulacionesPostgres } = await import('./infra/postgres/repositorioAnulacionesPostgres.js');
  const { crearAlmacenIdempotenciaPostgres } = await import('./infra/postgres/almacenIdempotenciaPostgres.js');
  const { crearRepositorioDescuentosPostgres } = await import('./infra/postgres/repositorioDescuentosPostgres.js');
  const { crearRepositorioTokensRevocadosPostgres } = await import('./infra/postgres/repositorioTokensRevocadosPostgres.js');
  const { crearBloqueosPostgres } = await import('./infra/postgres/bloqueosPostgres.js');

  const pool = await crearPoolPostgres(cfg.databaseUrl);
  const repositorioProductos = crearRepositorioProductosPostgres(pool);
  const repositorioDescuentos = crearRepositorioDescuentosPostgres(pool);

  if ((await repositorioProductos.listar()).length === 0) {
    for (const p of datosSemilla) await repositorioProductos.guardar(new Producto(p));
  }
  if ((await repositorioDescuentos.listar()).length === 0) {
    for (const r of reglasDescuentoSemilla) await repositorioDescuentos.guardar(r);
  }

  return {
    repositorioProductos,
    repositorioCajas: crearRepositorioCajasPostgres(pool),
    repositorioVentas: crearRepositorioVentasPostgres(pool),
    repositorioAnulaciones: crearRepositorioAnulacionesPostgres(pool),
    almacenIdempotencia: crearAlmacenIdempotenciaPostgres(pool),
    repositorioDescuentos,
    repositorioTokensRevocados: crearRepositorioTokensRevocadosPostgres(pool),
    bloqueos: crearBloqueosPostgres(pool),
    pool,
  };
}

export function crearComposicion(opciones = {}) {
  const cfg = { ...config, ...opciones };
  const modo = cfg.persistencia;
  const repos = modo === 'memoria' ? crearReposMemoria() : null;
  let reposPromise = modo === 'sqlite' ? crearReposSqlite(cfg) : modo === 'postgres' ? crearReposPostgres(cfg) : null;

  async function obtenerRepos() {
    if (repos) return repos;
    reposPromise ??= modo === 'postgres' ? crearReposPostgres(cfg) : crearReposSqlite(cfg);
    return reposPromise;
  }

  const generadorIds = crearGeneradorIds();
  const reloj = crearRelojSistema();
  const bloqueosMemoria = crearBloqueosMemoria();

  let depsResueltas = repos
    ? { ...repos, generadorIds, reloj, bloqueos: bloqueosMemoria }
    : null;

  async function deps() {
    if (depsResueltas) return depsResueltas;
    const r = await obtenerRepos();
    depsResueltas = { ...r, generadorIds, reloj, bloqueos: r.bloqueos ?? bloqueosMemoria };
    return depsResueltas;
  }

  const notificador = crearNotificadorVentas({ config: cfg });
  return {
    abrirCaja: async (datos) => abrirCaja(await deps(), datos),
    registrarVenta: async (datos) => {
      const r = await registrarVenta(await deps(), datos);
      if (!r.replay) void notificador.ventaCreada(r.venta);
      return r;
    },
    anularVenta: async (datos) => {
      const d = await deps();
      const r = await anularVenta(d, datos);
      if (!r.replay) {
        const venta = await d.repositorioVentas.obtenerPorId(datos.ventaId);
        void notificador.ventaAnulada(venta, r.anulacion);
      }
      return r;
    },
    cerrarCaja: async (datos) => cerrarCaja(await deps(), datos),
    obtenerCajaActual: async (datos) => obtenerCajaActual(await deps(), datos),
    obtenerVenta: async (datos) => obtenerVenta(await deps(), datos),
    listarProductos: async ({ limit = 50, offset = 0 } = {}) => {
      const productos = await (await deps()).repositorioProductos.listar();
      const inicio = Math.max(0, Number(offset) || 0);
      const fin = inicio + Math.max(1, Math.min(200, Number(limit) || 50));
      return productos.slice(inicio, fin);
    },
    obtenerProductoPorId: async (id) => (await deps()).repositorioProductos.obtenerPorId(id),
    guardarProducto: async (producto) => (await deps()).repositorioProductos.guardar(producto),
    listarVentas: async ({ usuario, limit = 50, offset = 0 }) => {
      const d = await deps();
      let ventas;
      if (usuario?.rol === 'supervisor') ventas = await d.repositorioVentas.listar();
      else if (usuario?.rol === 'cajero' && typeof usuario.id === 'string') {
        ventas = await d.repositorioVentas.listarPorCajero(usuario.id);
      } else {
        throw new SinPermiso('No tenés permiso para listar ventas.');
      }
      const inicio = Math.max(0, Number(offset) || 0);
      const fin = inicio + Math.max(1, Math.min(200, Number(limit) || 50));
      return ventas.slice(inicio, fin);
    },
    estaRevocadoToken: async (jti) => (await deps()).repositorioTokensRevocados.estaRevocado(jti),
    revocarToken: async (jti, exp) => (await deps()).repositorioTokensRevocados.revocar(jti, exp),
    config: cfg,
    reloj,
  };
}
