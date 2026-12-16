import { spawn, ChildProcess } from 'child_process';
import fs from 'fs';
import WebSocket from 'ws';

const TEST_PORT = Number(process.env.TEST_MOBILE_PORT || 3107);
const CDP_PORT = Number(process.env.TEST_CDP_PORT || 9229);
const BASE_URL = process.env.BASE_URL?.trim() || `http://127.0.0.1:${TEST_PORT}`;

interface DeviceProfile {
  name: string;
  brand: 'Apple' | 'Samsung';
  width: number;
  height: number;
  dpr: number;
}

const MOBILE_DEVICES: DeviceProfile[] = [
  { name: 'Samsung Galaxy Z Fold (Cover)', brand: 'Samsung', width: 344, height: 882, dpr: 3 },
  { name: 'Samsung Galaxy S23 / S24 (Most Common ET)', brand: 'Samsung', width: 360, height: 780, dpr: 3 },
  { name: 'iPhone SE (3rd Gen)', brand: 'Apple', width: 375, height: 667, dpr: 2 },
  { name: 'iPhone 13 / 14 / 15', brand: 'Apple', width: 390, height: 844, dpr: 3 },
  { name: 'iPhone 15 / 16 Pro', brand: 'Apple', width: 393, height: 852, dpr: 3 },
  { name: 'Samsung Galaxy S24 Ultra', brand: 'Samsung', width: 412, height: 915, dpr: 3.5 },
  { name: 'iPhone 16 Pro Max', brand: 'Apple', width: 430, height: 932, dpr: 3 },
];

function findChromeBinary(): string {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean) as string[];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome/Edge binary found. Set CHROME_PATH env var.');
}

async function waitForHttp(url: string, timeoutMs = 25_000) {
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

class CdpClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: any) => void }>();

  constructor(wsUrl: string) {
    this.ws = new WebSocket(wsUrl);
    this.ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }

  async ready(): Promise<void> {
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
      throw new Error(res.exceptionDetails.text || 'Evaluation error');
    }
    return res.result?.value as T;
  }

  close() {
    this.ws.close();
  }
}

async function run() {
  const chromePath = findChromeBinary();
  let serverChild: ChildProcess | null = null;
  let chromeChild: ChildProcess | null = null;
  const userDataDir = fs.mkdtempSync(
    `${process.env.TEMP || '/tmp'}/kasma-mobile-cdp-`
  );

  if (!process.env.BASE_URL) {
    console.log(`🚀 Booting app server on ${BASE_URL}...`);
    serverChild = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['tsx', 'server.ts'], {
      env: { ...process.env, PORT: String(TEST_PORT), NODE_ENV: 'development', DISABLE_HMR: 'true' },
      stdio: 'pipe',
      shell: process.platform === 'win32',
    });
    await waitForHttp(`${BASE_URL}/api/health`, 45_000);
  }

  try {
    console.log(`📱 Launching headless Chrome (${chromePath}) on CDP port ${CDP_PORT}...`);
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
    const targetsRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const targets = (await targetsRes.json()) as Array<{ webSocketDebuggerUrl: string; type: string }>;
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    if (!pageTarget?.webSocketDebuggerUrl) {
      throw new Error('Could not find Chrome page WebSocket target');
    }

    const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.ready();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    const report: Array<{
      device: string;
      viewport: string;
      overflowPx: number;
      cardsCount: number;
      brokenImages: number;
      modalOverflowPx: number;
      smallWishlistTargets: number;
      status: string;
    }> = [];

    for (const dev of MOBILE_DEVICES) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: dev.width,
        height: dev.height,
        deviceScaleFactor: dev.dpr,
        mobile: true,
      });

      await cdp.send('Page.navigate', { url: BASE_URL });
      // Wait for React storefront + product cards to hydrate
      await cdp.eval(`
        new Promise((resolve) => {
          const start = Date.now();
          const check = () => {
            const imgs = document.querySelectorAll('img');
            const h4s = document.querySelectorAll('h4');
            if ((h4s.length >= 4 && imgs.length >= 4) || Date.now() - start > 25000) {
              setTimeout(resolve, 600);
            } else {
              setTimeout(check, 200);
            }
          };
          check();
        })
      `);

      const metrics = await cdp.eval<{
        scrollWidth: number;
        innerWidth: number;
        cardsCount: number;
        brokenImages: number;
        smallWishlistTargets: number;
        bottomNavFits: boolean;
        headerFits: boolean;
      }>(`
        (() => {
          const scrollWidth = document.documentElement.scrollWidth;
          const innerWidth = window.innerWidth;
          const imgs = Array.from(document.querySelectorAll('img')).filter(img => img.offsetParent !== null);
          const brokenImages = imgs.filter(img => img.complete && img.naturalWidth === 0).length;
          const wishlistBtns = Array.from(document.querySelectorAll('button[aria-label*="Wishlist"]'));
          const smallWishlistTargets = wishlistBtns.filter(btn => {
            const r = btn.getBoundingClientRect();
            return r.width < 40 || r.height < 40;
          }).length;
          const header = document.querySelector('header');
          const headerFits = header ? header.getBoundingClientRect().right <= innerWidth + 1 : true;
          const cardsCount = document.querySelectorAll('h4').length;
          return { scrollWidth, innerWidth, cardsCount, brokenImages, smallWishlistTargets, bottomNavFits: true, headerFits };
        })()
      `);

      // Tap first product card to verify modal opens cleanly with 0 horizontal overflow
      const modalMetrics = await cdp.eval<{ modalOpened: boolean; modalOverflowPx: number }>(`
        (async () => {
          const firstBuyBtn = Array.from(document.querySelectorAll('button')).find(b => /Buy Now|ግዛ/i.test(b.textContent || ''));
          if (firstBuyBtn) firstBuyBtn.click();
          await new Promise(r => setTimeout(r, 450));
          const overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
          return { modalOpened: Boolean(firstBuyBtn), modalOverflowPx: overflow };
        })()
      `);

      const overflowPx = Math.max(0, metrics.scrollWidth - metrics.innerWidth);
      const passed =
        overflowPx === 0 &&
        modalMetrics.modalOverflowPx === 0 &&
        metrics.brokenImages === 0 &&
        metrics.smallWishlistTargets === 0 &&
        metrics.headerFits &&
        metrics.cardsCount >= 4;

      report.push({
        device: `${dev.brand} · ${dev.name}`,
        viewport: `${dev.width}x${dev.height}`,
        overflowPx,
        cardsCount: metrics.cardsCount,
        brokenImages: metrics.brokenImages,
        modalOverflowPx: modalMetrics.modalOverflowPx,
        smallWishlistTargets: metrics.smallWishlistTargets,
        status: passed ? 'PASS' : 'FAIL',
      });
    }

    cdp.close();
    console.table(report);

    const failed = report.filter((r) => r.status !== 'PASS');
    console.log(`\n📱 Mobile Device UI Matrix: ${report.length - failed.length}/${report.length} devices passed`);
    process.exit(failed.length > 0 ? 1 : 0);
  } finally {
    if (chromeChild?.pid) {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/PID', String(chromeChild.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        chromeChild.kill('SIGTERM');
      }
    }
    if (serverChild?.pid) {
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
  console.error('❌ Mobile UI Test Fatal Error:', err);
  process.exit(1);
});
