import { spawn, ChildProcess } from 'child_process';
import fs from 'fs';
import WebSocket from 'ws';

const TEST_PORT = Number(process.env.TEST_SPEED_PORT || 3109);
const CDP_PORT = Number(process.env.TEST_SPEED_CDP_PORT || 9231);
const BASE_URL = process.env.BASE_URL?.trim() || `http://127.0.0.1:${TEST_PORT}`;

const DEVICES = [
  { name: 'Desktop · Full HD', width: 1440, height: 900, dpr: 1, mobile: false },
  { name: 'Samsung · Galaxy S23/S24', width: 360, height: 780, dpr: 3, mobile: true },
  { name: 'Apple · iPhone 15/16 Pro', width: 393, height: 852, dpr: 3, mobile: true },
  { name: 'Apple · iPad Mini', width: 768, height: 1024, dpr: 2, mobile: true },
];

function findChromeBinary(): string {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean) as string[];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome/Edge binary found.');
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
    await new Promise((r) => setTimeout(r, 300));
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

async function measureLoad(cdp: CdpClient, url: string) {
  await cdp.send('Page.navigate', { url });
  return cdp.eval<{ ttfbMs: number; fcpMs: number; domReadyMs: number; fullLoadMs: number }>(`
    new Promise((resolve) => {
      const done = () => {
        setTimeout(() => {
          const nav = performance.getEntriesByType('navigation')[0];
          const paints = performance.getEntriesByType('paint');
          const fcp = paints.find(p => p.name === 'first-contentful-paint');
          resolve({
            ttfbMs: Math.round((nav?.responseStart || 0)),
            fcpMs: Math.round(fcp?.startTime || 0),
            domReadyMs: Math.round(nav?.domContentLoadedEventEnd || 0),
            fullLoadMs: Math.round(nav?.loadEventEnd || 0),
          });
        }, 500);
      };
      if (document.readyState === 'complete') done();
      else window.addEventListener('load', done, { once: true });
    })
  `);
}

async function run() {
  const chromePath = findChromeBinary();
  let serverChild: ChildProcess | null = null;
  let chromeChild: ChildProcess | null = null;
  const userDataDir = fs.mkdtempSync(`${process.env.TEMP || '/tmp'}/kasma-speed-`);

  if (!process.env.BASE_URL) {
    console.log(`🚀 Booting production server (dist/server.cjs) on ${BASE_URL}...`);
    serverChild = spawn('node', ['dist/server.cjs'], {
      env: { ...process.env, PORT: String(TEST_PORT), NODE_ENV: 'production' },
      stdio: 'pipe',
    });
    await waitForHttp(`${BASE_URL}/api/health`);
  }

  try {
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

    const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.ready();
    await cdp.send('Page.enable');
    await cdp.send('Network.enable');
    await cdp.send('Runtime.enable');

    const rows: any[] = [];

    for (const dev of DEVICES) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: dev.width,
        height: dev.height,
        deviceScaleFactor: dev.dpr,
        mobile: dev.mobile,
      });

      // Cold load (cache disabled)
      await cdp.send('Network.clearBrowserCache');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      const cold = await measureLoad(cdp, BASE_URL);

      // Warm / PWA repeat load (cache enabled)
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
      const warm = await measureLoad(cdp, BASE_URL);

      rows.push({
        device: dev.name,
        viewport: `${dev.width}x${dev.height}`,
        coldFcpMs: cold.fcpMs,
        coldLoadMs: cold.fullLoadMs,
        warmFcpMs: warm.fcpMs,
        warmLoadMs: warm.fullLoadMs,
        under2s: cold.fullLoadMs < 2000 && warm.fullLoadMs < 2000 ? 'PASS (<2s)' : 'SLOW',
      });
    }

    cdp.close();
    console.table(rows);
    const slow = rows.filter((r) => r.under2s !== 'PASS (<2s)');
    console.log(`\n⚡ Production Load Speed Benchmark: ${rows.length - slow.length}/${rows.length} devices loaded under 2,000ms (2s)`);
    process.exit(slow.length > 0 ? 1 : 0);
  } finally {
    if (chromeChild?.pid) {
      if (process.platform === 'win32') spawn('taskkill', ['/PID', String(chromeChild.pid), '/T', '/F'], { stdio: 'ignore' });
      else chromeChild.kill('SIGTERM');
    }
    if (serverChild?.pid) {
      if (process.platform === 'win32') spawn('taskkill', ['/PID', String(serverChild.pid), '/T', '/F'], { stdio: 'ignore' });
      else serverChild.kill('SIGTERM');
    }
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

run().catch((err) => {
  console.error('❌ Load Speed Test Fatal Error:', err);
  process.exit(1);
});
