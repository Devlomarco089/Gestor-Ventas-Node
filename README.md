# Gestor de Ventas + Backoffice Django

Proyecto con dos servicios que trabajan juntos:

- **Node / Express** (`src/`): operación de caja, ventas, anulación, productos e idempotencia.
- **Django REST** (`django/`): backoffice de inventario, compras, movimientos de stock, reportes y webhook de eventos de ventas.

Node corre en `http://127.0.0.1:3000` y Django en `http://127.0.0.1:8000` con la configuración por defecto.

## Requisitos

- Node.js 22+
- npm
- Python 3.12+ (probado con 3.14)
- pip / venv
- Opcional: Docker (para PostgreSQL del servicio Node)

## Iniciar todo

### Terminal 1: backend Node

```bash
cd /home/marco/Proyecto-Prog-4
cp .env.example .env
npm install
```

Configurar en `.env` la integración con Django si querés recibir/eventos:

```env
DJANGO_WEBHOOK_URL=http://127.0.0.1:8000/api/integraciones/webhook/ventas/
DJANGO_WEBHOOK_SECRET=cambiar-webhook-secret
```

Iniciar:

```bash
npm run dev
```

Verificación rápida:

```bash
curl http://127.0.0.1:3000/health
```

Usuarios demo del Node:

| id | password | rol |
|---|---|---|
| `cajero-1` | `cajero123` | cajero |
| `sup-1` | `supervisor123` | supervisor |

### Terminal 2: backoffice Django

```bash
cd /home/marco/Proyecto-Prog-4/django
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```

Si la venv ya existe, alcanza con:

```bash
cd /home/marco/Proyecto-Prog-4/django
source .venv/bin/activate
python manage.py runserver 8000
```

Configurar en `django/.env` la conexión hacia Node:

```env
NODE_BASE_URL=http://127.0.0.1:3000
NODE_SERVICE_TOKEN=<token Bearer de supervisor del Node>
NODE_WEBHOOK_SECRET=cambiar-webhook-secret
```

Para obtener `NODE_SERVICE_TOKEN`, pedir un token de supervisor al Node:

```bash
curl -s -X POST http://127.0.0.1:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"id":"sup-1","password":"supervisor123"}'
```

Copiar el campo `token` de la respuesta a `NODE_SERVICE_TOKEN`.

El servidor Django queda en:

- API: `http://127.0.0.1:8000/api/`
- Admin: `http://127.0.0.1:8000/admin/`

### Verificación rápida de integración

Obtener token Django:

```bash
curl -s -X POST http://127.0.0.1:8000/api/auth/token/ \
  -d "username=admin&password=TU_PASSWORD"
```

Listar productos desde Django:

```bash
DJANGO_TOKEN="<token>"
curl -s http://127.0.0.1:8000/api/productos/ \
  -H "Authorization: Token $DJANGO_TOKEN"
```

Cuando se recibe mercadería en Django con `sync_node=true`, Django actualiza su stock y llama a `PATCH /productos/:id` del Node. Cuando se registra/anula una venta en Node con `DJANGO_WEBHOOK_URL` configurado, Node envía el evento a Django.

## Endpoints existentes

### Node — base `http://127.0.0.1:3000`

Autenticación: `Authorization: Bearer <TOKEN>` en todas salvo `/health` y `/auth/login`. También existe auth legacy con `X-Usuario-Id` y `X-Rol` si `AUTH_LEGACY_HEADERS=true`.

| Método | Endpoint | Rol / requisitos | Descripción |
|---|---|---|---|
| `GET` | `/health` | Público | Health check. |
| `POST` | `/auth/login` | Público | Login con `{ id, password }`; devuelve token Bearer. |
| `GET` | `/auth/me` | Bearer/legacy | Devuelve usuario autenticado. |
| `POST` | `/auth/logout` | Bearer/legacy | Revoca el token Bearer actual. |
| `GET` | `/productos` | cajero/supervisor | Lista productos. Query: `limit`, `offset`. |
| `POST` | `/productos` | supervisor | Crea producto en Node. |
| `PATCH` | `/productos/:id` | supervisor | Actualiza producto/stock en Node. |
| `POST` | `/cajas/abrir` | cajero | Abre caja. |
| `GET` | `/cajas/actual` | cajero | Devuelve caja abierta. |
| `POST` | `/cajas/cerrar` | cajero | Cierra caja y calcula arqueo. |
| `POST` | `/ventas` | cajero + `Idempotency-Key` | Registra venta. |
| `GET` | `/ventas` | cajero/supervisor | Lista ventas. Query: `limit`, `offset`. Cajero ve propias; supervisor ve todas. |
| `GET` | `/ventas/:id` | cajero | Obtiene una venta propia. |
| `POST` | `/ventas/:id/anulacion` | supervisor + `Idempotency-Key` | Anula venta, restituye stock y revierte pagos en caja. |

### Django — base `http://127.0.0.1:8000`

Autenticación: `Authorization: Token <DJANGO_TOKEN>` salvo `/api/auth/token/` y el webhook. El webhook usa header `X-Webhook-Secret`.

| Método | Endpoint | Descripción |
|---|---|---|
| `POST` | `/api/auth/token/` | Login DRF: `username` + `password`, devuelve token. |
| `GET`, `POST` | `/api/categorias/` | Listar/crear categorías. |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/categorias/{id}/` | Detalle de categoría. |
| `GET`, `POST` | `/api/proveedores/` | Listar/crear proveedores. |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/proveedores/{id}/` | Detalle de proveedor. |
| `GET`, `POST` | `/api/productos/` | Listar/crear productos. Filtros: `activo`, `categoria`, `id_externo`, `q`, `stock_bajo=true`. |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/productos/{id}/` | Detalle de producto. |
| `GET`, `POST` | `/api/ordenes-compra/` | Listar/crear órdenes de compra con `lineas`. |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/ordenes-compra/{id}/` | Detalle de orden de compra. |
| `POST` | `/api/ordenes-compra/{id}/recepcion/` | Recibe mercadería, suma stock, crea movimientos y sincroniza Node si `sync_node=true`. |
| `GET` | `/api/movimientos-stock/` | Listar movimientos de stock. |
| `GET` | `/api/movimientos-stock/{id}/` | Detalle de movimiento. |
| `POST` | `/api/integraciones/webhook/ventas/` | Webhook de Node con `X-Webhook-Secret`; idempotente por `event_id`. |
| `GET` | `/api/integraciones/eventos-ventas/` | Listar eventos recibidos. |
| `GET` | `/api/integraciones/eventos-ventas/{id}/` | Detalle de evento. |
| `GET` | `/api/reportes/ventas-diarias/?desde=&hasta=` | Reporte de ventas por día. |
| `GET` | `/api/reportes/anulaciones/` | Reporte de anulaciones recibidas. |
| `GET` | `/api/reportes/stock-bajo/` | Productos con stock menor o igual al mínimo. |
| `GET` | `/admin/` | Admin de Django. |

## Ejemplo mínimo de uso

### Node: abrir caja y vender

```bash
TOKEN=$(curl -s -X POST http://127.0.0.1:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"id":"cajero-1","password":"cajero123"}' \
  | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).token))")

curl -s -X POST http://127.0.0.1:3000/cajas/abrir \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"montoInicialCentavos":50000}'

curl -s -X POST http://127.0.0.1:3000/ventas \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: venta-001" \
  -d '{
    "items":[{"productoId":"prod-5","cantidad":1}],
    "pagos":[{"medio":"efectivo","montoCentavos":198000}]
  }'
```

### Django: crear producto y recibir mercadería

```bash
DJANGO_TOKEN=$(curl -s -X POST http://127.0.0.1:8000/api/auth/token/ \
  -d "username=admin&password=TU_PASSWORD" \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

curl -s -X POST http://127.0.0.1:8000/api/productos/ \
  -H "Authorization: Token $DJANGO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id_externo":"prod-1","nombre":"Laptop","precio_centavos":850000,"costo_centavos":700000,"stock":10,"stock_minimo":2,"activo":true}'

curl -s -X POST http://127.0.0.1:8000/api/ordenes-compra/ \
  -H "Authorization: Token $DJANGO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"proveedor":1,"observaciones":"Reposición","lineas":[{"producto":1,"cantidad":5,"costo_unitario_centavos":700000}]}'

curl -s -X POST http://127.0.0.1:8000/api/ordenes-compra/1/recepcion/ \
  -H "Authorization: Token $DJANGO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"notas":"Llegó completo","sync_node":true}'
```

## Persistencia del Node

- `PERSISTENCIA=memoria` (default): en memoria.
- `PERSISTENCIA=sqlite`: SQLite real con `node:sqlite` en `SQLITE_PATH`.
- `PERSISTENCIA=postgres`: PostgreSQL vía `DATABASE_URL` (requiere `npm install pg` y una DB disponible).

Con Docker:

```bash
docker compose up -d db
# en .env:
# PERSISTENCIA=postgres
# DATABASE_URL=postgres://gestor:gestor@localhost:5432/gestor_ventas
npm install pg
npm run dev
```

## Tests y lint

Node:

```bash
npm test
npm run lint
```

Django:

```bash
cd django
source .venv/bin/activate
python manage.py check
python manage.py test
```

## Variables de entorno

Node (ver `.env.example`):

- `PORT`
- `AUTH_SECRET`, `AUTH_TOKEN_TTL_SECONDS`, `AUTH_LEGACY_HEADERS`, `AUTH_USERS`
- `PERSISTENCIA`, `SQLITE_PATH`, `DATABASE_URL`
- `LOG_LEVEL`, `LOG_SILENT`
- `DJANGO_WEBHOOK_URL`, `DJANGO_WEBHOOK_SECRET`

Django (ver `django/.env.example`):

- `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`
- `NODE_BASE_URL`, `NODE_SERVICE_TOKEN`, `NODE_WEBHOOK_SECRET`

## Documentación adicional

- [API Node](docs/api.md)
- [README Django](django/README.md)
- [Modelo de dominio](docs/modelo.md)
- [ADR 0001 - Descuentos y bloqueos](docs/adr/0001-descuentos-y-bloqueos.md)
- [ADR 0002 - Anulación con registro aparte](docs/adr/0002-anulacion-registro-aparte.md)
- [Demo de anulación](docs/demo-anulacion.http)
