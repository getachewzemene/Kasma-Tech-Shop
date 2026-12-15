import 'dotenv/config';
import { spawn, ChildProcess } from 'child_process';

const TEST_PORT = Number(process.env.TEST_SECURITY_PORT || 3101);
const EXTERNAL_BASE_URL = process.env.BASE_URL?.trim();
const BASE_URL = EXTERNAL_BASE_URL || `http://127.0.0.1:${TEST_PORT}`;

interface TestResult {
  category: string;
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function record(category: string, name: string, passed: boolean, details: string) {
  results.push({ category, name, passed, details });
  console.log(`${passed ? '✅ PASS' : '❌ FAIL'} [${category}] ${name} -> ${details}`);
}

async function api(
  path: string,
  options: { method?: string; token?: string; body?: any; rawJsonString?: string; headers?: Record<string, string> } = {}
) {
  const headers: Record<string, string> = { ...(options.headers || {}) };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined || options.rawJsonString !== undefined) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.rawJsonString ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
  });

  let data: any = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, headers: res.headers, data };
}

async function waitForServerReady(timeoutMs = 25_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server did not become ready at ${BASE_URL} within ${timeoutMs}ms`);
}

async function run() {
  let child: ChildProcess | null = null;

  if (!EXTERNAL_BASE_URL) {
    console.log(`🚀 Booting isolated security/BVA test server on ${BASE_URL}...`);
    child = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['tsx', 'server.ts'], {
      env: { ...process.env, PORT: String(TEST_PORT), NODE_ENV: 'development' },
      stdio: 'pipe',
      shell: process.platform === 'win32',
    });
  }

  try {
    await waitForServerReady();
    const suffix = Date.now();

    // Authenticate admin & merchant once for BVA/race tests
    const adminLogin = await api('/api/auth/admin-login', {
      method: 'POST',
      body: {
        username: process.env.ADMIN_USERNAME || 'kasma-admin',
        password: process.env.ADMIN_PASSWORD || 'kasma_admin123',
      },
    });
    const adminToken = adminLogin.data?.token || '';

    const merchReg = await api('/api/auth/merchant-register', {
      method: 'POST',
      body: {
        storeName: `SecTest Store ${suffix}`,
        ownerName: 'Sec Tester',
        email: `sec.merch.${suffix}@kasma.test`,
        phone: `+251942${String(suffix).slice(-6)}`,
        password: 'MerchSec!2026',
      },
    });
    const merchToken = merchReg.data?.token || '';
    const merchantId = merchReg.data?.merchant?.id || '';

    // =========================================================================
    // 1. BLACK-BOX SMOKE TESTS
    // =========================================================================
    const stateGuest = await api('/api/state');
    const guestHasProducts = Array.isArray(stateGuest.data?.products);
    const guestOrdersEmpty = Array.isArray(stateGuest.data?.orders) && stateGuest.data.orders.length === 0;
    const guestLogsEmpty =
      Array.isArray(stateGuest.data?.auditLogs) &&
      stateGuest.data.auditLogs.length === 0 &&
      Array.isArray(stateGuest.data?.apiLogs) &&
      stateGuest.data.apiLogs.length === 0;
    const guestMerchantsSanitized =
      Array.isArray(stateGuest.data?.merchants) &&
      stateGuest.data.merchants.every((m: any) => !('bankAccounts' in m) && !('password' in m));

    record(
      'Black-Box Smoke',
      'Public /api/state PII & Log Isolation',
      stateGuest.status === 200 && guestHasProducts && guestOrdersEmpty && guestLogsEmpty && guestMerchantsSanitized,
      `status=${stateGuest.status}, products=${stateGuest.data?.products?.length}, orders=${stateGuest.data?.orders?.length}, sanitizedMerchants=${guestMerchantsSanitized}`
    );

    const warranty404 = await api('/api/warranties/verify?serial=NONEXISTENT-SN-99999');
    record(
      'Black-Box Smoke',
      'Unknown Warranty Lookup Returns Clean 404',
      warranty404.status === 404,
      `status=${warranty404.status}`
    );

    // =========================================================================
    // 2. BOUNDARY VALUE ANALYSIS (BVA)
    // =========================================================================
    const baseOrder = {
      id: `ORD-BVA-${suffix}`,
      customerName: 'BVA Tester',
      customerPhone: '0942006699',
      shippingAddress: 'Bole, Addis Ababa',
      paymentMethod: 'COD',
      total: 1000,
      items: [{ product: { id: 'p1', nameEn: 'Test' }, sku: 'SKU-1', quantity: 1, price: 1000 }],
    };

    const qtyZero = await api('/api/orders', {
      method: 'POST',
      body: { ...baseOrder, items: [{ ...baseOrder.items[0], quantity: 0 }] },
    });
    const qtyFloat = await api('/api/orders', {
      method: 'POST',
      body: { ...baseOrder, items: [{ ...baseOrder.items[0], quantity: 1.5 }] },
    });
    const qtyMaxPlusOne = await api('/api/orders', {
      method: 'POST',
      body: { ...baseOrder, items: [{ ...baseOrder.items[0], quantity: 501 }] },
    });
    record(
      'BVA',
      'Order Quantity Boundaries (0, 1.5, 501)',
      qtyZero.status === 400 && qtyFloat.status === 400 && qtyMaxPlusOne.status === 400,
      `qty0=${qtyZero.status}, qty1.5=${qtyFloat.status}, qty501=${qtyMaxPlusOne.status}`
    );

    const prodPriceZero = await api('/api/products', {
      method: 'POST',
      token: merchToken,
      body: { id: `bva-p-${suffix}`, nameEn: 'BVA Prod', category: 'accessories', price: 0, variants: [{ sku: 'S1', onHand: 1 }] },
    });
    const prodStockNeg = await api('/api/products', {
      method: 'POST',
      token: merchToken,
      body: { id: `bva-p-${suffix}`, nameEn: 'BVA Prod', category: 'accessories', price: 100, variants: [{ sku: 'S1', onHand: -1 }] },
    });
    const prodName201 = await api('/api/products', {
      method: 'POST',
      token: merchToken,
      body: { id: `bva-p-${suffix}`, nameEn: 'A'.repeat(201), category: 'accessories', price: 100, variants: [{ sku: 'S1', onHand: 1 }] },
    });
    record(
      'BVA',
      'Product Price, Stock & Name Length (0, -1, 201 chars)',
      prodPriceZero.status === 400 && prodStockNeg.status === 400 && prodName201.status === 400,
      `price0=${prodPriceZero.status}, stock-1=${prodStockNeg.status}, name201=${prodName201.status}`
    );

    const deal0 = await api(`/api/merchants/${merchantId}/flash-deals`, {
      method: 'POST',
      token: merchToken,
      body: { productId: 'p1', discountPct: 0, dealStock: 1 },
    });
    const deal96 = await api(`/api/merchants/${merchantId}/flash-deals`, {
      method: 'POST',
      token: merchToken,
      body: { productId: 'p1', discountPct: 96, dealStock: 1 },
    });
    const rev0 = await api('/api/products/p1/reviews', {
      method: 'POST',
      body: { rating: 0, reviewerName: 'BVA', comment: 'Testing lower bound' },
    });
    const rev6 = await api('/api/products/p1/reviews', {
      method: 'POST',
      body: { rating: 6, reviewerName: 'BVA', comment: 'Testing upper bound' },
    });
    const pass5 = await api('/api/auth/register', {
      method: 'POST',
      body: { phone: '0942006699', password: '12345' },
    });
    const pass129 = await api('/api/auth/register', {
      method: 'POST',
      body: { phone: '0942006699', password: 'P'.repeat(129) },
    });
    record(
      'BVA',
      'Discount (0/96), Rating (0/6) & Password (5/129 chars)',
      deal0.status === 400 &&
        deal96.status === 400 &&
        rev0.status === 400 &&
        rev6.status === 400 &&
        pass5.status === 400 &&
        pass129.status === 400,
      `deal=${deal0.status}/${deal96.status}, rev=${rev0.status}/${rev6.status}, pass=${pass5.status}/${pass129.status}`
    );

    // =========================================================================
    // 3. SQL INJECTION, NULL-BYTE & PAYLOAD SIZE TESTS
    // =========================================================================
    const sqliLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: "' OR '1'='1' --", password: "' OR '1'='1" },
    });
    const sqliTrack = await api(`/api/orders/track?orderId=${encodeURIComponent("' OR 1=1; DROP TABLE orders; --")}`);
    const sqliWarranty = await api(`/api/warranties/verify?serial=${encodeURIComponent("' UNION SELECT * FROM users --")}`);
    record(
      'SQLi & Injection',
      'SQLi Payloads Rejected Safely (No 200/500)',
      sqliLogin.status === 401 && sqliTrack.status === 404 && sqliWarranty.status === 404,
      `login=${sqliLogin.status}, track=${sqliTrack.status}, warranty=${sqliWarranty.status}`
    );

    const nullByteReview = await api('/api/products/p1/reviews', {
      method: 'POST',
      body: {
        rating: 5,
        reviewerName: 'Clean\u0000Name',
        comment: 'Great\u0000product!',
      },
    });
    record(
      'SQLi & Injection',
      'Null-Byte (\x00) Sanitization Prevents 500 Crash',
      nullByteReview.status === 201 || nullByteReview.status === 200 || nullByteReview.status === 404,
      `status=${nullByteReview.status}`
    );

    const oversizedPayload = JSON.stringify({
      ...baseOrder,
      shippingAddress: 'X'.repeat(1_200_000),
    });
    const bigReq = await api('/api/orders', { method: 'POST', rawJsonString: oversizedPayload });
    record(
      'Payload Limit',
      'Oversized >1MB JSON Body Rejected (413)',
      bigReq.status === 413,
      `status=${bigReq.status}`
    );

    // =========================================================================
    // 4. CONCURRENT RACE-CONDITION CHECKOUT TEST (ATOMIC STOCK)
    // =========================================================================
    const raceProdId = `race-prod-${suffix}`;
    const raceSku = `RACE-SKU-${suffix}`;
    await api('/api/products', {
      method: 'POST',
      token: merchToken,
      body: {
        id: raceProdId,
        nameEn: 'Race Test Watch',
        nameAm: 'ሰዓት',
        descriptionEn: 'Concurrency test item',
        descriptionAm: 'ሙከራ',
        price: 5000,
        category: 'smartwatches',
        brand: 'KasmaTest',
        image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30',
        merchantId,
        merchantName: `SecTest Store ${suffix}`,
        lowStockThreshold: 1,
        status: 'APPROVED',
        variants: [{ sku: raceSku, name: 'Black', onHand: 1, price: 5000 }],
      },
    });
    await api(`/api/products/${raceProdId}/approve`, { method: 'PUT', token: adminToken });

    const [r1, r2] = await Promise.all([
      api('/api/orders', {
        method: 'POST',
        body: {
          id: `ORD-RACE-A-${suffix}`,
          customerName: 'Buyer A',
          customerPhone: '0942006699',
          shippingAddress: 'Bole',
          paymentMethod: 'COD',
          total: 5000,
          items: [{ product: { id: raceProdId, nameEn: 'Race Test Watch', merchantId }, sku: raceSku, quantity: 1, price: 5000 }],
        },
      }),
      api('/api/orders', {
        method: 'POST',
        body: {
          id: `ORD-RACE-B-${suffix}`,
          customerName: 'Buyer B',
          customerPhone: '0942006699',
          shippingAddress: 'Bole',
          paymentMethod: 'COD',
          total: 5000,
          items: [{ product: { id: raceProdId, nameEn: 'Race Test Watch', merchantId }, sku: raceSku, quantity: 1, price: 5000 }],
        },
      }),
    ]);
    const raceStatuses = [r1.status, r2.status].sort();
    record(
      'Concurrency',
      'Simultaneous Orders on Last 1 Unit (No Oversell)',
      raceStatuses[0] === 201 && raceStatuses[1] === 409,
      `statuses=[${raceStatuses.join(', ')}]`
    );
    await api(`/api/products/${raceProdId}`, { method: 'DELETE', token: merchToken });

    // =========================================================================
    // 5. DDOS & RATE-LIMIT FLOOD TESTS
    // =========================================================================
    const hasRateHeaders =
      Boolean(stateGuest.headers.get('x-ratelimit-limit')) &&
      Boolean(stateGuest.headers.get('x-ratelimit-remaining'));

    // OTP rate limiter max=5 per 10m per IP+phone
    const otpPhone = `+251942${String(suffix).slice(-6)}`;
    let otp429Seen = false;
    let otpRetryAfter = '';
    for (let i = 0; i < 6; i++) {
      const res = await api('/api/sms/send-otp', { method: 'POST', body: { phone: otpPhone } });
      if (res.status === 429) {
        otp429Seen = true;
        otpRetryAfter = res.headers.get('retry-after') || '';
        break;
      }
    }

    // Auth rate limiter max=25 per 15m per IP (we already sent ~3 auth calls above, send up to 26 more)
    let auth429Seen = false;
    for (let i = 0; i < 26; i++) {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'flood@test.et', password: 'wrong' },
      });
      if (res.status === 429) {
        auth429Seen = true;
        break;
      }
    }

    record(
      'DDoS / Rate Limit',
      'Rate Headers + OTP Flood (429) + Auth Brute-Force Flood (429)',
      hasRateHeaders && otp429Seen && auth429Seen,
      `headers=${hasRateHeaders}, otp429=${otp429Seen} (Retry-After=${otpRetryAfter}s), auth429=${auth429Seen}`
    );
  } finally {
    if (child && child.pid) {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        child.kill('SIGTERM');
      }
    }
  }

  const failed = results.filter((r) => !r.passed);
  console.log('\n=========================================================================');
  console.log(`Security & BVA Suite: ${results.length - failed.length}/${results.length} passed, ${failed.length} failed`);
  console.log('=========================================================================');
  process.exit(failed.length > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('❌ Security/BVA Suite Fatal Error:', err);
  process.exit(1);
});
