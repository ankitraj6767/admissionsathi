import { expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { calculateEmi } from '@/lib/finance/emi';
vi.mock('@/lib/rate-limit',()=>({rateLimit:async()=>({success:true})}));
import { GET } from '@/app/api/education-loans/summary/route';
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
