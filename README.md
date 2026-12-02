# Gestor de Ventas - Backend

Trabajo práctico universitario. Backend con Node.js 22, Express 5 y arquitectura hexagonal.

## Cómo arrancar

```bash
cp .env.example .env
npm install
npm run dev
```

## Tests

```bash
npm test
```

Corre tests de dominio, concurrencia e integración (incluye smoke de SQLite).

## Qué hace

- Registra ventas con descuentos por reglas, control de stock y pagos.
- Controla la caja de cada cajero (apertura, cierre y arqueo).
- Permite que un supervisor anule una venta con motivo; la venta original no se modifica: se restituye stock y se revierte el impacto en caja.
- Soporta idempotencia en operaciones críticas (`POST /ventas`, `POST /ventas/:id/anulacion`).
- Expone autenticación por token Bearer (HMAC) y compatibilidad temporal con headers legacy.

## Roles

| Acción | cajero | supervisor |
|---|---|---|
| Login | Sí | Sí |
| Abrir, consultar y cerrar su caja | Sí | No |
| Registrar una venta | Sí | No |
| Consultar/listar ventas propias | Sí | No (lista todas) |
| Listar productos | Sí | Sí |
| Anular una venta | No (403) | Sí |

## Autenticación

- **Recomendada**: `POST /auth/login` con `{ "id", "password" }` devuelve token Bearer.
- **Legacy (temporal)**: headers `X-Usuario-Id` y `X-Rol`, habilitados por `AUTH_LEGACY_HEADERS=true`.
- Usuarios demo por defecto: `cajero-1/cajero123`, `sup-1/supervisor123` (configurables con `AUTH_USERS`).

## Persistencia

- `PERSISTENCIA=memoria` (default): repositorios en memoria.
- `PERSISTENCIA=sqlite`: persistencia real con `node:sqlite` en `SQLITE_PATH`.
- Los bloqueos de concurrencia siguen siendo en proceso; para multi-proceso/DB productiva se debe migrar a transacciones y locks de DB (`SELECT ... FOR UPDATE`).

## Variables de entorno

Ver `.env.example`. Principales:

- `PORT`
- `AUTH_SECRET`, `AUTH_TOKEN_TTL_SECONDS`, `AUTH_LEGACY_HEADERS`, `AUTH_USERS`
- `PERSISTENCIA`, `SQLITE_PATH`

## Documentación

- [API](docs/api.md): endpoints, autenticación, errores y ejemplos.
- [Modelo de dominio](docs/modelo.md): entidades, invariantes y estados.
- [ADR 0001](docs/adr/0001-descuentos-y-bloqueos.md): descuentos y carrera por la última unidad.
- [ADR 0002](docs/adr/0002-anulacion-registro-aparte.md): anulación con registro aparte.
- [Demo de anulación](docs/demo-anulacion.http): requests de ejemplo.
