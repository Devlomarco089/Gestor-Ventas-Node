import json
import urllib.error
import urllib.request
from django.conf import settings


class NodeClientError(Exception):
    pass


def _request(method, path, payload=None):
    base = settings.NODE_BASE_URL
    if not base:
        raise NodeClientError('NODE_BASE_URL no configurado')
    url = f'{base}{path}'
    data = None
    headers = {'Content-Type': 'application/json'}
    if settings.NODE_SERVICE_TOKEN:
        headers['Authorization'] = f'Bearer {settings.NODE_SERVICE_TOKEN}'
    if payload is not None:
        data = json.dumps(payload).encode('utf-8')
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            body = resp.read().decode('utf-8')
            return resp.status, json.loads(body) if body else None
    except urllib.error.HTTPError as e:
        body = e.read().decode('utf-8')
        try:
            parsed = json.loads(body) if body else None
        except Exception:
            parsed = body
        raise NodeClientError(f'Node {e.code}: {parsed}')


def actualizar_stock_producto(id_externo, stock):
    # Usa el endpoint PATCH /productos/:id del Node (rol supervisor/service token)
    return _request('PATCH', f'/productos/{id_externo}', {'stock': stock})


def obtener_producto(id_externo):
    # Node no tiene GET /productos/:id, pero tiene GET /productos; para simpleza, se puede omitir.
    status, data = _request('GET', '/productos')
    for p in data or []:
        if p.get('id') == id_externo:
            return p
    return None
