import 'dotenv/config';
import crypto from 'crypto';
import { spawn, ChildProcess } from 'child_process';
import fs from 'fs';
import WebSocket from 'ws';

const TEST_PORT = Number(process.env.TEST_MVP1_PORT || 3111);
const CDP_PORT = Number(process.env.TEST_MVP1_CDP_PORT || 9233);
const BASE_URL = process.env.BASE_URL?.trim() || `http://127.0.0.1:${TEST_PORT}`;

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

function findChromeBinary(): string {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean) as string[];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome/Edge binary found. Set CHROME_PATH env var.');
}

async function waitForHttp(url: string, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function api(
  path: string,
  options: { method?: string; token?: string; body?: any; rawBuffer?: Buffer; contentType?: string } = {}
) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  let payload: any = undefined;
  if (options.rawBuffer !== undefined) {
    headers['Content-Type'] = options.contentType || 'image/png';
    payload = options.rawBuffer;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = options.contentType || 'application/json';
    payload = JSON.stringify(options.body);
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method || 'GET',
    headers,
    body: payload,
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

class CdpClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: any) => void }>();
  private listeners = new Map<string, Array<(p: any) => void>>();

  constructor(wsUrl: string) {
    this.ws = new WebSocket(wsUrl);
    this.ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const fn of this.listeners.get(msg.method) || []) fn(msg.params);
      }
    });
  }

  on(method: string, fn: (p: any) => void) {
    const arr = this.listeners.get(method) || [];
    arr.push(fn);
    this.listeners.set(method, arr);
  }

  async ready() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });
  }

  send(method: string, params: Record<string, any> = {}): Promise<any> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval<T = any>(expression: string): Promise<T> {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Eval error');
    }
    return res.result?.value as T;
  }

  close() {
    this.ws.close();
  }
}

async function run() {
  const suffix = Date.now();
  let serverChild: ChildProcess | null = null;
  let chromeChild: ChildProcess | null = null;
  const userDataDir = fs.mkdtempSync(`${process.env.TEMP || '/tmp'}/kasma-mvp1-cdp-`);

  const adminPass = process.env.ADMIN_PASSWORD || crypto.randomBytes(16).toString('hex');
  const testMerchPass = `Mvp1!${crypto.randomBytes(6).toString('hex')}`;

  try {
    if (!process.env.BASE_URL) {
      console.log(`🚀 Booting isolated MVP-1 readiness server on ${BASE_URL}...`);
      serverChild = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['tsx', 'server.ts'], {
        env: { ...process.env, PORT: String(TEST_PORT), NODE_ENV: 'development', DISABLE_HMR: 'true', ADMIN_PASSWORD: adminPass },
        stdio: 'pipe',
        shell: process.platform === 'win32',
      });
      await waitForHttp(`${BASE_URL}/api/health`, 60_000);
    }

    // Auth setup (Admin + Merchant)
    const adminUser = process.env.ADMIN_USERNAME || 'kasma-admin';
    const adminLogin = await api('/api/auth/admin-login', {
      method: 'POST',
      body: { username: adminUser, password: adminPass },
    });
    const adminToken = adminLogin.data?.token as string;

    const merchReg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: `MVP1 Merchant ${suffix}`,
        email: `mvp1.merch.${suffix}@kasma.et`,
        phone: `0942${String(suffix).slice(-6)}`,
        password: testMerchPass,
        role: 'merchant',
        storeName: `MVP1 Store ${suffix}`,
      },
    });
    const merchToken = merchReg.data?.token as string;
    const merchantId = merchReg.data?.user?.merchantId as string;

    // =========================================================================
    // 1. MEDIA UPLOAD & FILE VALIDATION
    // =========================================================================
    // Minimal 1x1 PNG buffer
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );

    const unauthProdUpload = await api('/api/media/upload?folder=products&filename=test.png', {
      method: 'POST',
      rawBuffer: tinyPng,
      contentType: 'image/png',
    });
    const guestReceiptUpload = await api('/api/media/upload?folder=receipts&filename=slip.png', {
      method: 'POST',
      rawBuffer: tinyPng,
      contentType: 'image/png',
    });
    const merchProdUpload = await api('/api/media/upload?folder=products&filename=item.png', {
      method: 'POST',
      token: merchToken,
      rawBuffer: tinyPng,
      contentType: 'image/png',
    });
    const emptyUpload = await api('/api/media/upload?folder=receipts&filename=empty.png', {
      method: 'POST',
      rawBuffer: Buffer.alloc(0),
      contentType: 'image/png',
    });

    record(
      'Media Upload',
      'Auth Guard (401), Guest Receipt (201), Merchant Product Upload (201) & Empty Reject (400)',
      unauthProdUpload.status === 401 &&
        guestReceiptUpload.status === 201 &&
        Boolean(guestReceiptUpload.data?.url) &&
        merchProdUpload.status === 201 &&
        Boolean(merchProdUpload.data?.url) &&
        emptyUpload.status === 400,
      `unauthProd=${unauthProdUpload.status}, receipt=${guestReceiptUpload.status}, merchProd=${merchProdUpload.status}, empty=${emptyUpload.status}`
    );

    // =========================================================================
    // 2. PAYMENT INITIALIZE + SANDBOX VERIFY + ORDER + COURIER PIN & ESCROW
    // =========================================================================
    const prodId = `mvp1-prod-${suffix}`;
    const sku = `MVP1-SKU-${suffix}`;
    const handoverPin = '7391';
    const orderId = `ORD-MVP1-${suffix}`;

    const prodRes = await api('/api/products', {
      method: 'POST',
      token: merchToken,
      body: {
        id: prodId,
        nameEn: 'MVP1 Escrow Test Laptop',
        nameAm: 'ላፕቶፕ',
        descriptionEn: 'Pre-launch verification item',
        descriptionAm: 'ሙከራ',
        category: 'laptops',
        brand: 'KasmaPro',
        image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8',
        price: 15000,
        merchantId,
        merchantName: `MVP1 Store ${suffix}`,
        lowStockThreshold: 1,
        status: 'APPROVED',
        variants: [{ sku, name: '16GB/512GB', onHand: 3, price: 15000 }],
      },
    });
    await api(`/api/products/${prodId}/approve`, { method: 'PUT', token: adminToken });

    const payInit = await api('/api/payment/initialize', {
      method: 'POST',
      body: {
        orderId,
        amount: 15000,
        paymentMethod: 'TELEBIRR',
        customerPhone: '0942006699',
        customerName: 'MVP1 Buyer',
      },
    });
    const checkoutToken = payInit.data?.token as string;
    const txRef = payInit.data?.txRef as string;

    const payVerify = await api('/api/payment/verify', {
      method: 'POST',
      token: checkoutToken,
      body: { txRef, paymentMethod: 'TELEBIRR' },
    });

    record(
      'Payment Gateway',
      'Initialize Payment (200) & Verify Sandbox Settlement (200)',
      payInit.status === 200 &&
        Boolean(txRef) &&
        Boolean(checkoutToken) &&
        payVerify.status === 200 &&
        payVerify.data?.success === true,
      `init=${payInit.status}(txRef=${Boolean(txRef)}), verify=${payVerify.status}(success=${payVerify.data?.success})`
    );

    // Create Order with handoverPin & warranty
    const orderRes = await api('/api/orders', {
      method: 'POST',
      body: {
        id: orderId,
        customerName: 'MVP1 Buyer',
        customerPhone: '0942006699',
        shippingAddress: 'Bole Medhanialem, Addis Ababa',
        paymentMethod: 'TELEBIRR',
        paymentId: txRef,
        status: 'PAID',
        handoverPin,
        total: 15000,
        items: [
          {
            product: { id: prodId, nameEn: 'MVP1 Escrow Test Laptop', merchantId, warrantyMonths: 12 },
            sku,
            quantity: 1,
            price: 15000,
          },
        ],
      },
    });

    const wrongPinRes = await api(`/api/courier/orders/${orderId}/verify-pin`, {
      method: 'POST',
      token: merchToken,
      body: { pin: '0000' },
    });

    const rightPinRes = await api(`/api/courier/orders/${orderId}/verify-pin`, {
      method: 'POST',
      token: merchToken,
      body: { pin: handoverPin, courierName: 'Ermias Courier', courierPhone: '0911223344' },
    });

    const manifestGuest = await api('/api/courier/manifest');
    const manifestMerch = await api('/api/courier/manifest', { token: merchToken });

    record(
      'Courier & Escrow',
      'Wrong PIN Rejected (400), Valid PIN Releases Escrow (DELIVERED) & Manifest RBAC',
      prodRes.status === 201 &&
        orderRes.status === 201 &&
        wrongPinRes.status === 400 &&
        wrongPinRes.data?.error === 'INVALID_PIN' &&
        rightPinRes.status === 200 &&
        rightPinRes.data?.escrowReleased === true &&
        rightPinRes.data?.order?.status === 'DELIVERED' &&
        rightPinRes.data?.order?.escrowStatus === 'RELEASED_TO_MERCHANT' &&
        manifestGuest.status === 401 &&
        manifestMerch.status === 200,
      `order=${orderRes.status}, wrongPin=${wrongPinRes.status}, rightPin=${rightPinRes.status}(escrow=${rightPinRes.data?.order?.escrowStatus}), manifest=${manifestGuest.status}/${manifestMerch.status}`
    );

    // =========================================================================
    // 3. DIGITAL WARRANTY CLAIM BVA & HEALTH / SEO CHECKS
    // =========================================================================
    const invalidClaim = await api('/api/warranties/claim', {
      method: 'POST',
      body: { serialNumber: '', issueDescription: 'short' },
    });

    const healthRes = await api('/api/health');
    const indexHtml = fs.readFileSync('index.html', 'utf8');
    const hasSeoMeta =
      indexHtml.includes('<title>') &&
      indexHtml.includes('meta name="description"') &&
      indexHtml.includes('property="og:title"') &&
      fs.existsSync('public/manifest.json') &&
      fs.existsSync('public/robots.txt');

    record(
      'Warranty & SEO/PWA',
      'Warranty Claim BVA (400), /api/health (200) & SEO/PWA Files Present',
      invalidClaim.status === 400 && healthRes.status === 200 && hasSeoMeta,
      `claimBva=${invalidClaim.status}, health=${healthRes.status}, seoAndPwa=${hasSeoMeta}`
    );

    await api(`/api/products/${prodId}`, { method: 'DELETE', token: merchToken });

    // =========================================================================
    // 4. HEADLESS CHROME PORTAL SMOKE (/tracking, /merchant, /admin)
    // =========================================================================
    const chromePath = findChromeBinary();
    chromeChild = spawn(
      chromePath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: 'ignore' }
    );
    await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/version`, 15_000);
    const targetRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?${encodeURIComponent(BASE_URL)}`, {
      method: 'PUT',
    });
    const target = (await targetRes.json()) as { webSocketDebuggerUrl: string };
    const cdp = new CdpClient(target.webSocketDebuggerUrl);
    await cdp.ready();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    const exceptions: string[] = [];
    cdp.on('Runtime.exceptionThrown', (p) => {
      const desc = p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Uncaught exception';
      if (desc.includes('@vite/client')) return;
      exceptions.push(desc);
    });

    const portalRoutes = ['/tracking', '/merchant', '/admin', '/courier'];
    const routeChecks: string[] = [];
    let allRoutesClean = true;

    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 360,
      height: 780,
      deviceScaleFactor: 3,
      mobile: true,
    });

    for (const route of portalRoutes) {
      await cdp.send('Page.navigate', { url: `${BASE_URL}${route}` });
      let bodyLen = 0;
      const navStart = Date.now();
      while (Date.now() - navStart < 15_000) {
        bodyLen = await cdp.eval<number>(`(document.body?.innerText || '').trim().length`);
        if (bodyLen > 20) break;
        await new Promise((r) => setTimeout(r, 250));
      }
      const overflowPx = await cdp.eval<number>(
        `Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`
      );
      const ok = overflowPx === 0 && bodyLen > 20;
      if (!ok) allRoutesClean = false;
      routeChecks.push(`${route}(overflow=${overflowPx}px,len=${bodyLen})`);
    }

    cdp.close();

    record(
      'Portal UI Smoke',
      'All Core Routes (/tracking, /merchant, /admin, /courier) Render Cleanly on 360x780',
      allRoutesClean && exceptions.length === 0,
      `${routeChecks.join(', ')}, exceptions=${exceptions.length}`
    );

    const passedCount = results.filter((r) => r.passed).length;
    const failedCount = results.length - passedCount;
    console.log('\n=========================================================================');
    console.log(`MVP-1 Launch Readiness Suite: ${passedCount}/${results.length} passed, ${failedCount} failed`);
    console.log('=========================================================================');

    if (failedCount > 0) {
      process.exitCode = 1;
    }
  } finally {
    if (chromeChild && chromeChild.pid) {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/PID', String(chromeChild.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        chromeChild.kill('SIGTERM');
      }
    }
    if (serverChild && serverChild.pid) {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/PID', String(serverChild.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        serverChild.kill('SIGTERM');
      }
    }
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup lock
    }
  }
}

run().catch((err) => {
  console.error('Fatal MVP-1 readiness test error:', err);
  process.exit(1);
});
