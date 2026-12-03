import { Request, Response, NextFunction } from 'express';

const isNonEmptyString = (val: unknown, maxLen = 300): val is string =>
  typeof val === 'string' && val.trim().length > 0 && val.trim().length <= maxLen;

const isFiniteNumber = (val: unknown): val is number =>
  typeof val === 'number' && Number.isFinite(val);

function badRequest(res: Response, details: string[]) {
  res.status(400).json({
    error: details[0] || 'Invalid request payload.',
    details,
  });
}

export function validateOrderPayload(req: Request, res: Response, next: NextFunction) {
  const body = req.body;
  const errors: string[] = [];

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    badRequest(res, ['Request body must be a JSON object.']);
    return;
  }

  if (!isNonEmptyString(body.id, 80)) errors.push('Order id is required.');
  if (!isNonEmptyString(body.customerName, 120)) errors.push('Valid customerName is required.');
  if (!isNonEmptyString(body.customerPhone, 30)) errors.push('Valid customerPhone is required.');
  if (!isNonEmptyString(body.shippingAddress, 300)) errors.push('Valid shippingAddress is required.');
  if (!isNonEmptyString(body.paymentMethod, 40)) errors.push('Valid paymentMethod is required.');
  if (!isFiniteNumber(body.total) || body.total < 0) errors.push('Order total must be a non-negative number.');

  if (!Array.isArray(body.items) || body.items.length === 0) {
    errors.push('Order items must be a non-empty array.');
  } else {
    body.items.forEach((item: any, idx: number) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Item[${idx}] must be an object.`);
        return;
      }
      if (!item.product || typeof item.product !== 'object' || !isNonEmptyString(item.product.id, 80)) {
        errors.push(`Item[${idx}].product.id is required.`);
      }
      if (!isNonEmptyString(item.sku, 80)) {
        errors.push(`Item[${idx}].sku is required.`);
      }
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 500) {
        errors.push(`Item[${idx}].quantity must be an integer between 1 and 500.`);
      }
      if (!isFiniteNumber(item.price) || item.price < 0) {
        errors.push(`Item[${idx}].price must be a non-negative number.`);
      }
    });
  }

  if (errors.length > 0) {
    badRequest(res, errors);
    return;
  }
  next();
}

export function validateProductPayload(req: Request, res: Response, next: NextFunction) {
  const body = req.body;
  const errors: string[] = [];

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    badRequest(res, ['Request body must be a JSON object.']);
    return;
  }

  if (!isNonEmptyString(body.id, 80)) errors.push('Product id is required.');
  if (!isNonEmptyString(body.nameEn, 200)) errors.push('Product nameEn is required (max 200 chars).');
  if (!isNonEmptyString(body.category, 80)) errors.push('Product category is required.');
  if (!isFiniteNumber(body.price) || body.price <= 0) errors.push('Product price must be greater than 0.');

  if (!Array.isArray(body.variants) || body.variants.length === 0) {
    errors.push('Product variants must be a non-empty array.');
  } else {
    body.variants.forEach((v: any, idx: number) => {
      if (!v || typeof v !== 'object') {
        errors.push(`Variant[${idx}] must be an object.`);
        return;
      }
      if (!isNonEmptyString(v.sku, 80)) {
        errors.push(`Variant[${idx}].sku is required.`);
      }
      if (!Number.isInteger(v.onHand) || v.onHand < 0 || v.onHand > 1_000_000) {
        errors.push(`Variant[${idx}].onHand must be a non-negative integer.`);
      }
    });
  }

  if (errors.length > 0) {
    badRequest(res, errors);
    return;
  }
  next();
}

const ALLOWED_MERCHANT_PROFILE_STRINGS = [
  'storeName',
  'ownerName',
  'phone',
  'email',
  'city',
  'subCity',
  'address',
  'pickupAddress',
  'description',
  'logo',
  'telegramUsername',
  'operatingHours',
] as const;

export function validateMerchantProfilePayload(req: Request, res: Response, next: NextFunction) {
  const body = req.body;
  const errors: string[] = [];

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    badRequest(res, ['Profile update payload must be a JSON object.']);
    return;
  }

  const keys = Object.keys(body);
  if (keys.length === 0) {
    badRequest(res, ['At least one profile field is required.']);
    return;
  }

  for (const field of ALLOWED_MERCHANT_PROFILE_STRINGS) {
    if (field in body && body[field] !== undefined && body[field] !== null) {
      if (typeof body[field] !== 'string' || body[field].length > 500) {
        errors.push(`Field "${field}" must be a string (max 500 chars).`);
      }
    }
  }

  if ('lat' in body && body.lat !== undefined && body.lat !== null && !isFiniteNumber(body.lat)) {
    errors.push('Field "lat" must be a finite number.');
  }
  if ('lng' in body && body.lng !== undefined && body.lng !== null && !isFiniteNumber(body.lng)) {
    errors.push('Field "lng" must be a finite number.');
  }

  if (errors.length > 0) {
    badRequest(res, errors);
    return;
  }
  next();
}
