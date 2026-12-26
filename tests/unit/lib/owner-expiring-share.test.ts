import { describe,expect,it } from 'vitest';
import { reviewedComparisonSlugs,ownerShareLoginHref,freshOwnerComparisonUrl } from '@/lib/owner-expiring-share';
const token='c1_'+'a'.repeat(43),expiresAt='2030-01-02T00:00:00.000Z';
describe('owner-only one-time share display',()=>{
    it('accepts only exact current distinct public slugs and builds a login return without old capability',()=>{
        expect(reviewedComparisonSlugs(['one','two'])).toEqual(['one','two']);
        for(const value of [[],[, 'two'],['one'],['one','one'],['one',' TWO '],['one','../private'],['one','https://foreign.com'],['one','two','three','four','five']])expect(reviewedComparisonSlugs(value)).toBeNull();
        expect(decodeURIComponent(ownerShareLoginHref(['one','two']))).toBe('/login?callbackUrl=/compare-colleges?colleges=one,two');
        expect(ownerShareLoginHref(['one','?share=secret'])).toBe('/login?callbackUrl=%2Fcompare-colleges');
    });
    it('uses only the current validated HTTPS origin, fresh token and exact server expiry',()=>{
        const receipt={shareId:token,expiresAt};
        expect(freshOwnerComparisonUrl('https://app.example.com',receipt)).toEqual({url:'https://app.example.com/compare-colleges?share='+token,expiresAt});
        for(const invalid of [
            {...receipt,revocationProof:'private-guest-proof'},
            {...receipt,shareId:'legacy'}, {...receipt,shareId:token+'?token=bad'},
            {...receipt,expiresAt:'2030-01-02'}, {...receipt,expiresAt:'2030-02-30T00:00:00.000Z'},
        ])expect(freshOwnerComparisonUrl('https://app.example.com',invalid)).toBeNull();
        expect(freshOwnerComparisonUrl('https://app.example.com/?share=old',receipt)).toBeNull();
        expect(freshOwnerComparisonUrl('http://localhost:3000',receipt)).toBeNull();
    });
});
