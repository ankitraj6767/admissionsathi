import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const publicChecks = [
    ['/', 'Admission Sathi'],
    ['/colleges', 'Colleges'],
    ['/search', 'Search'],
    ['/admission-planner', 'Admission planner'],
    ['/college-match', 'College match'],
    ['/compare-programmes', 'Compare exact programmes', true],
    ['/josaa-cutoffs', 'JoSAA'],
    ['/josaa-iiit-gfti-historical-ranks', 'IIIT and GFTI'],
    ['/josaa-nit-historical-ranks', 'NIT historical engineering ranks'],
    ['/admission-calendar', 'Admission calendar'],
    ['/education-funding', 'Funding'],
    ['/college-decision', 'College choice worksheet'],
    ['/official-exam-catalogue', 'issuer'],
    ['/official-exam-catalogue/karnataka-ugcet', 'Official source preview', true],
    ['/official-exam-catalogue/cg-pet', 'Official source preview', true],
    ['/official-exam-calendar', 'Exam source calendar'],
    ['/official-exam-resources', 'Official'],
    ['/career-explorer', 'Career explorer'],
    ['/scholarship-finder', 'Scholarship'],
    ['/counselling-authorities', 'Counselling'],
    ['/institution-verification', 'Verification'],
    ['/cat-minimum-percentile-criteria', 'IIM'],
    ['/jee-main-historical-rank-match', 'JoSAA'],
    ['/clat-historical-ranks', 'CLAT'],
    ['/clat-pg-historical-ranks', 'LL.M.'],
    ['/neet-ug-score-evidence', 'NTA'],
    ['/neet-ug-mcc-historical-ranks', 'MCC'],
    ['/neet-pg-mcc-historical-ranks', 'MCC'],
    ['/du-cuet-historical-scores', 'University of Delhi'],
    ['/official-distance-programme-prospectus', 'Official programme'],
    ['/rank-evidence', 'JEE Advanced'],
    ['/predictors/jee-advanced-college-predictor', 'JEE Advanced admission guidance'],
    ['/official-institution-catalogue', 'Explore official higher-education listings'],
    ['/official-online-distance-programmes', 'UGC-DEB'],
    ['/official-medical-pg-programmes', 'NMC'],
    ['/official-technical-course-nomenclature', 'AICTE Handbook'],
    ['/neet-historical-ranks', 'MCC'],
    ['/maharashtra-cap-cutoffs', 'Maharashtra'],
    ['/maharashtra-health-historical-cutoffs', 'Maharashtra medical and AYUSH historical admission ranges'],
    ['/wbjee-historical-ranks', 'WBJEE'],
    ['/institution-admission-notices', 'Institution'],
    ['/mba-admission-policies', 'MBA'],
    ['/law-admission-policies', 'Law'],
    ['/medical-admission-routes', 'Medical and dental'],
    ['/teacher-pharmacy-admission-routes', 'Teacher education'],
    ['/design-agriculture-admission-routes', 'Design'],
    ['/telangana-eapcet-cutoffs', 'Telangana'],
    ['/gujarat-acpc-cutoffs', 'Gujarat'],
    ['/tnea-vocational-cutoffs', 'Vocational'],
    ['/karnataka-pgcet-historical-ranks', 'Karnataka PGCET MBA'],
    ['/karnataka-kcet-cutoffs', 'Karnataka'],
    ['/kerala-keam-cutoffs', 'Kerala'],
    ['/kerala-architecture-historical-ranks', 'Kerala architecture last ranks'],
    ['/kerala-pharmacy-historical-ranks', 'Kerala B.Pharm last ranks'],
    ['/jenpas-ug-historical-ranks', 'JENPAS UG nursing and allied health ranks'],
    ['/jeca-mca-historical-ranks', 'JECA MCA historical ranks'],
    ['/wbjee-pharmacy-historical-ranks', 'WBJEE Pharmacy historical ranks'],
    ['/anm-gnm-historical-ranks', 'ANM/GNM historical nursing ranks'],
    ['/jemscn-historical-ranks', 'JEMScN MSc nursing historical ranks'],
    ['/jelet-lateral-entry-historical-ranks', 'JELET lateral-entry historical ranks'],
    ['/tamil-nadu-mba-historical-ranks', 'Tamil Nadu MBA historical rank cutoffs'],
    ['/tamil-nadu-mca-historical-ranks', 'Tamil Nadu MCA historical rank cutoffs'],
    ['/tamil-nadu-mca-historical-marks', 'Tamil Nadu MCA historical TANCET mark cutoffs'],
    ['/maharashtra-ug-management-historical-merit', 'Maharashtra undergraduate management merit cutoffs'],
    ['/maharashtra-bca-historical-merit', 'Maharashtra BCA and integrated MCA merit cutoffs'],
    ['/maharashtra-ug-management-state-historical-merit', 'Maharashtra management State-seat merit cutoffs'],
    ['/maharashtra-bca-state-historical-merit', 'Maharashtra BCA/integrated MCA State-seat merit cutoffs'],
    ['/kerala-ayush-allied-historical-ranks', 'Kerala AYUSH and allied last ranks'],
    ['/kerala-medical-historical-ranks', 'Kerala medical and dental last ranks'],
    ['/kerala-pg-medical-historical-ranks', 'Kerala PG medical last ranks'],
    ['/kerala-pg-dental-historical-ranks', 'Kerala PG dental last ranks'],
    ['/kerala-llm-historical-ranks', 'Kerala LL.M last ranks'],
    ['/kerala-pg-nursing-historical-ranks', 'Kerala PG nursing last ranks'],
    ['/odisha-ojee-cutoffs', 'Odisha'],
    ['/bihar-ugeac-cutoffs', 'Bihar'],
    ['/mp-dte-cutoffs', 'Madhya Pradesh'],
    ['/ap-eapcet-cutoffs', 'Andhra Pradesh'],
    ['/chhattisgarh-dte-cutoffs', 'Chhattisgarh'],
    ['/punjab-ptu-cutoffs', 'Punjab'],
    ['/haryana-hstes-cutoffs', 'Haryana'],
    ['/himachal-hpcet-cutoffs', 'Himachal'],
    ['/ipu-mba-historical-ranks', 'GGSIPU MBA'],
    ['/ipu-btech-historical-ranks', 'GGSIPU B.Tech'],
    ['/jac-delhi-cutoffs', 'Delhi'],
    ['/nift-ug-historical-ranks', 'NIFT'],
    ['/nift-pg-historical-ranks', 'NIFT postgraduate'],
    ['/uceed-bdes-historical-ranks', 'UCEED'],
    ['/ccmt-gate-historical-scores', 'CCMT'],
    ['/ccmn-jam-historical-results', 'CCMN'],
    ['/historical-admission-ranks', 'Historical admission ranks'],
    ['/verify-email', 'Verify account email', true],
    ['/reset-password', 'password', true],
    ['/newsletter/confirm', 'subscription', true],
    ['/newsletter/unsubscribe', 'unsubscribe', true],
];
const protectedChecks = ['/dashboard', '/dashboard/application-readiness', '/admin', '/admin/catalogue-quality/freshness', '/admin/audit-logs/editorial', '/admin/follow-ups', '/admin/integrations/readiness', '/admin/catalogue-quality/coverage', '/admin/programmes/coverage','/admin/programmes/coverage/nmc-pg','/admin/catalogue-quality/evidence-requests','/admin/catalogue-quality/ugc-intake','/admin/catalogue-quality/ugc-deb-programmes','/admin/exams/source-review'];

export function parsePublicOrigin(value) {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.username || u.password || u.port || u.pathname !== '/' || u.search || u.hash) {
        throw new Error('Expected an explicit HTTPS deployment origin, without credentials, path, port or query.');
    }
    return u.origin;
}

export function isLoginRedirect(origin, location) {
    if (!location) return false;
    try {
        const u = new URL(location, origin);
        return u.origin === origin && u.pathname === '/login';
    } catch { return false; }
}

/** A small sequential public-only deployment smoke check, not a load test. */
export async function smokePublicRoutes(originInput, request = fetch) {
    const origin = parsePublicOrigin(originInput);
    const result = [];
    async function inspect(path, marker, protectedRoute = false, requireNoindex = false) {
        const started = performance.now();
        try {
            const response = await request(new URL(path, origin), {
                method: 'GET', redirect: 'manual', headers: { Accept: 'text/html' },
                signal: AbortSignal.timeout(30_000),
            });
            const ttfb = Math.round(performance.now() - started);
            if (protectedRoute) {
                const passed = [301,302,303,307,308].includes(response.status)
                    && isLoginRedirect(origin, response.headers.get('location'));
                // Never read data bodies from authenticated/protected routes.
                await response.body?.cancel();
                return { path, status: response.status, ttfbMs: ttfb, passed, check: 'same-origin login redirect' };
            }
            if (response.status !== 200) {
                await response.body?.cancel();
                return { path, status: response.status, ttfbMs: ttfb, passed: false, check: 'HTTP 200 and expected public page' };
            }
            const contentType = response.headers.get('content-type') ?? '';
            const content = contentType.includes('text/html') ? await response.text() : '';
            if (!content) await response.body?.cancel();
            const noindex = /<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*\bnoindex\b[^"']*["']/i.test(content);
            const passed = content.toLowerCase().includes(marker.toLowerCase())
                && !content.includes('Demonstration data — figures shown are illustrative samples for development')
                && (!requireNoindex || noindex);
            return { path, status: response.status, ttfbMs: ttfb, totalMs: Math.round(performance.now()-started), passed, check: requireNoindex ? 'expected utility page content and noindex' : 'expected public content; no canonical demo marker' };
        } catch {
            return {path, passed:false, check: 'request failed or timed out'};
        }
    }
    for(const [path,marker,noindex] of publicChecks) result.push(await inspect(path,marker,false,noindex));
    for(const path of protectedChecks) result.push(await inspect(path,'',true));
    return result;
}
async function main() {
    if(process.argv.length!==3)throw new Error('Usage: node scripts/smoke-public-routes.mjs https://YOUR_DEPLOYMENT_DOMAIN');
    const results=await smokePublicRoutes(process.argv[2]);
    console.log(JSON.stringify({checkedAt:new Date().toISOString(),passed:results.every(row=>row.passed),results},null,2));
    if(results.some(row=>!row.passed))process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) main().catch(error=>{
    console.error(error instanceof Error?error.message:'Smoke check failed');
    process.exitCode=1;
});
