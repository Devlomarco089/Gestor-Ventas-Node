# API del Gestor de Ventas

Todas las respuestas son JSON. El puerto sale de la variable `PORT` del archivo `.env`.

## Autenticación

### Recomendada (Bearer)

1. Hacer login en `POST /auth/login`.
2. Enviar `Authorization: Bearer <token>` en las rutas protegidas.

El token es firmado con HMAC (`AUTH_SECRET`) y tiene expiración configurable (`AUTH_TOKEN_TTL_SECONDS`).

### Legacy (temporal)

Si `AUTH_LEGACY_HEADERS=true`, también se aceptan:

| Encabezado | Valor |
|---|---|
| `X-Usuario-Id` | id del usuario (texto no vacío) |
| `X-Rol` | `cajero` o `supervisor` |

Si falta autenticación, la respuesta es `401 NoAutenticado`.

## Correlación y observabilidad

- El servidor acepta `X-Correlation-Id` opcional; si no viene, genera uno.
- Siempre responde con `X-Correlation-Id`.
- Los errores incluyen `idCorrelacion` en el cuerpo.
- Se registra un log JSON por request con método, ruta, estado y duración.

## Idempotencia

Las operaciones que crean algo (`POST /ventas` y `POST /ventas/:id/anulacion`) piden `Idempotency-Key`. Si llega una clave ya usada:

- Con el mismo cuerpo: misma respuesta y `Idempotent-Replayed: true`.
- Con otro cuerpo: `422 IdempotenciaConflicto`.

## Errores

Formato:

```json
{
  "error": {
    "codigo": "VentaYaAnulada",
    "mensaje": "La venta ya fue anulada.",
    "idCorrelacion": "..."
  }
}
```

| Estado | Códigos | Cuándo |
|---|---|---|
| 400 | `SolicitudInvalida`, `DatosInvalidos`, `ImporteInvalido` | Cuerpo/parámetros inválidos. |
| 401 | `NoAutenticado` | Falta o es inválido el token/credencial. |
| 403 | `SinPermiso` | El rol no puede hacer la operación. |
| 404 | `VentaNoEncontrada`, `RutaNoEncontrada`, `CajaNoAbierta`* | Recurso/ruta inexistente. |
| 409 | `CajaNoAbierta`, `CajaYaAbierta`, `StockInsuficiente`, `VentaYaAnulada` | Conflicto de estado. |
| 422 | `PagosNoCuadran`, `ProductoNoEncontrado`, `IdempotenciaConflicto` | Datos válidos pero no procesables. |
| 500 | `ErrorInterno` | Error no esperado. |

\* `GET /cajas/actual` devuelve 404 `CajaNoAbierta` cuando no hay caja abierta.

## Salud

### `GET /health`
Sin autenticación. Responde `200` con `{"status":"ok"}`.

## Auth

### `POST /auth/login`

Cuerpo:

```json
{ "id": "cajero-1", "password": "cajero123" }
```

Respuesta `200`:

```json
{
  "token": "...",
  "tipo": "Bearer",
  "expiraEnSegundos": 28800,
  "usuario": { "id": "cajero-1", "rol": "cajero" }
}
```

Credenciales inválidas: `401 NoAutenticado`.

### `GET /auth/me`
Requiere autenticación. Devuelve `{ usuario, auth }`.

### `POST /auth/logout`
Requiere autenticación Bearer. Revoca el token actual (jti). Responde `204`.

## Productos

### `GET /productos`
Roles: `cajero`, `supervisor`. Lista productos disponibles. Soporta `?limit=&offset=`.

### `POST /productos`
Rol: `supervisor`. Crea un producto.

```json
{ "id": "prod-99", "nombre": "Nuevo", "precioCentavos": 1000, "stock": 10 }
```

### `PATCH /productos/:id`
Rol: `supervisor`. Actualiza campos parciales (`nombre`, `precioCentavos`, `stock`).

## Cajas

### `POST /cajas/abrir`
Rol: `cajero`. Cuerpo: `{ "montoInicialCentavos": 50000 }`. Responde `201`.

### `GET /cajas/actual`
Rol: `cajero`. Devuelve la caja abierta o `404 CajaNoAbierta`.

### `POST /cajas/cerrar`
Rol: `cajero`. Cuerpo: `{ "montoContadoCentavos": 50000 }`. Responde `200` con arqueo.

## Ventas

### `POST /ventas`
Rol: `cajero`. Requiere `Idempotency-Key`.

Cuerpo:

```json
{
  "items": [{ "productoId": "prod-5", "cantidad": 1 }],
  "pagos": [{ "medio": "efectivo", "montoCentavos": 198000 }]
}
```

- `medio`: `efectivo`, `tarjeta`, `transferencia`.
- Los pagos deben coincidir con el total ya descontado.

Responde `201` con la venta. Repetición idempotente: mismo body + misma clave => `201` con `Idempotent-Replayed: true`.

### `GET /ventas`
- `cajero`: lista sus propias ventas.
- `supervisor`: lista todas las ventas.
- Soporta `?limit=&offset=` (default 50, máx 200).

### `GET /ventas/:id`
Rol: `cajero`. Solo puede ver ventas propias; si no, `404 VentaNoEncontrada`.

### `POST /ventas/:id/anulacion`
Rol: `supervisor`. Requiere `Idempotency-Key`.

Cuerpo:

```json
{ "motivo": "Error de carga" }
```

Efectos: restituye stock, registra movimiento de anulación por cada pago en la caja de la venta y guarda la anulación. La venta original no se modifica.

Responde `201` con la anulación. Errores relevantes: `403 SinPermiso`, `404 VentaNoEncontrada`, `409 VentaYaAnulada`, `409 CajaNoAbierta`, `400 SolicitudInvalida`.

## Persistencia

Configurar `PERSISTENCIA=memoria|sqlite|postgres`. Para postgres usar `DATABASE_URL` y tener instalado `pg`.
