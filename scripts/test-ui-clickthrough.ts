import 'dotenv/config';
import { spawn, ChildProcess } from 'child_process';
import fs from 'fs';
import WebSocket from 'ws';

const TEST_PORT = Number(process.env.TEST_UI_PORT || 3109);
const CDP_PORT = Number(process.env.TEST_UI_CDP_PORT || 9231);
const BASE_URL = process.env.BASE_URL?.trim() || `http://127.0.0.1:${TEST_PORT}`;

const VIEWPORT = { width: 360, height: 780, dpr: 3 };

interface StepResult {
  step: string;
  passed: boolean;
  overflowPx: number;
  details: string;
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

async function waitForHttp(url: string, timeoutMs = 30_000) {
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
  private eventListeners = new Map<string, Array<(params: any) => void>>();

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
        const listeners = this.eventListeners.get(msg.method) || [];
        for (const fn of listeners) fn(msg.params);
      }
    });
  }

  on(method: string, fn: (params: any) => void) {
    const arr = this.eventListeners.get(method) || [];
    arr.push(fn);
    this.eventListeners.set(method, arr);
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
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Evaluation error'
      );
    }
    return res.result?.value as T;
  }

  close() {
    this.ws.close();
  }
}

async function waitUntil(
  cdp: CdpClient,
  predicateExpr: string,
  timeoutMs = 12_000,
  label = 'condition'
): Promise<any> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await cdp.eval(predicateExpr);
    if (val) return val;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function getOverflowPx(cdp: CdpClient): Promise<number> {
  return cdp.eval<number>(
    `Math.max(0, document.documentElement.scrollWidth - window.innerWidth)`
  );
}

async function run() {
  const chromePath = findChromeBinary();
  let serverChild: ChildProcess | null = null;
  let chromeChild: ChildProcess | null = null;
  const userDataDir = fs.mkdtempSync(
    `${process.env.TEMP || '/tmp'}/kasma-ui-clickthrough-`
  );
  const results: StepResult[] = [];
  const consoleErrors: string[] = [];
  const uncaughtExceptions: string[] = [];

  const record = async (
    cdp: CdpClient,
    step: string,
    passed: boolean,
    details: string
  ) => {
    const overflowPx = await getOverflowPx(cdp);
    const ok = passed && overflowPx === 0;
    results.push({ step, passed: ok, overflowPx, details });
    console.log(
      `${ok ? '✅ PASS' : '❌ FAIL'} [${step}] overflow=${overflowPx}px -> ${details}`
    );
  };

  try {
    if (!process.env.BASE_URL) {
      console.log(`🚀 Booting isolated UI test server on ${BASE_URL}...`);
      const tsxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
      serverChild = spawn(tsxBin, ['tsx', 'server.ts'], {
        env: {
          ...process.env,
          PORT: String(TEST_PORT),
          NODE_ENV: 'development',
          DISABLE_HMR: 'true',
        },
        stdio: 'pipe',
        shell: process.platform === 'win32',
      });
      await waitForHttp(`${BASE_URL}/api/health`, 60_000);
    }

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
    const targetsRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?${encodeURIComponent(BASE_URL)}`, {
      method: 'PUT',
    });
    const target = (await targetsRes.json()) as { webSocketDebuggerUrl: string };
    const cdp = new CdpClient(target.webSocketDebuggerUrl);
    await cdp.ready();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      deviceScaleFactor: VIEWPORT.dpr,
      mobile: true,
    });

    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || [])
          .map((a: any) => a.value ?? a.description ?? '')
          .join(' ');
        if (text.includes('[vite] failed to connect to websocket')) return;
        consoleErrors.push(text);
      }
    });
    cdp.on('Runtime.exceptionThrown', (params) => {
      const desc =
        params.exceptionDetails?.exception?.description ||
        params.exceptionDetails?.text ||
        'Uncaught exception';
      if (desc.includes('@vite/client')) return;
      uncaughtExceptions.push(desc);
    });
    cdp.on('Log.entryAdded', (params) => {
      if (params.entry?.level === 'error') {
        if ((params.entry.url || '').includes('@vite/client') || (params.entry.text || '').includes('24678')) return;
        consoleErrors.push(`${params.entry.source}: ${params.entry.text} (${params.entry.url || 'no-url'})`);
      }
    });

    // 1. Load home page at 360x780 & wait for product cards
    await cdp.send('Page.navigate', { url: BASE_URL });
    const cardCount = await waitUntil(
      cdp,
      `(() => {
        const btns = Array.from(document.querySelectorAll('button')).filter(b => b.textContent?.includes('Buy Now'));
        return btns.length > 0 ? btns.length : 0;
      })()`,
      20_000,
      'initial product cards'
    );
    await record(cdp, '1. Home Load (360x780)', cardCount > 0, `buyNowButtons=${cardCount}`);

    // 2. Search in visible mobile search input
    const searchWorked = await cdp.eval<boolean>(`(() => {
      const inputs = Array.from(document.querySelectorAll('input[type="text"], input[type="search"], input:not([type])'));
      const visibleInput = inputs.find(el => {
        const r = el.getBoundingClientRect();
        return r.width > 50 && r.height > 20 && r.top >= 0 && r.top < 220;
      });
      if (!visibleInput) return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(visibleInput, 'Sony');
      visibleInput.dispatchEvent(new Event('input', { bubbles: true }));
      visibleInput.dispatchEvent(new Event('change', { bubbles: true }));
      const form = visibleInput.closest('form');
      if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      return true;
    })()`);
    await new Promise((r) => setTimeout(r, 500));
    const searchTextVisible = await cdp.eval<boolean>(
      `document.body.innerText.toLowerCase().includes('sony')`
    );
    await record(
      cdp,
      '2. Mobile Search',
      searchWorked && searchTextVisible,
      `inputTriggered=${searchWorked}, sonyVisible=${searchTextVisible}`
    );

    // Clear search
    await cdp.eval(`(() => {
      const inputs = Array.from(document.querySelectorAll('input[type="text"], input[type="search"], input:not([type])'));
      const visibleInput = inputs.find(el => {
        const r = el.getBoundingClientRect();
        return r.width > 50 && r.height > 20 && r.top >= 0 && r.top < 220;
      });
      if (visibleInput) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(visibleInput, '');
        visibleInput.dispatchEvent(new Event('input', { bubbles: true }));
        visibleInput.dispatchEvent(new Event('change', { bubbles: true }));
        const form = visibleInput.closest('form');
        if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
    })()`);
    await new Promise((r) => setTimeout(r, 400));

    // 3. Category Filter
    const filterClicked = await cdp.eval<string | null>(`(() => {
      const catBtn = Array.from(document.querySelectorAll('button')).find(b => {
        const t = b.textContent || '';
        return (t.includes('Headphones') || t.includes('Accessories') || t.includes('Phones')) && b.getBoundingClientRect().width > 0;
      });
      if (!catBtn) return null;
      catBtn.click();
      return catBtn.textContent?.trim() || 'clicked';
    })()`);
    await new Promise((r) => setTimeout(r, 400));
    await record(
      cdp,
      '3. Category Filter',
      Boolean(filterClicked),
      `clicked="${filterClicked || 'none'}"`
    );

    // Reset filter to All Products if available, or just ensure products are visible
    await cdp.eval(`(() => {
      const allBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'All' || b.textContent?.includes('All Products'));
      if (allBtn) allBtn.click();
    })()`);
    await new Promise((r) => setTimeout(r, 300));

    // 4. Add to Cart (click Buy Now on first visible product card)
    const addedToCart = await cdp.eval<boolean>(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b =>
        b.textContent?.includes('Buy Now') && b.getBoundingClientRect().width > 0
      );
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    await new Promise((r) => setTimeout(r, 400));
    const cartBadgeCount = await cdp.eval<string>(`(() => {
      const cartBtn = document.querySelector('button[title="Shopping Cart"]');
      return cartBtn?.querySelector('span')?.textContent?.trim() || '0';
    })()`);
    await record(
      cdp,
      '4. Add to Cart',
      addedToCart && Number(cartBadgeCount) >= 1,
      `clicked=${addedToCart}, badge=${cartBadgeCount}`
    );

    // 5. Open Cart Drawer
    const cartOpened = await cdp.eval<boolean>(`(() => {
      const cartBtn = document.querySelector('button[title="Shopping Cart"]');
      if (!cartBtn) return false;
      cartBtn.click();
      return true;
    })()`);
    const checkoutBtnReady = await waitUntil(
      cdp,
      `Boolean(document.querySelector('#cart-drawer-checkout-btn'))`,
      8_000,
      'cart drawer checkout button'
    );
    await record(
      cdp,
      '5. Open Cart Drawer',
      cartOpened && checkoutBtnReady,
      `cartOpened=${cartOpened}, checkoutBtnReady=${checkoutBtnReady}`
    );

    // 6. Checkout (COD)
    await cdp.eval(`document.querySelector('#cart-drawer-checkout-btn').click()`);
    const codReady = await waitUntil(
      cdp,
      `Boolean(document.querySelector('#payment-method-cod'))`,
      12_000,
      'checkout modal COD button'
    );
    await cdp.eval(`(() => {
      const setVal = (sel, val) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      };
      setVal('input[placeholder*="Dawit Abera"]', 'Abebe Kebede');
      setVal('input[type="tel"]', '0942006699');
      setVal('input[placeholder*="Edna Mall"]', 'Behind Edna Mall, Bole');
      document.querySelector('#payment-method-cod')?.click();
    })()`);
    await new Promise((r) => setTimeout(r, 200));
    await cdp.eval(`(() => {
      const submitBtn = Array.from(document.querySelectorAll('button[type="submit"]')).find(b =>
        b.textContent?.includes('Confirm Cash on Delivery Order')
      );
      submitBtn?.click();
    })()`);
    const trackBtnReady = await waitUntil(
      cdp,
      `Boolean(Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Track Shipment')))`,
      15_000,
      'checkout success Track Shipment button'
    );
    await record(
      cdp,
      '6. Checkout (COD)',
      codReady && trackBtnReady,
      `codReady=${codReady}, orderConfirmed=${trackBtnReady}`
    );

    // 7. Order Tracking
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Track Shipment'));
      btn?.click();
    })()`);
    await new Promise((r) => setTimeout(r, 500));
    const trackingVisible = await cdp.eval<boolean>(
      `document.body.innerText.includes('ORD-') || document.body.innerText.includes('Order') || document.body.innerText.includes('Tracking')`
    );
    await record(
      cdp,
      '7. Order Tracking Modal',
      trackingVisible,
      `trackingVisible=${trackingVisible}`
    );

    // Close any open modal so navbar is interactive
    await cdp.eval(`(() => {
      const closeBtns = Array.from(document.querySelectorAll('button')).filter(b => {
        const t = b.textContent?.trim() || '';
        const aria = b.getAttribute('aria-label') || '';
        return t === '✕' || aria.toLowerCase().includes('close');
      });
      closeBtns.forEach(b => b.click());
    })()`);
    await new Promise((r) => setTimeout(r, 300));

    // 8. Toggle English <-> Amharic
    await cdp.eval(`document.querySelector('button[aria-label="Open Menu"]')?.click()`);
    await new Promise((r) => setTimeout(r, 300));
    const amSwitched = await cdp.eval<boolean>(`(() => {
      const amBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'አማርኛ' && b.getBoundingClientRect().width > 0);
      if (!amBtn) return false;
      amBtn.click();
      return true;
    })()`);
    await new Promise((r) => setTimeout(r, 400));
    const amharicRendered = await cdp.eval<boolean>(
      `document.body.innerText.includes('ምድቦች') || document.body.innerText.includes('የገበያ') || document.body.innerText.includes('ቅናሾች') || document.body.innerText.includes('ቋንቋ')`
    );
    await record(
      cdp,
      '8a. Toggle to Amharic (አማርኛ)',
      amSwitched && amharicRendered,
      `clicked=${amSwitched}, amharicText=${amharicRendered}`
    );

    // Toggle back to English
    const enSwitched = await cdp.eval<boolean>(`(() => {
      const enBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'English' && b.getBoundingClientRect().width > 0);
      if (!enBtn) return false;
      enBtn.click();
      return true;
    })()`);
    await new Promise((r) => setTimeout(r, 400));
    const englishRestored = await cdp.eval<boolean>(
      `document.body.innerText.includes('Categories') || document.body.innerText.includes('Flash Deals') || document.body.innerText.includes('Language')`
    );
    // Close mobile menu
    await cdp.eval(`document.querySelector('button[aria-label="Close Menu"]')?.click()`);
    await new Promise((r) => setTimeout(r, 250));
    await record(
      cdp,
      '8b. Toggle back to English (EN)',
      enSwitched && englishRestored,
      `clicked=${enSwitched}, englishText=${englishRestored}`
    );

    // 9. Toggle Light <-> Dark Mode
    const darkClicked = await cdp.eval<boolean>(`(() => {
      const container = document.querySelector('.flex.lg\\\\:hidden');
      const btn = container?.querySelector('button');
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    await new Promise((r) => setTimeout(r, 300));
    const isDarkActive = await cdp.eval<boolean>(
      `document.documentElement.classList.contains('dark')`
    );
    await record(
      cdp,
      '9a. Toggle Dark Mode',
      darkClicked && isDarkActive,
      `clicked=${darkClicked}, htmlHasDark=${isDarkActive}`
    );

    await cdp.eval(`(() => {
      const container = document.querySelector('.flex.lg\\\\:hidden');
      container?.querySelector('button')?.click();
    })()`);
    await new Promise((r) => setTimeout(r, 300));
    const isLightRestored = await cdp.eval<boolean>(
      `!document.documentElement.classList.contains('dark')`
    );
    await record(
      cdp,
      '9b. Toggle back to Light Mode',
      isLightRestored,
      `htmlHasDark=${!isLightRestored}`
    );

    // 10. Console & Runtime Error Check
    const zeroErrors = consoleErrors.length === 0 && uncaughtExceptions.length === 0;
    results.push({
      step: '10. Zero Console & Runtime Errors',
      passed: zeroErrors,
      overflowPx: 0,
      details: zeroErrors
        ? 'consoleErrors=0, uncaughtExceptions=0'
        : `consoleErrors=${consoleErrors.length} (${consoleErrors.slice(0, 2).join(' | ')}), exceptions=${uncaughtExceptions.length} (${uncaughtExceptions.slice(0, 2).join(' | ')})`,
    });
    console.log(
      `${zeroErrors ? '✅ PASS' : '❌ FAIL'} [10. Zero Console & Runtime Errors] -> ${results[results.length - 1].details}`
    );

    cdp.close();

    const passedCount = results.filter((r) => r.passed).length;
    const failedCount = results.length - passedCount;
    console.log('\n=========================================================================');
    console.log(`Browser UI Click-Through (360x780): ${passedCount}/${results.length} passed, ${failedCount} failed`);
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
      // ignore temp cleanup lock on windows
    }
  }
}

run().catch((err) => {
  console.error('Fatal UI click-through test error:', err);
  process.exit(1);
});
