import { randomUUID } from 'node:crypto';

export function crearNotificadorVentas({ config, logger = console }) {
  async function enviar(tipo, venta, extra = {}) {
    const url = config.djangoWebhookUrl;
    if (!url) return;

    const payload = {
      event_id: randomUUID(),
      tipo,
      venta_id: venta?.id ?? extra.ventaId ?? '',
      payload: {
        ventaId: venta?.id,
        cajaId: venta?.cajaId,
        cajeroId: venta?.cajeroId,
        totalCentavos: venta?.totalCentavos,
        descuentoCentavos: venta?.descuentoCentavos,
        items: venta?.items ?? [],
        pagos: venta?.pagos ?? [],
        fecha: venta?.fecha,
        ...extra,
      },
    };

    try {
      await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(config.djangoWebhookSecret ? { 'X-Webhook-Secret': config.djangoWebhookSecret } : {}),
        },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      logger.error?.('[webhookVentas] error enviando evento', { tipo, error: String(error) });
    }
  }

  return {
    ventaCreada: (venta) => enviar('venta.creada', venta),
    ventaAnulada: (venta, anulacion) => enviar('venta.anulada', venta, { anulacionId: anulacion?.id, motivo: anulacion?.motivo }),
  };
}
