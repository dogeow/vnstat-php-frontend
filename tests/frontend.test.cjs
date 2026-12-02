const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync, readFileSync, symlinkSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const compiled = mkdtempSync(join(tmpdir(), 'vnstat-tests-'));
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--outDir', compiled, '--module', 'commonjs', '--target', 'ES2020', '--lib', 'ES2020,DOM', '--skipLibCheck', '--jsx', 'react-jsx', '--esModuleInterop', 'true', '--moduleResolution', 'node', 'src/lib/api.ts', 'src/lib/format.ts', 'src/lib/export.ts', 'src/lib/traffic-insights.ts', 'src/lib/dashboard-copy.ts', 'src/components/dashboard/summary-section.tsx', 'src/components/dashboard/insights-section.tsx', 'src/components/dashboard/detail-section.tsx']);
after(() => rmSync(compiled, { recursive: true, force: true }));
symlinkSync(join(process.cwd(), 'node_modules'), join(compiled, 'node_modules'), 'dir');
const format = require(join(compiled, 'lib/format.js'));
const api = require(join(compiled, 'lib/api.js'));
const { buildTrafficCsv } = require(join(compiled, 'lib/export.js'));
const storage = new Map();
global.window = { localStorage: { getItem: (key) => storage.get(key) ?? null }, setTimeout, clearTimeout };
const bootstrap = {
  request: { iface: 'eth0', page: 'h', style: 'light' },
  options: { ifaces: [{ id: 'eth0' }, { id: 'sixxs' }], pages: [{ id: 'h' }, { id: 'd' }], styles: [{ id: 'light' }, { id: 'dark' }] },
  endpoints: { data: '/api/traffic.php' },
  labels: { requestFailed: 'Request failed', requestTimeout: 'Timed out' }
};

test('forced TB formatting terminates and preserves the selected unit', () => {
  const script = `const {formatKbytes} = require(${JSON.stringify(join(compiled, 'lib/format.js'))}); process.stdout.write(formatKbytes(1073741824, 'en', 'TB'));`;
  assert.equal(execFileSync(process.execPath, ['-e', script], { timeout: 3000, encoding: 'utf8' }), '1.00 TB');
});
test('unit boundaries, zero, and invalid preferred units', () => {
  assert.equal(format.formatKbytes(0, 'en', null), '0.00 KB');
  assert.equal(format.formatKbytes(1024, 'en', null), '1.00 MB');
  assert.equal(format.formatKbytes(1048576, 'en', null), '1.00 GB');
  assert.equal(format.formatKbytes(1024, 'en', 'GB'), '0.00 GB');
  assert.equal(format.formatKbytes(1024, 'en', 'invalid'), '1.00 MB');
  assert.equal(format.formatKbytes(Infinity, 'en', null), '0.00 KB');
});
test('language aliases and invalid locales format safely', () => {
  assert.equal(format.resolveLocale('cn'), 'zh-CN');
  assert.equal(format.resolveLocale('br'), 'pt-BR');
  assert.equal(format.resolveLocale('bad_locale'), 'en');
  assert.equal(format.formatAxisKbytes(1024, 'cn', null), '1MB');
});
test('route parsing validates options and preserves explicit theme over storage', () => {
  storage.set('vnstat-theme', 'dark');
  assert.deepEqual(api.parseRoute('?if=unknown&page=unknown', bootstrap), { iface: 'eth0', page: 'h', style: 'dark' });
  assert.deepEqual(api.parseRoute('?if=sixxs&page=d&style=light', bootstrap), { iface: 'sixxs', page: 'd', style: 'light' });
  assert.equal(api.parseRoute('?style=invalid', bootstrap).style, 'light');
  storage.clear();
});
test('route URLs round-trip encoded interface names', () => {
  const route = { iface: 'eth 0&1', page: 'd', style: 'dark' };
  const query = new URLSearchParams(api.buildSearch(route));
  assert.equal(query.get('if'), route.iface);
  assert.equal(query.get('page'), 'd');
});
test('API errors use server messages and never cache traffic', async () => {
  const original = global.fetch;
  global.fetch = async (_, options) => {
    assert.equal(options.cache, 'no-store');
    return new Response(JSON.stringify({ error: 'vnStat unavailable' }), { status: 503 });
  };
  try {
    await assert.rejects(api.fetchAppPayload(bootstrap, bootstrap.request), /vnStat unavailable/);
  } finally { global.fetch = original; }
});
test('malformed records fail before rendering and valid empty data survives', async () => {
  const original = global.fetch;
  const empty = { meta: bootstrap.request, summaryCards: [], chart: { points: [] }, detail: { rows: [] } };
  try {
    for (const body of [
      { ...empty, summaryCards: [{ id: 'day', label: 'Today', rx: 1, tx: 1, total: 2 }] },
      { ...empty, chart: { points: [null] } },
      { ...empty, detail: { rows: [{ ...row('bad', 0, 1, 2), time: 'yesterday' }] } }
    ]) {
      global.fetch = async () => new Response(JSON.stringify(body));
      await assert.rejects(api.fetchAppPayload(bootstrap, bootstrap.request), /Request failed/);
    }
    global.fetch = async () => new Response(JSON.stringify(empty));
    assert.deepEqual(await api.fetchAppPayload(bootstrap, bootstrap.request), empty);
  } finally { global.fetch = original; }
});
test('wrong-route and malformed payloads are rejected', async () => {
  const original = global.fetch;
  try {
    for (const body of [{ meta: { iface: 'sixxs', page: 'h' } }, {}]) {
      global.fetch = async () => new Response(JSON.stringify(body));
      await assert.rejects(api.fetchAppPayload(bootstrap, bootstrap.request), /Request failed/);
    }
    global.fetch = async () => new Response('<html>PHP error</html>');
    await assert.rejects(api.fetchAppPayload(bootstrap, bootstrap.request), /Request failed/);
  } finally { global.fetch = original; }
});
test('request timeout aborts the request with a recoverable error', async () => {
  const original = global.fetch;
  window.setTimeout = (fn) => setTimeout(fn, 5);
  global.fetch = async (_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  });
  try { await assert.rejects(api.fetchJson('/api', bootstrap.labels), /Timed out/); }
  finally { global.fetch = original; window.setTimeout = setTimeout; }
});
test('caller cancellation aborts pending requests', async () => {
  const original = global.fetch;
  const controller = new AbortController();
  global.fetch = async (_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  });
  try {
    const request = api.fetchJson('/api', bootstrap.labels, controller.signal);
    controller.abort();
    await assert.rejects(request, { name: 'AbortError' });
  } finally { global.fetch = original; }
});
test('CSV exports exact counters, escaped cells, and spreadsheet-safe labels', () => {
  const csv = buildTrafficCsv([{ label: '=SUM(1,2)"', rx: 1024.5, tx: 2, total: 1026.5 }], { period: '时间', in: '流入', out: '流出', total: '总流量' });
  assert.ok(csv.startsWith('\uFEFF"时间","流入 (KB)"'));
  assert.ok(csv.includes('"\'=SUM(1,2)""","1024.5","2","1026.5"'));
});

const { summarizeTraffic } = require(join(compiled, 'lib/traffic-insights.js'));
const { dashboardCopy } = require(join(compiled, 'lib/dashboard-copy.js'));
const row = (id, time, rx, tx) => ({ id, label: id, shortLabel: id, time, rx, tx, total: rx + tx, formatted: { rx: `${rx} KB`, tx: `${tx} KB`, total: `${rx + tx} KB` } });

test('chart overview aggregates only supplied observations and never mutates order', () => {
  const points = [row('older', 1, 120, 30), row('newer', 2, 80, 70)];
  const result = summarizeTraffic(points);
  assert.equal(result.rx, 200);
  assert.equal(result.tx, 100);
  assert.equal(result.total, 300);
  assert.equal(result.count, 2);
  assert.equal(result.rxShare, 200 / 300 * 100);
  assert.equal(result.peak.id, 'older');
  assert.deepEqual(points.map((item) => item.id), ['older', 'newer']);
});
test('missing, invalid and zero traffic remain distinct in derived metrics', () => {
  assert.equal(summarizeTraffic([]), null);
  assert.equal(summarizeTraffic([row('bad', 1, NaN, 1)]), null);
  assert.equal(summarizeTraffic([row('bad', 1, -1, 1)]), null);
  assert.equal(summarizeTraffic([row('bad', 1, Number.MAX_VALUE, Number.MAX_VALUE)]), null);
  const zero = summarizeTraffic([row('zero', 1, 0, 0)]);
  assert.equal(zero.total, 0);
  assert.equal(zero.rxShare, null);
  assert.equal(zero.count, 1);
});
test('new dashboard copy supports configured Chinese aliases and English fallback', () => {
  assert.equal(dashboardCopy('cn').shownTotal, '图中记录合计');
  assert.equal(dashboardCopy('zh-CN').shownPeak, '图中最高流量');
  assert.equal(dashboardCopy('en').shownTotal, 'Total shown');
});

const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { SummarySection } = require(join(compiled, 'components/dashboard/summary-section.js'));
const { InsightsSection } = require(join(compiled, 'components/dashboard/insights-section.js'));
const { DetailSection } = require(join(compiled, 'components/dashboard/detail-section.js'));
const uiBootstrap = { ...bootstrap, language: 'cn', byteNotation: null, labels: { ...bootstrap.labels, summaryTitle: '汇总', in: '流入', out: '流出', total: '总量', records: '条记录', sortBy: '排序', newestFirst: '最新', oldestFirst: '最早', largestFirst: '流量最高', exportCsv: '导出 CSV', period: '时间' } };
const payload = { meta: { iface: 'eth0', page: 'd' }, chart: { points: [row('older', 1, 100, 50), row('newer', 2, 200, 30)] }, detail: { kind: 'daily', title: '每天流量', rows: [row('older', 1, 100, 50), row('newer', 2, 200, 30)] } };

test('summary and insights render honest counters, directional labels and a scope disclaimer', () => {
  const summary = renderToStaticMarkup(createElement(SummarySection, { bootstrap: uiBootstrap, cards: [{ ...row('total', 1, 0, 0), label: '全部时间' }] }));
  assert.match(summary, /summary-card-total/);
  assert.match(summary, /流入/);
  assert.match(summary, /流出/);
  const insight = renderToStaticMarkup(createElement(InsightsSection, { bootstrap: uiBootstrap, payload }));
  assert.match(insight, /图中记录合计/);
  assert.match(insight, /380.00 KB/);
  assert.match(insight, /不代表全部历史流量/);
  assert.equal(renderToStaticMarkup(createElement(InsightsSection, { bootstrap: uiBootstrap, payload: { ...payload, chart: { points: [] } } })), '');
});
test('detail table retains semantic headers, latest-first order and discoverable export', () => {
  const html = renderToStaticMarkup(createElement(DetailSection, { bootstrap: uiBootstrap, payload }));
  assert.match(html, /scope="col"/);
  assert.match(html, /scope="row"/);
  assert.match(html, /role="region"/);
  assert.match(html, /tabindex="0"/);
  assert.match(html, />导出 CSV<\/span>/);
  assert.ok(html.indexOf('>newer<') < html.indexOf('>older<'));
});
function luminance(hex) {
  const [r, g, b] = hex.match(/[a-f0-9]{2}/gi).map((part) => parseInt(part, 16) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
test('light and dark small-text theme colors have AA contrast', () => {
  for (const theme of ['light', 'dark']) {
    const css = readFileSync(`themes/${theme}/style.css`, 'utf8');
    const tokens = Object.fromEntries([...css.matchAll(/--([a-z-]+): (#[a-f0-9]{6});/g)].map((match) => [match[1], match[2]]));
    for (const foreground of ['text', 'muted', 'rx', 'tx', 'accent-strong']) {
      for (const background of ['surface-strong', 'surface-soft', 'bg']) {
        const [high, low] = [luminance(tokens[foreground]), luminance(tokens[background])].sort((a, b) => b - a);
        assert.ok((high + 0.05) / (low + 0.05) >= 4.5, `${theme}: ${foreground}/${background}`);
      }
    }
  }
});
test('responsive UI keeps cards and charts constrained without hiding directional names from assistive technology', () => {
  const css = readFileSync('src/index.css', 'utf8');
  assert.match(css, /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 639px\)/);
  assert.match(css, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.chart-layout \{ grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /\.summary-direction-label \{[^}]*clip-path: inset\(50%\)/);
  assert.doesNotMatch(css, /\.summary-direction-label \{ display: none/);
});
