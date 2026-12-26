import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ build: vi.fn(), share: vi.fn(), rate: vi.fn(), log: vi.fn() }));
vi.mock('@/config/site', () => ({ siteConfig: { name: 'Admission Sathi', tagline: 'Career guidance', url: 'https://wrong-canonical.example.com', compare: { maxColleges: 4 } } }));
vi.mock('@/services/comparison.service', () => ({
    buildComparison: mocks.build, getComparisonByShareId: mocks.share,
    formatComparisonValue: (_label: string, value: unknown) => String(value ?? 'Not reported'),
}));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.rate, RATE_LIMITS: {} }));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.log } }));
import { GET } from '@/app/api/compare/pdf/route';

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('PUBLIC_EXPORT_ORIGIN', '');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'unverified-preview.vercel.app');
    mocks.rate.mockResolvedValue({ success: true });
    mocks.build.mockResolvedValue({ colleges: [{ name: 'Public College', slug: 'public-college', id: 'PRIVATE_CATALOGUE_ID' }], rows: [{ label: 'Location', group: 'Basics', values: ['Delhi'] }] });
});
afterEach(() => vi.unstubAllEnvs());
describe('comparison public PDF export', () => {
    it('uses only explicitly configured origin for PDF profiles and leaves official source evidence untouched', async () => {
        vi.stubEnv('PUBLIC_EXPORT_ORIGIN','https://as.example.com/');
        mocks.build.mockResolvedValue({colleges:[{name:'Public College',slug:'public-college',sourceStatus:'source-recorded'}],rows:[
            {group:'Ranking & rating', label:'NIRF category rank',values:[2],comparisonKeys:['2025:engineering'],sourceUrls:['https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html']},
        ]});
        const response = await GET(new NextRequest('https://attacker.example.com/api/compare/pdf?slugs=public-college',{headers:{'host':'attacker.example.com','x-forwarded-host':'spoof.example.com'}}));
        expect(response.status).toBe(200);
        const pdf = Buffer.from(await response.arrayBuffer()).toString('latin1');
        expect(pdf).toContain('https://as.example.com/colleges/public-college');
        expect(pdf).toContain('nirfindia.org');
        for (const host of ['attacker.example.com','spoof.example.com','wrong-canonical.example.com','unverified-preview.vercel.app']) expect(pdf).not.toContain(host);
    });
    it.each(['', 'https://export.example.com:443', 'https://user:pw@example.com', 'https://example.com/?share=secret'])('falls back to labelled relative profile paths when export origin %j is not valid', async (origin) => {
        vi.stubEnv('PUBLIC_EXPORT_ORIGIN',origin);
        const response = await GET(new NextRequest('https://attacker.example.com/api/compare/pdf?slugs=public-college',{headers:{'x-forwarded-host':'spoof.example.com'}}));
        expect(response.status).toBe(200);
        const pdf = Buffer.from(await response.arrayBuffer()).toString('latin1');
        expect(pdf).toContain('(/colleges/public-college)');
        expect(pdf).toContain('Public profile path');
        for (const host of ['wrong-canonical.example.com','unverified-preview.vercel.app','attacker.example.com','spoof.example.com','share=secret','user:pw']) expect(pdf).not.toContain(host);
    });
    it('derives PDF only from selected published slugs; does not embed share token, record title or owner identifier', async () => {
        mocks.share.mockResolvedValue({ collegeSlugs: ['public-college'], title: 'PRIVATE_TITLE', user: 'PRIVATE_OWNER', shareId: 'PRIVATE_SHARE_TOKEN', anonymousId: 'PRIVATE_ANON' });
        const response = await GET(new NextRequest('https://admissionsathi.test/api/compare/pdf?share=PRIVATE_SHARE_TOKEN'));
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toContain('no-store');
        expect(response.headers.get('referrer-policy')).toBe('no-referrer');
        expect(response.headers.get('content-disposition')).toContain('public-college.pdf');
        expect(mocks.build).toHaveBeenCalledWith(['public-college']);
        const pdf = Buffer.from(await response.arrayBuffer()).toString('latin1');
        expect(pdf).toContain('%PDF-1.4');
        expect(pdf).toContain('Public College');
        for (const marker of ['PRIVATE_TITLE','PRIVATE_OWNER','PRIVATE_SHARE_TOKEN','PRIVATE_ANON','PRIVATE_CATALOGUE_ID']) expect(pdf).not.toContain(marker);
    });
    it('exports only allowlisted public rows and wraps long supported values without leaking notes',async()=>{
        mocks.build.mockResolvedValue({colleges:[
            {name:'Public College',slug:'public-college',sourceStatus:'source-recorded'},
            {name:'Second College',slug:'second',sourceStatus:'unverified'},
            {name:'Third College',slug:'third',sourceStatus:'unverified'},
            {name:'Fourth College',slug:'fourth',sourceStatus:'unverified'},
        ],rows:[
            {group:'Data coverage',label:'Source note',values:['PRIVATE_FREEFORM_NOTE',null,null,null]},
            {group:'Private',label:'Personal plan',values:['PRIVATE_WORKSHEET',null,null,null]},
            {group:'Fees',label:'Recorded fee currency',values:['INR','USD',null,'INR']},
            {group:'Fees',label:'Listed annual fee (from)',values:[123456.78,987654,null,0]},
            {group:'Campus',label:'Facilities',values:['Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Omega',null,null,null]},
        ]});
        const response=await GET(new NextRequest('https://admissionsathi.test/api/compare/pdf?slugs=public-college,second,third,fourth'));
        expect(response.status).toBe(200);
        const pdf=Buffer.from(await response.arrayBuffer()).toString('latin1');
        for(const marker of ['PRIVATE_FREEFORM_NOTE','PRIVATE_WORKSHEET','987654'])expect(pdf).not.toContain(marker);
        expect(pdf).toContain('123456.78');
        for(const word of ['Alpha','Beta','Gamma','Delta','Epsilon','Zeta','Eta','Theta','Iota','Kappa','Lambda','Omega'])expect(pdf).toContain(word);
    });
    it('returns a distinct unavailable response for a failed public catalogue read',async()=>{
        mocks.build.mockResolvedValue({colleges:[],rows:[],availability:'unavailable',catalogueAvailable:false});
        const response=await GET(new NextRequest('https://admissionsathi.test/api/compare/pdf?slugs=public-college'));
        expect(response.status).toBe(503);
        expect(response.headers.get('cache-control')).toContain('no-store');
    });
    it('returns same unavailable error for unreadable share and does not attempt to build a PDF', async () => {
        mocks.share.mockResolvedValue(null);
        const response = await GET(new NextRequest('https://admissionsathi.test/api/compare/pdf?share=unavailable'));
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ error: 'This comparison share is unavailable.' });
        expect(response.headers.get('cache-control')).toContain('no-store');
        expect(mocks.build).not.toHaveBeenCalled();
    });
    it('preserves explicit direct public slug PDF export without share lookup', async () => {
        const response = await GET(new NextRequest('https://admissionsathi.test/api/compare/pdf?slugs=public-college&share=unavailable'));
        expect(response.status).toBe(200);
        expect(mocks.share).not.toHaveBeenCalled();
        expect(mocks.build).toHaveBeenCalledWith(['public-college']);
    });
    it('logs no raw token/error detail on rendering failure', async () => {
        mocks.share.mockRejectedValue(new Error('PRIVATE_SHARE_TOKEN'));
        const response = await GET(new NextRequest('https://admissionsathi.test/api/compare/pdf?share=unavailable'));
        expect(response.status).toBe(500);
        expect(JSON.stringify(mocks.log.mock.calls)).not.toContain('PRIVATE');
    });
});
