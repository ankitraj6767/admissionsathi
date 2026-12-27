import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePublicOrigin, isLoginRedirect, smokePublicRoutes } from './smoke-public-routes.mjs';

test('accepts only explicit HTTPS origin without embedded credentials or path', () => {
    assert.equal(parsePublicOrigin('https://example.invalid/'),'https://example.invalid');
    for(const bad of ['http://example.invalid','https://user:pass@example.invalid','https://example.invalid/path','https://example.invalid/?q=x','https://example.invalid:444']) assert.throws(()=>parsePublicOrigin(bad));
});
test('protected redirect must remain on same origin and expected login page', () => {
    assert.equal(isLoginRedirect('https://example.invalid','/login?callbackUrl=%2Fdashboard'),true);
    assert.equal(isLoginRedirect('https://example.invalid','https://other.invalid/login'),false);
    assert.equal(isLoginRedirect('https://example.invalid','/dashboard'),false);
});
test('checks public HTML markers and never reads response data for protected routes', async () => {
    let secretBodyRead=false;
    const requests=[];
    const allMarkers='Official source preview Compare exact programmes NTA NMC LL.M. issuer IIM CLAT University of Delhi Official programme JEE Advanced Explore official higher-education listings UGC-DEB AICTE Handbook Admission Sathi Colleges Search Admission planner College match JoSAA Admission calendar Funding College choice worksheet Official Career explorer Scholarship Counselling Verification MCC Maharashtra WBJEE Institution MBA Law Medical and dental Teacher education Design Telangana Gujarat Vocational Karnataka Kerala Odisha Bihar Madhya Pradesh Andhra Pradesh Chhattisgarh Punjab Haryana Himachal Delhi NIFT UCEED CCMT CCMN Historical admission ranks NIT historical engineering ranks IIIT and GFTI NIFT postgraduate Kerala medical and dental last ranks Kerala PG medical last ranks Kerala PG dental last ranks Kerala LL.M last ranks Kerala PG nursing last ranks Kerala AYUSH and allied last ranks Kerala architecture last ranks Kerala B.Pharm last ranks JENPAS UG nursing and allied health ranks JECA MCA historical ranks WBJEE Pharmacy historical ranks ANM/GNM historical nursing ranks JEMScN MSc nursing historical ranks JELET lateral-entry historical ranks Tamil Nadu MBA historical rank cutoffs Tamil Nadu MCA historical rank cutoffs Tamil Nadu MCA historical TANCET mark cutoffs Maharashtra undergraduate management merit cutoffs Maharashtra BCA and integrated MCA merit cutoffs Maharashtra management State-seat merit cutoffs Maharashtra BCA/integrated MCA State-seat merit cutoffs Maharashtra medical and AYUSH historical admission ranges Verify account email password subscription unsubscribe <meta name="robots" content="noindex, nofollow">';
    const results=await smokePublicRoutes('https://example.invalid',async (url,options)=>{
        requests.push({path:url.pathname,options});
        if(['/dashboard','/dashboard/application-readiness','/admin','/admin/catalogue-quality/freshness','/admin/audit-logs/editorial','/admin/follow-ups','/admin/integrations/readiness','/admin/catalogue-quality/coverage','/admin/programmes/coverage','/admin/programmes/coverage/nmc-pg','/admin/catalogue-quality/evidence-requests','/admin/catalogue-quality/ugc-intake','/admin/catalogue-quality/ugc-deb-programmes','/admin/exams/source-review'].includes(url.pathname))return {
            status:307,headers:new Headers({location:'/login'}),
            body:{cancel:async()=>{}},text:async()=>{secretBodyRead=true;return 'not expected';}
        };
        return new Response(allMarkers+' JEE Advanced admission guidance Exam source calendar Karnataka PGCET MBA GGSIPU B.Tech GGSIPU MBA',{status:200,headers:{'content-type':'text/html'}});
    });
    assert.ok(results.length>=16);
    assert.ok(results.some(x=>x.path==='/maharashtra-health-historical-cutoffs'&&x.passed));
    assert.ok(results.some(x=>x.path==='/kerala-medical-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/kerala-pg-medical-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/kerala-pg-dental-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/kerala-llm-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/kerala-pg-nursing-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/kerala-ayush-allied-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/kerala-architecture-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/kerala-pharmacy-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/jenpas-ug-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/jeca-mca-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/wbjee-pharmacy-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/anm-gnm-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/jemscn-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/jelet-lateral-entry-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/tamil-nadu-mba-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/tamil-nadu-mca-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/tamil-nadu-mca-historical-marks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/maharashtra-ug-management-historical-merit'&&x.passed));
    assert.ok(results.some(x=>x.path==='/maharashtra-bca-historical-merit'&&x.passed));
    assert.ok(results.some(x=>x.path==='/maharashtra-ug-management-state-historical-merit'&&x.passed));
    assert.ok(results.some(x=>x.path==='/maharashtra-bca-state-historical-merit'&&x.passed));
    assert.ok(results.some(x=>x.path==='/josaa-nit-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/josaa-iiit-gfti-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/nift-pg-historical-ranks'&&x.passed));
    assert.ok(results.some(x=>x.path==='/official-exam-catalogue'&&x.passed));
    assert.ok(results.some(x=>x.path==='/official-exam-calendar'&&x.passed));
    assert.ok(results.some(x=>x.path==='/predictors/jee-advanced-college-predictor'&&x.passed));
    assert.ok(results.some(x=>x.path==='/karnataka-pgcet-historical-ranks'&&x.passed));
    for(const path of ['/neet-ug-score-evidence','/official-medical-pg-programmes','/clat-pg-historical-ranks']) assert.ok(results.some(x=>x.path===path&&x.passed));
    assert.ok(results.some(x=>x.path==='/admin/programmes/coverage/nmc-pg'&&x.passed));
    assert.ok(results.every(x=>x.passed));
    assert.equal(secretBodyRead,false);
    assert.ok(requests.every(r=>r.options.redirect==='manual'));
    assert.ok(requests.every(r=>!r.options.headers.Authorization));
});
test('reports canonical demonstrative marker and redirects as failures', async () => {
    const results=await smokePublicRoutes('https://example.invalid',async url=>url.pathname==='/'?
        new Response('Admission Sathi Demonstration data — figures shown are illustrative samples for development',{headers:{'content-type':'text/html'}}):
        new Response('',{status:503}));
    assert.equal(results.every(x=>!x.passed),true);
});

test('capability utility routes must be noindex even when public HTML renders', async () => {
    const results = await smokePublicRoutes('https://example.invalid', async url => {
        if (['/reset-password','/verify-email','/newsletter/confirm','/newsletter/unsubscribe'].includes(url.pathname)) {
            return new Response('Verify account email password subscription unsubscribe', {headers:{'content-type':'text/html'}});
        }
        return new Response('', {status:503});
    });
    const utility=results.filter(row=>['/reset-password','/verify-email','/newsletter/confirm','/newsletter/unsubscribe'].includes(row.path));
    assert.equal(utility.length,4);
    assert.ok(utility.every(row=>!row.passed && row.status===200));
});
