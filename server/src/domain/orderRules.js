import { ValidationError } from './errors.js';

export const ALLOWED_ORDER_STATUSES = Object.freeze([
  'pendiente',
  'confirmado',
  'entregado',
  'cancelado'
]);

export const ALLOWED_ORDER_TYPES = Object.freeze(['delivery', 'pickup']);

export const normalizeAdminRole = (role, fallback = 'staff') => {
  const clean = String(role || '').toLowerCase().trim();
  if (clean === 'owner' || clean === 'staff') return clean;
  return fallback;
};

export const sanitizeInputText = (text = '', maxLength = 200) => {
  return String(text ?? '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
};

/**
 * Regla de negocio oficial de Antana (QC-03):
 * Primeras 2 unidades de una salsa gratuita (price === 0) son gratis;
 * a partir de la 3ra unidad se cobran $1.000 COP por cada par adicional.
 */
export const calculateExtrasTotal = (extras = []) => {
  if (!Array.isArray(extras)) return 0;
  return extras.reduce((acc, extra) => {
    const qty = Number(extra?.quantity ?? 1);
    const unitPrice = Number(extra?.price ?? 0);
    if (!Number.isFinite(qty) || qty <= 0) return acc;
    if (unitPrice === 0) {
      if (qty <= 2) return acc;
      return acc + Math.ceil((qty - 2) / 2) * 1000;
    }
    return acc + unitPrice * qty;
  }, 0);
};

export const validateOrderPayload = (orderData) => {
  if (!orderData || typeof orderData !== 'object') {
    throw new ValidationError('El cuerpo del pedido es obligatorio.');
  }

  const customerName = sanitizeInputText(orderData.customer_name, 80);
  if (customerName.length < 2) {
    throw new ValidationError('El nombre del cliente debe tener al menos 2 caracteres.');
  }

  const customerPhone = String(orderData.customer_phone || '').replace(/\D/g, '');
  if (!/^[0-9]{10}$/.test(customerPhone)) {
    throw new ValidationError('El celular colombiano debe tener exactamente 10 dígitos numéricos.');
  }

  const orderType = orderData.order_type || 'delivery';
  if (!ALLOWED_ORDER_TYPES.includes(orderType)) {
    throw new ValidationError('Tipo de pedido inválido (solo delivery o pickup).');
  }

  const total = Number(orderData.total);
  if (!Number.isFinite(total) || total <= 0 || total > 2000000) {
    throw new ValidationError('El total del pedido está fuera del rango permitido.');
  }

  return {
    ...orderData,
    customer_name: customerName,
    customer_phone: customerPhone,
    neighborhood: sanitizeInputText(orderData.neighborhood || '', 100),
    address: sanitizeInputText(orderData.address || '', 200),
    order_type: orderType,
    status: 'pendiente',
    delivery_fee: Number(orderData.delivery_fee ?? 0),
    total
  };
};

export const validateOrderStatus = (status) => {
  const clean = String(status || '').toLowerCase().trim();
  if (!ALLOWED_ORDER_STATUSES.includes(clean)) {
    throw new ValidationError(`Estado de pedido inválido: ${status}`);
  }
  return clean;
};
