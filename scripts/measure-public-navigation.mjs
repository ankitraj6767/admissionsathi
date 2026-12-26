/**
 * Sequential, anonymous browser measurement. This is not a load test or a
 * guarantee of production user latency. External requests and analytics are
 * blocked so repeated synthetic visits do not pollute attribution/analytics.
 */
import { pathToFileURL } from 'node:url';
const routes = ['/colleges', '/courses', '/exams', '/admission-planner'];

export function parseBenchmarkOptions(args) {
    const allowed = new Set(['--origin','--trials','--dwell-ms','--proxy-from-env','--test-proxy-certificate']);
    const values = new Map();
    for (let i = 0; i < args.length; i++) {
        const key = args[i];
        if (!allowed.has(key) || values.has(key)) throw new Error('Unknown or duplicate option: ' + key);
        if (key === '--proxy-from-env' || key === '--test-proxy-certificate') values.set(key, true);
        else {
            const value = args[++i];
            if (!value || value.startsWith('--')) throw new Error('Missing value for ' + key);
            values.set(key, value);
        }
    }
    const url = new URL(String(values.get('--origin') ?? ''));
    const loopback = ['127.0.0.1','localhost','[::1]'].includes(url.hostname);
    if ((!loopback && url.protocol !== 'https:') || (loopback && !['http:','https:'].includes(url.protocol))
        || url.username || url.password || url.pathname !== '/' || url.search || url.hash
        || (!loopback && url.port)) throw new Error('Provide an explicit HTTPS origin or loopback test server, without credentials.');
    const trials = Number(values.get('--trials') ?? 3);
    const dwell = Number(values.get('--dwell-ms') ?? 1200);
    if (!Number.isInteger(trials) || trials < 1 || trials > 5) throw new Error('Trial count must be 1–5.');
    if (!Number.isInteger(dwell) || dwell < 0 || dwell > 5000) throw new Error('Dwell must be 0–5000ms.');
    const useProxy = values.has('--proxy-from-env');
    const proxyCertificate = values.has('--test-proxy-certificate');
    if (proxyCertificate && (!useProxy || loopback)) throw new Error('Test proxy certificate option requires a public HTTPS synthetic proxy test.');
    return { origin: url.origin, trials, dwell, useProxy, proxyCertificate };
}
export function median(values) {
    if (!values.length) return null;
    const ordered = [...values].sort((a,b)=>a-b), middle = Math.floor(ordered.length/2);
    return ordered.length % 2 === 1 ? ordered[middle] : (ordered[middle-1]+ordered[middle])/2;
}

async function measure(options) {
    const { chromium } = await import('playwright');
    const proxy = options.useProxy ? (() => {
        const p = new URL(process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '');
        return { server: p.protocol + '//' + p.host, ...(p.username ? { username: decodeURIComponent(p.username), password: decodeURIComponent(p.password) } : {}) };
    })() : undefined;
    const browser = await chromium.launch({
        headless: true, ...(proxy ? {proxy} : {}), ...(process.env.NAV_BROWSER_EXECUTABLE ? { executablePath: process.env.NAV_BROWSER_EXECUTABLE } : {}),
        args:['--disable-dev-shm-usage'],
    });
    const results = [];
    try {
        for (const route of routes) {
            for (let trial = 1; trial <= options.trials; trial++) {
                const page = await browser.newPage({ viewport:{width:1440,height:900}, serviceWorkers:'block', ignoreHTTPSErrors:options.proxyCertificate });
                try {
                    await page.route('**/*', request => {
                        const u = new URL(request.request().url());
                        return u.origin === options.origin && u.pathname !== '/api/analytics/collect' ? request.continue() : request.abort();
                    });
                    const resp = await page.goto(options.origin, { waitUntil:'domcontentloaded', timeout:40000 });
                    if (!resp?.ok()) throw new Error('Homepage HTTP failed.');
                    const heading = page.locator('main h1').first();
                    const original = await heading.innerText({timeout:20000});
                    const link = page.locator('main a[href="' + route + '"]').first();
                    await link.scrollIntoViewIfNeeded({timeout:20000});
                    await link.hover({timeout:20000});
                    let activated = false, prefetch = 0, after = 0;
                    page.on('response', response=> {
                        const url = new URL(response.url());
                        if (url.pathname !== route || (!url.searchParams.has('_rsc') && response.request().headers().rsc !== '1')) return;
                        if (activated) after++; else prefetch++;
                    });
                    if (options.dwell) await page.waitForTimeout(options.dwell);
                    const start = performance.now(); activated = true;
                    await link.click({timeout:20000});
                    await page.waitForURL(url=>url.origin===options.origin&&url.pathname===route,{timeout:25000});
                    await page.waitForFunction(previous=>{
                        const h=document.querySelector('main h1');
                        return h && h.getBoundingClientRect().height>0 && h.textContent.trim()!==previous.trim();
                    },original,{timeout:25000});
                    const elapsedMs = Math.round(performance.now()-start);
                    const result = {route,trial,elapsedMs,prefetchResponses:prefetch,afterClickResponses:after,passed:true};
                    results.push(result);console.log(JSON.stringify(result));
                } catch (error) {
                    const result = {route,trial,passed:false,error:String(error?.message??error).split('\n')[0].slice(0,240)};
                    results.push(result);console.log(JSON.stringify(result));
                } finally { await page.close(); }
            }
        }
    } finally { await browser.close(); }
    const summary = routes.map(route => {
        const rows = results.filter(row=>row.route===route);
        return {route,passing:rows.filter(row=>row.passed).length,medianMs:median(rows.filter(row=>row.passed).map(row=>row.elapsedMs))};
    });
    console.log(JSON.stringify({metric:'click-to-visible-destination-heading',thirdPartyAndAnalytics:'blocked',origin:options.origin,dwellMs:options.dwell,summary}));
    return results.every(row=>row.passed);
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
    try { if (!await measure(parseBenchmarkOptions(process.argv.slice(2)))) process.exitCode=1; }
    catch(error){console.error(error instanceof Error ? error.message : 'Navigation benchmark failed.');process.exitCode=1;}
}
