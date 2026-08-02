const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const HEADLESS = process.env.MK_HEADLESS === '1';
const DATA_DIR = path.join(__dirname, 'data');
const SESSION_DIR = path.join(__dirname, '.session');
const CAPTURE_FILE = path.join(DATA_DIR, 'captured.jsonl');

const API_BASE = 'https://maganghub.kemnaker.go.id/be/v1/api';
const API_STATUS_LABELS = { 1: 'Terdaftar', 2: 'Diterima', 3: 'Tidak Diterima', 4: 'Diterima di Perusahaan Lain', 5: 'Dibatalkan' };

const MAGANGHUB_BERANDA =
  'https://maganghub.kemnaker.go.id/magang-nasional/dasbor/peserta/beranda';
const SIAPKERJA_HOME = 'https://siapkerja.kemnaker.go.id/';
const MAGER_URL = 'https://skillhub.kemnaker.go.id/magang';
const TARGET_HOSTS = /api\.kemnaker\.go\.id|maganghub\.kemnaker\.go\.id|siapkerja\.kemnaker\.go\.id|account\.kemnaker\.go\.id/i;
const MAX_BODY = 2 * 1024 * 1024;
const MAX_HTML = 500_000;
const MAX_CAPTURED = 2000;
const STATUS_TEXT_RE =
  /(Lamaran Diterima|Lamaran Ditolak|Lolos Seleksi|Tidak Lolos|Diterima|Ditolak|Dalam Seleksi|Menunggu Verifikasi|Seleksi Berkas|Seleksi Wawancara|Dibatalkan|accepted|submitted|canceled|rejected|invited)/gi;
const KNOWN_STATUS = new Set(
  ['pending', 'accepted', 'invited', 'canceled', 'rejected', 'submitted', 'verified', 'registered', 'in_review', 'approved', 'disbursed']
);
const STATUS_SELECTION_LABELS = { 1: 'Terdaftar', 2: 'Diterima', 3: 'Tidak Diterima', 4: 'Diterima di Perusahaan Lain', 5: 'Dibatalkan' };

let context = null;
let captured = [];
let nextId = 1;

function saveCapture() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(CAPTURE_FILE, captured.map((c) => JSON.stringify(c)).join('\n'), 'utf8');
  } catch {}
}

function pushCapture(entry) {
  entry.id = nextId++;
  captured.unshift(entry);
  if (captured.length > MAX_CAPTURED) captured.length = MAX_CAPTURED;
  saveCapture();
}

async function launch() {
  if (context) return context;
  fs.mkdirSync(SESSION_DIR, { recursive: true });
  const attempts = [
    { channel: 'msedge', label: 'Microsoft Edge' },
    { channel: 'chrome', label: 'Google Chrome' },
    { channel: null, label: 'Chromium (playwright)' },
  ];
  let lastErr = null;
  for (const a of attempts) {
    try {
      const opts = { headless: HEADLESS, viewport: null, args: ['--start-maximized'] };
      if (a.channel) opts.channel = a.channel;
      const ctx = await chromium.launchPersistentContext(SESSION_DIR, opts);
      context = ctx;
      attachCapture(ctx);
      return ctx;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Tidak bisa buka browser.');
}

function attachCapture(ctx) {
  ctx.on('page', (page) => {
    page.on('response', async (resp) => {
      const url = resp.url();
      if (!TARGET_HOSTS.test(url)) return;
      const contentType = resp.headers()['content-type'] || '';
      const entry = {
        time: new Date().toISOString(),
        url,
        status: resp.status(),
        type: contentType.split(';')[0],
      };
      if (!/(json|html|text\/x-component)/.test(contentType)) return;
      try {
        const text = await resp.text();
        if (contentType.includes('json')) {
          if (text.length <= MAX_BODY) {
            try { entry.body = JSON.parse(text); } catch { entry.text = text.slice(0, MAX_BODY); }
          }
        } else if (contentType.includes('x-component')) {
          if (text.length <= MAX_HTML) entry.text = text;
        } else if (url.startsWith('http')) {
          if (text.length <= MAX_HTML) entry.html = text;
        }
      } catch {}
      pushCapture(entry);
    });
  });
}

function findStatusHits() {
  const hits = [];
  for (const c of captured) {
    if (c.body !== undefined) {
      scanObject(c.body, '', (pathStr, value) => {
        if (typeof value === 'string' && value.length > 0 && value.length <= 80) {
          hits.push({ id: c.id, time: c.time, url: c.url, path: pathStr, value });
        }
      });
    }
  }
  return hits;
}

function scanObject(obj, pathStr, emit) {
  if (obj === null || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => scanObject(v, `${pathStr}[${i}]`, emit));
    return;
  }
  for (const [k, v] of Object.entries(obj)) {
    const p = pathStr ? `${pathStr}.${k}` : k;
    if (typeof v === 'string') {
      if (/status|hasil/i.test(k)) emit(p, v);
      else if (KNOWN_STATUS.has(v.trim().toLowerCase())) emit(p, v);
    } else if (/id_status_seleksi/.test(k) && STATUS_SELECTION_LABELS[v] !== undefined) {
      emit(p, STATUS_SELECTION_LABELS[v] + ' (id_status_seleksi=' + v + ')');
    }
    scanObject(v, p, emit);
  }
}

function findTextHits() {
  const hits = [];
  for (const c of captured) {
    const src = c.html !== undefined ? c.html : c.text;
    if (!src) continue;
    const matches = [];
    let m;
    STATUS_TEXT_RE.lastIndex = 0;
    while ((m = STATUS_TEXT_RE.exec(src)) !== null && matches.length < 5) {
      const start = Math.max(0, m.index - 90);
      matches.push(m[0] + ' … ' + src.slice(start, m.index + m[0].length + 90).replace(/\s+/g, ' '));
    }
    if (matches.length) hits.push({ id: c.id, time: c.time, url: c.url, matches });
  }
  return hits;
}

async function getAccessToken() {
  if (!context) return null;
  try {
    const cookies = await context.cookies();
    const c = cookies.find((x) => x.name === 'accessToken' && x.value);
    return c ? c.value : null;
  } catch {
    return null;
  }
}

async function fetchDirectStatus() {
  const token = await getAccessToken();
  if (!token) return { loggedIn: false, error: 'Belum ada token. Klik "Login Langsung (API)" dulu.' };
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' };
  const [ppRes, selRes, meRes] = await Promise.all([
    fetch(API_BASE + '/my-program-participants', { headers }),
    fetch(API_BASE + '/list/status-selection', { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' } }),
    fetch(API_BASE + '/users/me', { headers }),
  ]);
  const ppJ = await ppRes.json();
  const selJ = await selRes.json();
  let me = null;
  try {
    const meJ = await meRes.json();
    if (meJ.data && meJ.data[0]) me = { nama: meJ.data[0].nama, email: meJ.data[0].email, telepon: meJ.data[0].telepon };
  } catch {}
  const labelMap = {};
  for (const s of selJ.data || []) labelMap[s.id_status_seleksi] = s.nama_status_seleksi;
  const items = (ppJ.data || []).map((x) => ({
    idPeserta: x.id_peserta,
    posisi: x.program_posisi && (x.program_posisi.posisi || x.program_posisi.nama_posisi),
    perusahaan: x.perusahaan && x.perusahaan.nama_perusahaan,
    logo: x.perusahaan && x.perusahaan.logo,
    tanggalDaftar: x.tanggal_daftar,
    idStatusSeleksi: x.id_status_seleksi,
    status: labelMap[x.id_status_seleksi] || API_STATUS_LABELS[x.id_status_seleksi] || String(x.id_status_seleksi),
  }));
  return { loggedIn: true, user: me, items };
}

async function openPage(url) {
  const ctx = await launch();
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  return page;
}

function latestPage() {
  if (!context) return null;
  const pages = context.pages();
  return pages.length ? pages[pages.length - 1] : null;
}

async function refreshDashboard() {
  const page = latestPage();
  if (page) {
    await page.goto(MAGANGHUB_BERANDA, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
    return { ok: true, reused: true };
  }
  await openPage(MAGANGHUB_BERANDA);
  return { ok: true, reused: false };
}

async function closeBrowser() {
  if (!context) return;
  try { await context.close(); } catch {}
  context = null;
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
    const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(html);
  }

  if (req.method === 'GET' && pathname === '/api/state') {
    return json(res, 200, {
      browserOpen: !!context,
      pageCount: context ? context.pages().length : 0,
      capturedCount: captured.length,
      headless: HEADLESS,
    });
  }

  if (req.method === 'GET' && pathname === '/api/captured') {
    return json(res, 200, captured.map((c) => ({
      id: c.id, time: c.time, url: c.url, status: c.status, type: c.type,
      body: c.body, text: c.text, html: c.html !== undefined ? `${c.html.length} chars` : undefined,
    })));
  }

  if (req.method === 'GET' && pathname === '/api/status') {
    const statusHits = findStatusHits();
    const textHits = findTextHits();
    return json(res, 200, { statusHits, textHits, generatedAt: new Date().toISOString() });
  }

  if (req.method === 'POST' && pathname === '/api/direct-login') {
    try {
      const ctx = await launch();
      const page = await ctx.newPage();
      await page.goto('https://app.maganghub.kemnaker.go.id/login', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      return json(res, 200, { ok: true, pageUrl: page.url() });
    } catch (e) {
      return json(res, 500, { ok: false, error: e.message });
    }
  }

  if (req.method === 'GET' && pathname === '/api/direct-status') {
    try {
      const r = await fetchDirectStatus();
      return json(res, 200, r);
    } catch (e) {
      return json(res, 500, { ok: false, error: e.message });
    }
  }

  if (req.method === 'POST' && pathname === '/api/login') {
    try {
      const page = await openPage(MAGANGHUB_BERANDA);
      return json(res, 200, { ok: true, pageUrl: page.url() });
    } catch (e) {
      return json(res, 500, { ok: false, error: e.message });
    }
  }

  if (req.method === 'POST' && pathname === '/api/open') {
    const body = await readBody(req);
    try {
      const page = await openPage(body.url || SIAPKERJA_HOME);
      return json(res, 200, { ok: true, pageUrl: page.url() });
    } catch (e) {
      return json(res, 500, { ok: false, error: e.message });
    }
  }

  if (req.method === 'POST' && pathname === '/api/refresh') {
    try {
      const r = await refreshDashboard();
      return json(res, 200, { ok: true, ...r });
    } catch (e) {
      return json(res, 500, { ok: false, error: e.message });
    }
  }

  if (req.method === 'POST' && pathname === '/api/clear') {
    captured = [];
    saveCapture();
    return json(res, 200, { ok: true });
  }

  if (req.method === 'POST' && pathname === '/api/close') {
    await closeBrowser();
    return json(res, 200, { ok: true });
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, HOST, () => {
  console.log(`Magang Lokal jalan di http://${HOST}:${PORT}`);
  console.log('Data keluar masuk cuma ke situs resmi Kemnaker. Sesi disimpan lokal di .session/');
});

process.on('SIGINT', async () => {
  await closeBrowser();
  process.exit(0);
});

module.exports = { launch, closeBrowser, refreshDashboard, openPage, captured, findStatusHits, findTextHits };
