# Backoffice Inventario + Reportes (Django REST)

Proyecto Django REST Framework que complementa el backend Node `Gestor-Ventas-Node`. Administra catálogo maestro, proveedores/compras, recepción de mercadería, movimientos de stock, reportes y eventos de ventas recibidos desde Node.

También está documentado de forma general en el [README raíz](../README.md).

## Requisitos

- Python 3.12+ (probado con 3.14)
- venv + pip

## Setup

```bash
cd django
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```

Si la venv ya existe:

```bash
cd django
source .venv/bin/activate
python manage.py runserver 8000
```

API base: `http://127.0.0.1:8000/api/`

Admin: `http://127.0.0.1:8000/admin/`

## Autenticación

Obtener token DRF:

```bash
curl -s -X POST http://127.0.0.1:8000/api/auth/token/ \
  -d "username=admin&password=TU_PASSWORD"
```

Usar el token:

```bash
DJANGO_TOKEN="<token>"
curl -s http://127.0.0.1:8000/api/productos/ \
  -H "Authorization: Token $DJANGO_TOKEN"
```

El webhook de Node **no usa** token DRF: usa el header `X-Webhook-Secret`.

## Endpoints existentes

### Auth y admin

| Método | Endpoint | Descripción |
|---|---|---|
| `POST` | `/api/auth/token/` | Devuelve token DRF para `username` + `password`. |
| `GET` | `/admin/` | Admin de Django. |

### Inventario

| Método | Endpoint | Descripción |
|---|---|---|
| `GET`, `POST` | `/api/categorias/` | Listar/crear categorías. |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/categorias/{id}/` | Detalle/actualizar/borrar categoría. |
| `GET`, `POST` | `/api/proveedores/` | Listar/crear proveedores. |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/proveedores/{id}/` | Detalle/actualizar/borrar proveedor. |
| `GET`, `POST` | `/api/productos/` | Listar/crear productos. |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/productos/{id}/` | Detalle/actualizar/borrar producto. |
| `GET`, `POST` | `/api/ordenes-compra/` | Listar/crear órdenes de compra con `lineas`. |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/api/ordenes-compra/{id}/` | Detalle/actualizar/borrar orden. |
| `POST` | `/api/ordenes-compra/{id}/recepcion/` | Recibir mercadería, sumar stock, crear movimientos y sincronizar Node. |
| `GET` | `/api/movimientos-stock/` | Listar movimientos de stock. |
| `GET` | `/api/movimientos-stock/{id}/` | Detalle de movimiento. |

Filtros de `GET /api/productos/`:

- `activo=true|false`
- `categoria=<id>`
- `id_externo=<id>`
- `q=<texto>` (busca por nombre)
- `stock_bajo=true` (stock <= stock_minimo)

### Integraciones

| Método | Endpoint | Descripción |
|---|---|---|
| `POST` | `/api/integraciones/webhook/ventas/` | Recibe eventos desde Node. Header `X-Webhook-Secret`. Idempotente por `event_id`. |
| `GET` | `/api/integraciones/eventos-ventas/` | Lista eventos recibidos. |
| `GET` | `/api/integraciones/eventos-ventas/{id}/` | Detalle de evento. |

Tipos de evento soportados:

- `venta.creada`: descuenta stock local.
- `venta.anulada`: repone stock local.

### Reportes

| Método | Endpoint | Descripción |
|---|---|---|
| `GET` | `/api/reportes/ventas-diarias/?desde=YYYY-MM-DD&hasta=YYYY-MM-DD` | Ventas por día desde eventos de Node. |
| `GET` | `/api/reportes/anulaciones/` | Anulaciones recibidas desde Node. |
| `GET` | `/api/reportes/stock-bajo/` | Productos con stock <= stock mínimo. |

## Ejemplos rápidos

### Crear producto

```bash
curl -s -X POST http://127.0.0.1:8000/api/productos/ \
  -H "Authorization: Token $DJANGO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id_externo":"prod-1","nombre":"Laptop","precio_centavos":850000,"costo_centavos":700000,"stock":10,"stock_minimo":2,"activo":true}'
```

### Crear orden de compra y recibirla

```bash
# Proveedor
curl -s -X POST http://127.0.0.1:8000/api/proveedores/ \
  -H "Authorization: Token $DJANGO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"nombre":"Proveedor SA","cuit":"20-12345678-9"}'

# Orden (usar IDs reales)
curl -s -X POST http://127.0.0.1:8000/api/ordenes-compra/ \
  -H "Authorization: Token $DJANGO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"proveedor":1,"observaciones":"Reposición","lineas":[{"producto":1,"cantidad":5,"costo_unitario_centavos":700000}]}'

# Recepción (sincroniza a Node si NODE_BASE_URL/NODE_SERVICE_TOKEN están configurados)
curl -s -X POST http://127.0.0.1:8000/api/ordenes-compra/1/recepcion/ \
  -H "Authorization: Token $DJANGO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"notas":"Llegó completo","sync_node":true}'
```

### Webhook desde Node

```bash
curl -s -X POST http://127.0.0.1:8000/api/integraciones/webhook/ventas/ \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Secret: cambiar-webhook-secret" \
  -d '{
    "event_id":"evt-001",
    "tipo":"venta.creada",
    "venta_id":"v-123",
    "payload":{
      "totalCentavos":198000,
      "descuentoCentavos":0,
      "items":[{"productoId":"prod-5","cantidad":1}]
    }
  }'
```

## Integración con el Node

Variables en `django/.env`:

- `NODE_BASE_URL`: URL del backend Node, ej. `http://localhost:3000`.
- `NODE_SERVICE_TOKEN`: Bearer token de un supervisor en Node, usado para `PATCH /productos/:id`.
- `NODE_WEBHOOK_SECRET`: secret compartido para validar webhooks entrantes.

Variables en el `.env` del Node:

- `DJANGO_WEBHOOK_URL`: URL del webhook Django, ej. `http://127.0.0.1:8000/api/integraciones/webhook/ventas/`.
- `DJANGO_WEBHOOK_SECRET`: debe coincidir con `NODE_WEBHOOK_SECRET`.

Flujo recomendado:

1. Django administra catálogo, proveedores y compras.
2. Al recibir mercadería, Django actualiza su stock y sincroniza al Node con `PATCH /productos/:id`.
3. Node registra/anula ventas y envía eventos a Django.
4. Django guarda los eventos y alimenta reportes/stock espejo.

## Verificación

```bash
python manage.py check
python manage.py test
```

## Estructura

```text
django/
  config/           # settings/urls Django
  inventario/       # catálogo, proveedores, compras, stock
  integraciones/    # webhook Node, cliente Node, eventos
  reportes/         # reportes de ventas/anulaciones/stock bajo
  manage.py
```
