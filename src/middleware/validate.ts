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

function stripControlChars(value: unknown): unknown {
  if (typeof value === 'string') {
    // Strip null bytes (which cause PostgreSQL UTF8 errors) and non-printable ASCII control chars, keeping \t, \n, \r & UTF-8
    return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  }
  if (Array.isArray(value)) {
    return value.map(stripControlChars);
  }
  if (value && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      cleaned[k] = stripControlChars(v);
    }
    return cleaned;
  }
  return value;
}

/**
 * Global /api sanitizer: strips null bytes and unsafe control characters from req.body and req.query.
 */
export function sanitizeApiInputs(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = stripControlChars(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    for (const [k, v] of Object.entries(req.query)) {
      (req.query as Record<string, unknown>)[k] = stripControlChars(v);
    }
  }
  next();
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

export function validateAuthRegisterPayload(req: Request, res: Response, next: NextFunction) {
  const body = req.body;
  const errors: string[] = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    badRequest(res, ['Request body must be a JSON object.']);
    return;
  }
  if (!body.phone && !body.email) errors.push('Valid phone number or email is required.');
  if (body.email !== undefined && body.email !== null && (typeof body.email !== 'string' || body.email.length > 160)) {
    errors.push('Email must be a string up to 160 characters.');
  }
  if (body.phone !== undefined && body.phone !== null && (typeof body.phone !== 'string' || body.phone.length > 30)) {
    errors.push('Phone must be a string up to 30 characters.');
  }
  if (body.name !== undefined && body.name !== null && (typeof body.name !== 'string' || body.name.length > 120)) {
    errors.push('Name must be a string up to 120 characters.');
  }
  if (typeof body.password !== 'string' || body.password.length < 6 || body.password.length > 128) {
    errors.push('Password must be between 6 and 128 characters.');
  }
  if (errors.length > 0) {
    badRequest(res, errors);
    return;
  }
  next();
}

export function validateReviewPayload(req: Request, res: Response, next: NextFunction) {
  const body = req.body;
  const errors: string[] = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    badRequest(res, ['Request body must be a JSON object.']);
    return;
  }
  const numericRating = Number(body.rating);
  if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
    errors.push('Rating must be a number between 1 and 5.');
  }
  if (!isNonEmptyString(body.reviewerName, 100)) {
    errors.push('reviewerName is required (max 100 chars).');
  }
  if (!isNonEmptyString(body.comment, 1500)) {
    errors.push('comment is required (max 1500 chars).');
  }
  if (body.reviewerPhone !== undefined && body.reviewerPhone !== null && (typeof body.reviewerPhone !== 'string' || body.reviewerPhone.length > 30)) {
    errors.push('reviewerPhone must be up to 30 chars.');
  }
  if (errors.length > 0) {
    badRequest(res, errors);
    return;
  }
  next();
}

export function validateFlashDealPayload(req: Request, res: Response, next: NextFunction) {
  const body = req.body;
  const errors: string[] = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    badRequest(res, ['Request body must be a JSON object.']);
    return;
  }
  if (!isNonEmptyString(body.productId, 80)) errors.push('productId is required.');
  const discountPct = Number(body.discountPct);
  if (!Number.isFinite(discountPct) || discountPct < 1 || discountPct > 95) {
    errors.push('discountPct must be between 1 and 95.');
  }
  const dealStock = Number(body.dealStock);
  if (!Number.isInteger(dealStock) || dealStock < 1 || dealStock > 100_000) {
    errors.push('dealStock must be a positive integer.');
  }
  if (body.bannerTag !== undefined && body.bannerTag !== null && (typeof body.bannerTag !== 'string' || body.bannerTag.length > 60)) {
    errors.push('bannerTag must be up to 60 chars.');
  }
  if (body.campaignTitle !== undefined && body.campaignTitle !== null && (typeof body.campaignTitle !== 'string' || body.campaignTitle.length > 120)) {
    errors.push('campaignTitle must be up to 120 chars.');
  }
  if (errors.length > 0) {
    badRequest(res, errors);
    return;
  }
  next();
}

export function validateWarrantyClaimPayload(req: Request, res: Response, next: NextFunction) {
  const body = req.body;
  const errors: string[] = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    badRequest(res, ['Request body must be a JSON object.']);
    return;
  }
  if (!isNonEmptyString(body.customerName, 120)) errors.push('customerName is required (max 120 chars).');
  if (!isNonEmptyString(body.customerPhone, 30)) errors.push('customerPhone is required (max 30 chars).');
  if (!isNonEmptyString(body.issueType, 80)) errors.push('issueType is required.');
  if (!isNonEmptyString(body.description, 2000)) errors.push('description is required (max 2000 chars).');
  if (body.serialNumber !== undefined && body.serialNumber !== null && (typeof body.serialNumber !== 'string' || body.serialNumber.length > 100)) {
    errors.push('serialNumber must be up to 100 chars.');
  }
  if (errors.length > 0) {
    badRequest(res, errors);
    return;
  }
  next();
}
