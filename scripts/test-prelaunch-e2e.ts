import 'dotenv/config';
import { spawn, ChildProcess } from 'child_process';

const TEST_PORT = Number(process.env.TEST_E2E_PORT || 3099);
const EXTERNAL_BASE_URL = process.env.BASE_URL?.trim();
const BASE_URL = EXTERNAL_BASE_URL || `http://127.0.0.1:${TEST_PORT}`;

interface TestResult {
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function record(name: string, passed: boolean, details: string) {
  results.push({ name, passed, details });
  const icon = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${icon} [${name}] ${details}`);
}

async function api(
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: any;
    rawBody?: Uint8Array;
    contentType?: string;
  } = {}
) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.contentType) {
    headers['Content-Type'] = options.contentType;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.rawBody
      ? (options.rawBody as any)
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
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
    console.log(`🚀 Booting isolated test server on ${BASE_URL}...`);
    child = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['tsx', 'server.ts'], {
      env: {
        ...process.env,
        PORT: String(TEST_PORT),
        NODE_ENV: 'development',
      },
      stdio: 'pipe',
      shell: process.platform === 'win32',
    });
  }

  try {
    await waitForServerReady();

    const suffix = Date.now();
    const adminUser = process.env.ADMIN_USERNAME || 'kasma-admin';
    const adminPass = process.env.ADMIN_PASSWORD || 'kasma_admin123';

    // 1. Health & Security Headers + Unauthenticated Endpoint Guards
    const health = await api('/api/health');
    record(
      '1. Health & Security Headers',
      health.status === 200 &&
        health.data?.status === 'ok' &&
        health.headers.get('x-content-type-options') === 'nosniff' &&
        Boolean(health.headers.get('content-security-policy')),
      `status=${health.status}, db=${health.data?.database}, media=${health.data?.mediaStorageProvider}`
    );

    const unauthOrders = await api('/api/orders');
    const unauthLogs = await api('/api/api-logs');
    const unauthProdCreate = await api('/api/products', { method: 'POST', body: {} });
    record(
      '2. Unauthenticated Access Guards',
      unauthOrders.status === 401 && unauthLogs.status === 401 && unauthProdCreate.status === 401,
      `/api/orders=${unauthOrders.status}, /api/api-logs=${unauthLogs.status}, POST /api/products=${unauthProdCreate.status}`
    );

    // 3. Customer Signup, Validation & Login
    const badCust = await api('/api/auth/register', {
      method: 'POST',
      body: { phone: '0942006699', password: '123' },
    });
    const custEmail = `e2e.cust.${suffix}@kasma.test`;
    const custPhone = `+251942${String(suffix).slice(-6)}`;
    const custPass = 'CustPass!2026';

    const custReg = await api('/api/auth/register', {
      method: 'POST',
      body: { name: 'E2E Shopper', email: custEmail, phone: custPhone, password: custPass },
    });
    const custLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { identifier: custEmail, password: custPass },
    });
    const custToken = custLogin.data?.token || custReg.data?.token || '';
    const custMe = await api('/api/auth/me', { token: custToken });
    record(
      '3. Customer Signup, Validation & Login',
      badCust.status === 400 &&
        (custReg.status === 201 || custReg.status === 200) &&
        custLogin.status === 200 &&
        Boolean(custToken) &&
        custMe.status === 200,
      `bad400=${badCust.status}, reg=${custReg.status}, login=${custLogin.status}, me=${custMe.status}`
    );

    // 4. Admin Login
    const badAdmin = await api('/api/auth/admin-login', {
      method: 'POST',
      body: { username: adminUser, password: 'wrong-password' },
    });
    const adminLogin = await api('/api/auth/admin-login', {
      method: 'POST',
      body: { username: adminUser, password: adminPass },
    });
    const adminToken = adminLogin.data?.token || '';
    record(
      '4. Admin Login',
      badAdmin.status === 401 && adminLogin.status === 200 && Boolean(adminToken),
      `wrongPass=${badAdmin.status}, login=${adminLogin.status}`
    );

    // 5. Merchant Signup & Login
    const merchEmail = `e2e.merch.${suffix}@kasma.test`;
    const merchStore = `E2E Tech Store ${suffix}`;
    const merchPass = 'MerchPass!2026';
    const merchReg = await api('/api/auth/merchant-register', {
      method: 'POST',
      body: {
        storeName: merchStore,
        ownerName: 'E2E Merchant Owner',
        email: merchEmail,
        phone: `+251911${String(suffix).slice(-6)}`,
        password: merchPass,
      },
    });
    const merchLogin = await api('/api/auth/merchant-login', {
      method: 'POST',
      body: { identifier: merchEmail, password: merchPass },
    });
    const merchToken = merchLogin.data?.token || merchReg.data?.token || '';
    const merchantId = merchLogin.data?.merchant?.id || merchReg.data?.merchant?.id || '';
    record(
      '5. Merchant Signup & Login',
      (merchReg.status === 201 || merchReg.status === 200) &&
        merchLogin.status === 200 &&
        Boolean(merchToken) &&
        Boolean(merchantId),
      `reg=${merchReg.status}, login=${merchLogin.status}, merchantId=${merchantId}`
    );

    // 6. Product Media Upload (Auth Guard + Valid Upload)
    // Minimal valid 1x1 PNG bytes
    const png1x1 = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
      0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
      0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49,
      0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ]);
    const unauthUpload = await api('/api/media/upload?folder=products&filename=test.png', {
      method: 'POST',
      rawBody: png1x1,
      contentType: 'image/png',
    });
    const merchUpload = await api('/api/media/upload?folder=products&filename=test.png', {
      method: 'POST',
      token: merchToken,
      rawBody: png1x1,
      contentType: 'image/png',
    });
    const uploadedImageUrl = merchUpload.data?.url || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e';
    record(
      '6. Product Media Upload',
      unauthUpload.status === 401 && merchUpload.status === 201 && Boolean(merchUpload.data?.url),
      `unauth=${unauthUpload.status}, merchUpload=${merchUpload.status}, provider=${merchUpload.data?.provider}`
    );

    // 7. Merchant Profile & KYC + Admin KYC Approval
    const badProfile = await api(`/api/merchants/${merchantId}/profile`, {
      method: 'PUT',
      token: merchToken,
      body: {},
    });
    const updateProfile = await api(`/api/merchants/${merchantId}/profile`, {
      method: 'PUT',
      token: merchToken,
      body: { city: 'Addis Ababa', subCity: 'Bole', address: 'Edna Mall 3rd Floor' },
    });
    const submitKyc = await api(`/api/merchants/${merchantId}/kyc`, {
      method: 'PUT',
      token: merchToken,
      body: { docUrl: uploadedImageUrl },
    });
    const approveKyc = await api(`/api/merchants/${merchantId}/kyc/approve`, {
      method: 'PUT',
      token: adminToken,
      body: { actor: 'E2E Compliance Officer' },
    });
    record(
      '7. Merchant Profile & KYC + Admin Approval',
      badProfile.status === 400 &&
        updateProfile.status === 200 &&
        submitKyc.status === 200 &&
        approveKyc.status === 200,
      `badProfile=${badProfile.status}, profile=${updateProfile.status}, kycSubmit=${submitKyc.status}, kycApprove=${approveKyc.status}`
    );

    // 8. Product CRUD (Create + Validation + Admin Approve + Stock Update)
    const prodId = `e2e-prod-${suffix}`;
    const prodSku = `E2E-SKU-${suffix}`;
    const badProd = await api('/api/products', {
      method: 'POST',
      token: merchToken,
      body: { id: prodId, nameEn: 'Missing Price', category: 'accessories', price: -5, variants: [] },
    });
    const createProd = await api('/api/products', {
      method: 'POST',
      token: merchToken,
      body: {
        id: prodId,
        nameEn: `E2E Studio Headphones ${suffix}`,
        nameAm: 'ኢ2ኢ የጆሮ ማዳመጫ',
        descriptionEn: 'Pre-launch E2E verification test product.',
        descriptionAm: 'የቅድመ-ምረቃ ሙከራ ምርት።',
        price: 4500,
        category: 'headphones',
        brand: 'KasmaTest',
        image: uploadedImageUrl,
        merchantId,
        merchantName: merchStore,
        lowStockThreshold: 2,
        status: 'PENDING_APPROVAL',
        variants: [{ sku: prodSku, name: 'Matte Black', onHand: 5, price: 4500 }],
      },
    });
    const approveProd = await api(`/api/products/${prodId}/approve`, {
      method: 'PUT',
      token: adminToken,
    });
    const adjustStock = await api(`/api/products/${prodId}/stock`, {
      method: 'PUT',
      token: merchToken,
      body: { sku: prodSku, change: 2, reason: 'E2E restock test' },
    });
    record(
      '8. Product CRUD & Admin Approval',
      badProd.status === 400 &&
        createProd.status === 201 &&
        approveProd.status === 200 &&
        adjustStock.status === 200,
      `bad400=${badProd.status}, create=${createProd.status}, approve=${approveProd.status}, stock=${adjustStock.status}`
    );

    // 9. Flash Deals & Discount Validation + Admin Approval
    const badDeal = await api(`/api/merchants/${merchantId}/flash-deals`, {
      method: 'POST',
      token: merchToken,
      body: { productId: prodId, discountPct: 120, dealStock: 3 },
    });
    const createDeal = await api(`/api/merchants/${merchantId}/flash-deals`, {
      method: 'POST',
      token: merchToken,
      body: {
        productId: prodId,
        discountPct: 20,
        dealStock: 4,
        durationHours: 24,
        bannerTag: 'E2E -20%',
        campaignTitle: 'E2E Flash Test',
      },
    });
    const dealId = createDeal.data?.flashDeal?.id || '';
    const approveDeal = await api(`/api/flash-deals/${dealId}/approve`, {
      method: 'PUT',
      token: adminToken,
    });
    const listDeals = await api('/api/flash-deals');
    record(
      '9. Flash Deals & Discounts + Admin Approval',
      badDeal.status === 400 &&
        createDeal.status === 201 &&
        approveDeal.status === 200 &&
        listDeals.status === 200,
      `bad400=${badDeal.status}, create=${createDeal.status}, approve=${approveDeal.status}, dealId=${dealId}`
    );

    // 10. Orders, Validation, Atomic Stock Check (409 Oversell), Tracking & Admin Logs Redaction
    const badOrder = await api('/api/orders', {
      method: 'POST',
      body: { id: `bad-${suffix}`, customerName: 'X', items: [] },
    });
    const oversellOrder = await api('/api/orders', {
      method: 'POST',
      body: {
        id: `ORD-OVERSELL-${suffix}`,
        customerName: 'E2E Oversell Tester',
        customerPhone: custPhone,
        shippingAddress: 'Bole, Addis Ababa',
        paymentMethod: 'COD',
        total: 450000,
        items: [
          {
            product: { id: prodId, nameEn: `E2E Studio Headphones ${suffix}`, merchantId, merchantName: merchStore },
            sku: prodSku,
            variantName: 'Matte Black',
            quantity: 99,
            price: 4500,
          },
        ],
      },
    });
    const validOrderId = `ORD-E2E-${suffix}`;
    const validOrder = await api('/api/orders', {
      method: 'POST',
      body: {
        id: validOrderId,
        customerName: 'E2E Shopper',
        customerPhone: custPhone,
        shippingAddress: 'Bole, Addis Ababa',
        paymentMethod: 'COD',
        total: 9000,
        status: 'PROCESSING',
        items: [
          {
            product: { id: prodId, nameEn: `E2E Studio Headphones ${suffix}`, merchantId, merchantName: merchStore },
            sku: prodSku,
            variantName: 'Matte Black',
            quantity: 2,
            price: 4500,
          },
        ],
      },
    });
    const trackOrder = await api(`/api/orders/track?orderId=${encodeURIComponent(validOrderId)}`);
    const updateOrderStatus = await api(`/api/orders/${validOrderId}/status`, {
      method: 'PUT',
      token: merchToken,
      body: { status: 'SHIPPED', actor: 'E2E Merchant' },
    });
    const adminApiLogs = await api('/api/api-logs', { token: adminToken });
    const logsText = JSON.stringify(adminApiLogs.data || []);
    const noPlaintextPasswordLeaked = !logsText.includes(custPass) && !logsText.includes(adminPass);

    record(
      '10. Orders, Atomic Stock (409), Tracking & Log Redaction',
      badOrder.status === 400 &&
        oversellOrder.status === 409 &&
        validOrder.status === 201 &&
        trackOrder.status === 200 &&
        updateOrderStatus.status === 200 &&
        adminApiLogs.status === 200 &&
        noPlaintextPasswordLeaked,
      `bad400=${badOrder.status}, oversell409=${oversellOrder.status}, order=${validOrder.status}, track=${trackOrder.status}, ship=${updateOrderStatus.status}, redacted=${noPlaintextPasswordLeaked}`
    );

    // Cleanup test product & flash deal
    if (dealId) {
      await api(`/api/merchants/${merchantId}/flash-deals/${dealId}/cancel`, {
        method: 'PUT',
        token: merchToken,
      });
    }
    await api(`/api/products/${prodId}`, { method: 'DELETE', token: merchToken });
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
  console.log(`E2E Pre-Launch Summary: ${results.length - failed.length}/${results.length} passed, ${failed.length} failed`);
  console.log('=========================================================================');

  process.exit(failed.length > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('❌ E2E Suite Fatal Error:', err);
  process.exit(1);
});
