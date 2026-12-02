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
import { crearRelojSistema } from './infra/reloj.js';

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
    db,
  };
}

export function crearComposicion(opciones = {}) {
  const cfg = { ...config, ...opciones };
  const esSqlite = cfg.persistencia === 'sqlite';
  const repos = esSqlite ? null : crearReposMemoria();
  let reposPromise = esSqlite ? crearReposSqlite(cfg) : null;

  async function obtenerRepos() {
    if (repos) return repos;
    reposPromise ??= crearReposSqlite(cfg);
    return reposPromise;
  }

  const generadorIds = crearGeneradorIds();
  const reloj = crearRelojSistema();
  const bloqueos = crearBloqueosMemoria();

  // Para modo sqlite, precargamos de forma lazy en la primera operación.
  let depsResueltas = repos
    ? {
        ...repos,
        generadorIds,
        reloj,
        bloqueos,
      }
    : null;

  async function deps() {
    if (depsResueltas) return depsResueltas;
    const r = await obtenerRepos();
    depsResueltas = { ...r, generadorIds, reloj, bloqueos };
    return depsResueltas;
  }

  return {
    abrirCaja: async (datos) => abrirCaja(await deps(), datos),
    registrarVenta: async (datos) => registrarVenta(await deps(), datos),
    anularVenta: async (datos) => anularVenta(await deps(), datos),
    cerrarCaja: async (datos) => cerrarCaja(await deps(), datos),
    obtenerCajaActual: async (datos) => obtenerCajaActual(await deps(), datos),
    obtenerVenta: async (datos) => obtenerVenta(await deps(), datos),
    listarProductos: async () => (await deps()).repositorioProductos.listar(),
    listarVentas: async ({ usuario }) => {
      const d = await deps();
      if (usuario?.rol === 'supervisor') return d.repositorioVentas.listar();
      if (usuario?.rol === 'cajero' && typeof usuario.id === 'string') {
        return d.repositorioVentas.listarPorCajero(usuario.id);
      }
      throw new SinPermiso('No tenés permiso para listar ventas.');
    },
    config: cfg,
    reloj,
  };
}
