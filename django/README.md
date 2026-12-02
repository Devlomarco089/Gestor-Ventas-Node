# Backoffice Inventario + Reportes (Django REST)

Proyecto Django REST Framework que complementa el backend Node `Gestor-Ventas-Node`. Se encarga de catálogo maestro, proveedores/compras, recepción de mercadería, reportes y recepción de eventos de ventas desde Node.

## Requisitos

- Python 3.12+ (probado con 3.14)
- venv + pip

## Setup

```bash
cd django
python3 -m venv .venv
source .venv/bin/activate
pip install django djangorestframework
cp .env.example .env  # opcional
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```

API base: `http://127.0.0.1:8000/api/`

## Autenticación

Obtener token DRF:

```bash
curl -s -X POST http://127.0.0.1:8000/api/auth/token/ \
  -d "username=admin&password=TU_PASSWORD"
```

Usar en requests:

```bash
TOKEN="<token>"
curl -s http://127.0.0.1:8000/api/productos/ -H "Authorization: Token $TOKEN"
```

## Endpoints principales

### Inventario
- `GET/POST /api/categorias/`
- `GET/POST /api/proveedores/`
- `GET/POST /api/productos/` (filtros: `activo`, `categoria`, `id_externo`, `q`, `stock_bajo=true`)
- `GET/POST /api/ordenes-compra/`
- `POST /api/ordenes-compra/{id}/recepcion/` — recibe mercadería, actualiza stock, crea movimientos y opcionalmente sincroniza stock al Node.
- `GET /api/movimientos-stock/`

### Integraciones
- `POST /api/integraciones/webhook/ventas/` — recibe eventos desde Node. Requiere header `X-Webhook-Secret`.
- `GET /api/integraciones/eventos-ventas/` — lista eventos recibidos.

### Reportes
- `GET /api/reportes/ventas-diarias/?desde=YYYY-MM-DD&hasta=YYYY-MM-DD`
- `GET /api/reportes/anulaciones/`
- `GET /api/reportes/stock-bajo/`

## Ejemplos rápidos

### Crear producto

```bash
curl -s -X POST http://127.0.0.1:8000/api/productos/ \
  -H "Authorization: Token $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id_externo":"prod-1","nombre":"Laptop","precio_centavos":850000,"costo_centavos":700000,"stock":10,"stock_minimo":2,"activo":true}'
```

### Crear orden de compra y recibirla

```bash
# Proveedor
curl -s -X POST http://127.0.0.1:8000/api/proveedores/ \
  -H "Authorization: Token $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Proveedor SA","cuit":"20-12345678-9"}'

# Orden (usar IDs reales)
curl -s -X POST http://127.0.0.1:8000/api/ordenes-compra/ \
  -H "Authorization: Token $TOKEN" -H "Content-Type: application/json" \
  -d '{"proveedor":1,"observaciones":"Reposición","lineas":[{"producto":1,"cantidad":5,"costo_unitario_centavos":700000}]}'

# Recepción (sincroniza a Node si NODE_BASE_URL/NODE_SERVICE_TOKEN están configurados)
curl -s -X POST http://127.0.0.1:8000/api/ordenes-compra/1/recepcion/ \
  -H "Authorization: Token $TOKEN" -H "Content-Type: application/json" \
  -d '{"notas":"Llegó completo","sync_node":true}'
```

### Webhook desde Node (evento de venta)

```bash
curl -s -X POST http://127.0.0.1:8000/api/integraciones/webhook/ventas/ \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Secret: cambiar-webhook-secret" \
  -d '{
    "event_id":"evt-001",
    "tipo":"venta.creada",
    "venta_id":"v-123",
    "payload":{"totalCentavos":198000,"descuentoCentavos":0,"items":[{"productoId":"prod-5","cantidad":1}]}
  }'
```

El evento es idempotente por `event_id`. Si es `venta.creada`, descuenta stock local; si es `venta.anulada`, lo repone.

## Integración con el Node

Variables en `.env`:

- `NODE_BASE_URL`: URL del backend Node, ej. `http://localhost:3000`
- `NODE_SERVICE_TOKEN`: Bearer token de un usuario supervisor en Node (para `PATCH /productos/:id`)
- `NODE_WEBHOOK_SECRET`: secret compartido para validar webhooks entrantes

### Flujo recomendado

1. Django administra catálogo/proveedores/compras.
2. Al recibir mercadería, Django actualiza su stock y sincroniza al Node con `PATCH /productos/:id`.
3. Node, al registrar/anular venta, envía webhook a Django `/api/integraciones/webhook/ventas/`.
4. Django guarda el evento y alimenta reportes/stock espejo.

## Estructura

```text
django/
  config/           # settings/urls Django
  inventario/       # catálogo, proveedores, compras, stock
  integraciones/    # webhook Node, cliente Node, eventos
  reportes/         # reportes de ventas/anulaciones/stock bajo
  manage.py
```
