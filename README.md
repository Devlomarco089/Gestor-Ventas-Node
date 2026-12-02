# Gestor de Ventas - Backend

Trabajo práctico universitario. Backend con Node.js 22, Express 5 y arquitectura hexagonal.

## Requisitos

- Node.js 22+
- npm
- Opcional: Docker (para PostgreSQL)

## Instalación y arranque

```bash
cp .env.example .env
npm install
npm run dev      # desarrollo (watch + .env)
# o
npm start        # producción
```

La API queda en `http://localhost:3000` (o el `PORT` configurado).

## Tests y lint

```bash
npm test
npm run lint
```

## Cómo probar la API

### 1) Levantar el servidor

```bash
cp .env.example .env
npm install
npm run dev
```

### 2) Health check

```bash
curl http://localhost:3000/health
```

### 3) Login (obtener token Bearer)

```bash
curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"id":"cajero-1","password":"cajero123"}'
```

Respuesta incluye `token`. Exportalo para los siguientes comandos:

```bash
TOKEN="<pega-el-token-aqui>"
```

Usuarios demo por defecto:
- Cajero: `cajero-1` / `cajero123`
- Supervisor: `sup-1` / `supervisor123`

### 4) Listar productos

```bash
curl -s http://localhost:3000/productos \
  -H "Authorization: Bearer $TOKEN"
```

### 5) Abrir caja (cajero)

```bash
curl -s -X POST http://localhost:3000/cajas/abrir \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"montoInicialCentavos":50000}'
```

### 6) Registrar venta (idempotente)

```bash
curl -s -X POST http://localhost:3000/ventas \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: venta-001" \
  -d '{
    "items":[{"productoId":"prod-5","cantidad":1}],
    "pagos":[{"medio":"efectivo","montoCentavos":198000}]
  }'
```

Repetir el mismo request con la misma `Idempotency-Key` y mismo body devuelve la misma venta con `Idempotent-Replayed: true`.

### 7) Consultar caja actual / cerrar caja

```bash
curl -s http://localhost:3000/cajas/actual \
  -H "Authorization: Bearer $TOKEN"

curl -s -X POST http://localhost:3000/cajas/cerrar \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"montoContadoCentavos":248000}'
```

### 8) Anular venta (supervisor)

```bash
# Login supervisor
TOKEN_SUP=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"id":"sup-1","password":"supervisor123"}' | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).token))")

# Anular (reemplazar VENTA_ID)
curl -s -X POST http://localhost:3000/ventas/VENTA_ID/anulacion \
  -H "Authorization: Bearer $TOKEN_SUP" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: anul-001" \
  -d '{"motivo":"Error de carga"}'
```

### 9) Endpoints útiles adicionales

```bash
# Perfil del token actual
curl -s http://localhost:3000/auth/me -H "Authorization: Bearer $TOKEN"

# Logout (revoca token Bearer actual)
curl -s -X POST http://localhost:3000/auth/logout -H "Authorization: Bearer $TOKEN"

# Listar ventas (cajero: propias; supervisor: todas)
curl -s "http://localhost:3000/ventas?limit=20&offset=0" -H "Authorization: Bearer $TOKEN"

# Crear producto (supervisor)
curl -s -X POST http://localhost:3000/productos \
  -H "Authorization: Bearer $TOKEN_SUP" \
  -H "Content-Type: application/json" \
  -d '{"id":"prod-99","nombre":"Nuevo","precioCentavos":1000,"stock":10}'

# Actualizar producto (supervisor)
curl -s -X PATCH http://localhost:3000/productos/prod-99 \
  -H "Authorization: Bearer $TOKEN_SUP" \
  -H "Content-Type: application/json" \
  -d '{"stock":25}'
```

### Auth legacy (temporal)

Si `AUTH_LEGACY_HEADERS=true`, también podés usar:

```bash
curl -s http://localhost:3000/productos \
  -H "X-Usuario-Id: cajero-1" \
  -H "X-Rol: cajero"
```

## Persistencia

- `PERSISTENCIA=memoria` (default): en memoria.
- `PERSISTENCIA=sqlite`: SQLite real con `node:sqlite` en `SQLITE_PATH`.
- `PERSISTENCIA=postgres`: PostgreSQL vía `DATABASE_URL` (requiere `npm install pg` y una DB disponible).

### PostgreSQL con Docker

```bash
docker compose up -d db
# en .env
# PERSISTENCIA=postgres
# DATABASE_URL=postgres://gestor:gestor@localhost:5432/gestor_ventas
npm install pg
npm run dev
```

La inicialización SQL está en `docs/sql/init.sql`.

## Variables de entorno

Ver `.env.example`. Principales:

- `PORT`
- `AUTH_SECRET`, `AUTH_TOKEN_TTL_SECONDS`, `AUTH_LEGACY_HEADERS`, `AUTH_USERS`
- `PERSISTENCIA` (`memoria` | `sqlite` | `postgres`)
- `SQLITE_PATH`, `DATABASE_URL`
- `LOG_LEVEL`, `LOG_SILENT`

## Documentación

- [API](docs/api.md)
- [Modelo de dominio](docs/modelo.md)
- [ADR 0001 - Descuentos y bloqueos](docs/adr/0001-descuentos-y-bloqueos.md)
- [ADR 0002 - Anulación con registro aparte](docs/adr/0002-anulacion-registro-aparte.md)
- [Demo de anulación](docs/demo-anulacion.http)
