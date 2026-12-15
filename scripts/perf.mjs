/* Mesures de chargement (Edge, build de production) : poids transféré, FCP, LCP, CLS, TBT approché, requêtes. */
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://127.0.0.1:3200';
const state = JSON.parse(readFileSync('.local/auth/camille.json', 'utf8'));
const routes = [['/', false], ['/tarifs', false], ['/connexion', false], ['/tableau-de-bord', true], ['/createur', true], ['/documents', true], ['/candidatures', true], ['/modeles', true]];
const b = await chromium.launch({ channel: 'msedge' });
for (const [mobile, vp] of [[false, { width: 1440, height: 900 }], [true, { width: 390, height: 844 }]]) {
  console.log(`\n${mobile ? 'MOBILE (processeur ralenti ×4, 4G)' : 'ORDINATEUR'}`);
  for (const [route, auth] of routes) {
    const ctx = await b.newContext({ viewport: vp, storageState: auth ? state : undefined });
    await ctx.addCookies([{ name: 'smartcv_consent', value: 'x', url: base }]).catch(() => {});
    const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
    if (mobile) { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); }
    let bytes = 0, reqs = 0; await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => { reqs++; bytes += e.encodedDataLength; });
    await p.addInitScript(() => { window.__m = { lcp: 0, cls: 0, tbt: 0 }; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.tbt += Math.max(0, e.duration - 50); }).observe({ type: 'longtask', buffered: true }); });
    await p.goto(base + route, { waitUntil: 'load' }); await p.waitForTimeout(2500);
    const m = await p.evaluate(() => ({ ...window.__m, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0, ttfb: performance.getEntriesByType('navigation')[0].responseStart }));
    console.log(route.padEnd(18), `TTFB ${m.ttfb.toFixed(0).padStart(4)} ms  FCP ${m.fcp.toFixed(0).padStart(5)}  LCP ${m.lcp.toFixed(0).padStart(5)}  CLS ${m.cls.toFixed(3)}  TBT ${m.tbt.toFixed(0).padStart(4)} ms  ${String(reqs).padStart(3)} req  ${(bytes / 1024).toFixed(0).padStart(5)} Ko`);
    await ctx.close();
  }
}
await b.close();
