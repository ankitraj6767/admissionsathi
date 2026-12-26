import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { calculateEmi } from '@/lib/finance/emi';
vi.mock('@/config/site', () => ({ siteConfig: { name: 'Admission Sathi', tagline: 'Career guidance', url: 'https://wrong-canonical.example.com' } }));
vi.mock('@/lib/rate-limit',()=>({rateLimit:async()=>({success:true})}));
import { GET } from '@/app/api/education-loans/summary/route';
afterEach(() => vi.unstubAllEnvs());
it('actual PDF renderer retains exact maximum-model amounts instead of clipping decimals',async()=>{
    const scenario={loanAmount:50_000_000,annualRatePercent:30,tenureMonths:360,moratoriumMonths:120,processingFeePercent:10};
    const model=calculateEmi(scenario);
    const response=await GET(new NextRequest('https://admissionsathi.org/api/education-loans/summary?amount=50000000&rate=30&tenure=360&moratorium=120&fee=10'));
    expect(response.status).toBe(200);
    const pdf=Buffer.from(await response.arrayBuffer()).toString('latin1');
    expect(pdf.startsWith('%PDF')).toBe(true);
    for(const value of [model.principal,model.emi,model.totalCost,model.totalInterest,model.schedule[0].closingBalance]){
        expect(pdf).toContain('('+value.toFixed(2)+')');
    }
    expect(pdf).toContain('Amount/open INR');
    expect(pdf).toContain('Principal + interest');
    expect(pdf).toContain('Total cash outflow');
});

it('uses no request/canonical/Vercel host for loan PDF footer, only explicit verified origin',async()=>{
    const request = new NextRequest('https://attacker.example.com/api/education-loans/summary?amount=10000&rate=10&tenure=6',{headers:{'x-forwarded-host':'spoof.example.com'}});
    vi.stubEnv('PUBLIC_EXPORT_ORIGIN','');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL','unverified-preview.vercel.app');
    const relative = Buffer.from(await (await GET(request)).arrayBuffer()).toString('latin1');
    vi.stubEnv('PUBLIC_EXPORT_ORIGIN','https://verified-export.example.com');
    const absolute = Buffer.from(await (await GET(request)).arrayBuffer()).toString('latin1');
    expect(absolute).toContain('https://verified-export.example.com');
    expect(relative).not.toContain('https://verified-export.example.com');
    for(const content of [relative,absolute]) for(const host of ['wrong-canonical.example.com','unverified-preview.vercel.app','attacker.example.com','spoof.example.com']) expect(content).not.toContain(host);
});
