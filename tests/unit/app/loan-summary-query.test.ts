import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const mocks=vi.hoisted(()=>({rate:vi.fn(),render:vi.fn()}));
vi.mock('@/lib/rate-limit',()=>({rateLimit:mocks.rate}));
vi.mock('@/lib/pdf/table-pdf',()=>({renderTablePdf:mocks.render}));
import { GET } from '@/app/api/education-loans/summary/route';
afterEach(()=>vi.resetAllMocks());
it('rejects blank rates instead of coercing zero and renders explicit zero as no-store PDF',async()=>{
    mocks.rate.mockResolvedValue({success:true});
    mocks.render.mockReturnValue(new Uint8Array([1,2,3]));
    const path='https://admissionsathi.org/api/education-loans/summary?amount=10000&tenure=6&rate=';
    expect((await GET(new NextRequest(path))).status).toBe(400);
    expect(mocks.render).not.toHaveBeenCalled();
    const response=await GET(new NextRequest(path+'0&moratorium=0&fee=0'));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(mocks.render.mock.calls[0][0].sections[0].rows).toContainEqual(['Monthly EMI','1666.67','','','','']);
});
