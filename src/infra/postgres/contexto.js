import { AsyncLocalStorage } from 'node:async_hooks';

const storage = new AsyncLocalStorage();

export function ejecutarConCliente(client, fn) {
  return storage.run(client, fn);
}

export function obtenerClienteActual() {
  return storage.getStore() ?? null;
}
