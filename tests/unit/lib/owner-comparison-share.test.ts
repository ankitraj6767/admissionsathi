import { describe, expect, it } from 'vitest';
import { comparisonSharePage, comparisonSharePageHref, exactShareExpiry, isComparisonSharePage, ownerShareStatus } from '@/lib/owner-comparison-share';
const now=new Date('2026-12-26T00:00:00.000Z');
const expires=new Date('2026-12-27T00:00:00.000Z');
const active={managed:true,legacy:false,expiryPresent:true,revokedPresent:false,shareExpiresAt:expires};
describe('recorded comparison share history boundaries',()=>{
    it('distinguishes active, expired (including exact boundary), revoked and legacy states',()=>{
        expect(ownerShareStatus(active,now)).toBe('active');
        expect(ownerShareStatus(active,expires)).toBe('expired');
        expect(ownerShareStatus({...active,revokedPresent:true,shareRevokedAt:now},now)).toBe('revoked');
        expect(ownerShareStatus({managed:false,legacy:true,expiryPresent:false,revokedPresent:false},now)).toBe('legacy');
    });
    it('does not turn malformed or conflicted state into an active revocable link',()=>{
        for(const row of [
            {...active,shareExpiresAt:'2026-12-27'},
            {...active,expiryPresent:false},
            {...active,revokedPresent:true,shareRevokedAt:null},
            {...active,managed:false},
            {...active,revokedPresent:undefined},
            {...active,shareExpiresAt:new Date('invalid')},
            {...active,shareExpiresAt:new Date('+020000-01-01T00:00:00.000Z')},
        ]) expect(ownerShareStatus(row,now)).toBe('unconfirmed');
    });
    it('parses only exact expiry snapshot and bounded page query',()=>{
        expect(exactShareExpiry(expires.toISOString())).toEqual(expires);
        for(const value of ['2026-02-30T00:00:00.000Z','2026-12-27','2026-12-27T00:00:00Z','2026-12-27T00:00:00.000+00:00',undefined]) expect(exactShareExpiry(value)).toBeNull();
        expect(comparisonSharePage('999')).toBe(200);
        for(const input of [undefined,'0','-1','1.5','2e1',['2'],'100000']) expect(comparisonSharePage(input)).toBe(1);
        expect(isComparisonSharePage(201)).toBe(false);
        expect(comparisonSharePageHref(2)).toBe('/dashboard/comparison-shares?page=2');
    });
});
