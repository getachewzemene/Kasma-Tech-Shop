import 'dotenv/config';
import crypto from 'crypto';
import { spawn, ChildProcess } from 'child_process';

const TEST_PORT = Number(process.env.TEST_PERSIST_PORT || 3111);
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

async function waitForHealth(timeoutMs = 30_000): Promise<any> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server did not become healthy at ${BASE_URL} within ${timeoutMs}ms`);
}

function killTree(child: ChildProcess | null): Promise<void> {
  if (!child?.pid) return Promise.resolve();
  return new Promise((resolve) => {
    if (process.platform === 'win32') {
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      killer.on('exit', () => setTimeout(resolve, 600));
    } else {
      child.once('exit', () => setTimeout(resolve, 300));
      child.kill('SIGTERM');
    }
  });
}

async function api(path: string, options: { method?: string; token?: string; body?: any } = {}) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

const EPHEMERAL_JWT = process.env.JWT_SECRET || crypto.randomBytes(24).toString('hex');
const EPHEMERAL_ADMIN_PASS = process.env.ADMIN_PASSWORD || crypto.randomBytes(16).toString('hex');
const EPHEMERAL_MERCH_PASS = `Pst!${crypto.randomBytes(6).toString('hex')}`;

function spawnProdServer(): ChildProcess {
  return spawn('node', ['dist/server.cjs'], {
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(TEST_PORT),
      JWT_SECRET: EPHEMERAL_JWT,
      ADMIN_USERNAME: process.env.ADMIN_USERNAME || 'kasma-admin',
      ADMIN_PASSWORD: EPHEMERAL_ADMIN_PASS,
    },
    stdio: 'pipe',
  });
}

async function run() {
  if (!process.env.DATABASE_URL?.trim()) {
    console.error('❌ DATABASE_URL is required in .env to run the PostgreSQL persistence test.');
    process.exit(1);
  }

  const suffix = Date.now();
  const prodId = `persist-prod-${suffix}`;
  const sku = `PERSIST-SKU-${suffix}`;
  const orderId = `ORD-PERSIST-${suffix}`;
  const adminUser = process.env.ADMIN_USERNAME || 'kasma-admin';
  const adminPass = EPHEMERAL_ADMIN_PASS;

  let server1: ChildProcess | null = null;
  let server2: ChildProcess | null = null;
  let merchToken = '';

  try {
    // 1. Boot Production Instance #1
    console.log(`🚀 [Phase 1] Booting production dist/server.cjs #1 on ${BASE_URL}...`);
    server1 = spawnProdServer();
    const health1 = await waitForHealth();
    if (health1?.database !== 'connected') {
      throw new Error(`Expected database=connected, got ${health1?.database}`);
    }
    console.log(`✅ Instance #1 healthy (db=${health1.database})`);

    // 2. Register Merchant, Create Product, Approve, and Place Order
    const adminLogin = await api('/api/auth/admin-login', {
      method: 'POST',
      body: { username: adminUser, password: adminPass },
    });
    const adminToken = adminLogin.data?.token;

    const merchReg = await api('/api/auth/merchant-register', {
      method: 'POST',
      body: {
        storeName: `Persist Store ${suffix}`,
        ownerName: 'Persist Tester',
        email: `persist.${suffix}@kasma.test`,
        phone: `+251945${String(suffix).slice(-6)}`,
        password: EPHEMERAL_MERCH_PASS,
      },
    });
    merchToken = merchReg.data?.token;
    const merchantId = merchReg.data?.merchant?.id;

    const prodCreate = await api('/api/products', {
      method: 'POST',
      token: merchToken,
      body: {
        id: prodId,
        nameEn: `Persist Test Speaker ${suffix}`,
        nameAm: 'ስፒከር',
        descriptionEn: 'PostgreSQL restart durability test product.',
        descriptionAm: 'የሙከራ ምርት',
        price: 3200,
        category: 'headphones',
        brand: 'KasmaPersist',
        image: 'https://images.unsplash.com/photo-1545454675-3531b543be5d',
        merchantId,
        merchantName: `Persist Store ${suffix}`,
        lowStockThreshold: 1,
        variants: [{ sku, name: 'Black', onHand: 5, price: 3200 }],
      },
    });
    const prodApprove = await api(`/api/products/${prodId}/approve`, {
      method: 'PUT',
      token: adminToken,
    });
    const orderCreate = await api('/api/orders', {
      method: 'POST',
      body: {
        id: orderId,
        customerName: 'Durability Shopper',
        customerPhone: '0942006699',
        shippingAddress: 'Bole, Addis Ababa',
        paymentMethod: 'COD',
        total: 6400,
        status: 'PROCESSING',
        items: [
          {
            product: { id: prodId, nameEn: `Persist Test Speaker ${suffix}`, merchantId },
            sku,
            quantity: 2,
            price: 3200,
          },
        ],
      },
    });

    if (prodCreate.status !== 201 || prodApprove.status !== 200 || orderCreate.status !== 201) {
      throw new Error(
        `Pre-restart setup failed: prod=${prodCreate.status}, approve=${prodApprove.status}, order=${orderCreate.status}`
      );
    }
    console.log(`✅ Created product ${prodId} (initial stock=5) and order ${orderId} (qty=2)`);

    // 3. Kill Production Instance #1 completely
    console.log('🛑 [Phase 2] Killing production server #1 to simulate Railway redeploy...');
    await killTree(server1);
    server1 = null;

    // 4. Boot Fresh Production Instance #2
    console.log(`🔄 [Phase 3] Booting fresh production dist/server.cjs #2 on ${BASE_URL}...`);
    server2 = spawnProdServer();
    const health2 = await waitForHealth();
    console.log(`✅ Instance #2 healthy (db=${health2.database})`);

    // 5. Verify both Product (with deducted stock = 3) and Order survived restart in PostgreSQL
    const prodsAfter = await api('/api/products');
    const foundProduct = (prodsAfter.data || []).find((p: any) => p.id === prodId);
    const remainingOnHand = foundProduct?.variants?.find((v: any) => v.sku === sku)?.onHand;

    const trackAfter = await api(`/api/orders/track?orderId=${encodeURIComponent(orderId)}`);
    const foundOrder = trackAfter.data?.order;

    const prodSurvived = Boolean(foundProduct) && remainingOnHand === 3;
    const orderSurvived = trackAfter.status === 200 && foundOrder?.id === orderId;

    console.log(
      `${prodSurvived ? '✅ PASS' : '❌ FAIL'} [PostgreSQL Product Durability] found=${Boolean(foundProduct)}, onHandAfterRestart=${remainingOnHand} (expected 3)`
    );
    console.log(
      `${orderSurvived ? '✅ PASS' : '❌ FAIL'} [PostgreSQL Order Durability] trackStatus=${trackAfter.status}, orderId=${foundOrder?.id}`
    );

    // Cleanup test product
    await api(`/api/products/${prodId}`, { method: 'DELETE', token: merchToken });

    if (!prodSurvived || !orderSurvived) {
      process.exit(1);
    }
    console.log('\n🎉 PostgreSQL Server Restart Durability Test PASSED (100% persisted across restart)!');
    process.exit(0);
  } finally {
    await killTree(server1);
    await killTree(server2);
  }
}

run().catch((err) => {
  console.error('❌ Persistence Test Fatal Error:', err);
  process.exit(1);
});
