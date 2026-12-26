import { beforeEach,describe,expect,it,vi } from 'vitest';
import { AuthenticationError } from '@/lib/auth/rbac';
const mock=vi.hoisted(()=>({actor:vi.fn(),rate:vi.fn(),revoke:vi.fn(),revalidate:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requireActor:mock.actor}));
vi.mock('@/lib/rate-limit',()=>({rateLimit:mock.rate}));
vi.mock('@/db/repositories/owner-comparison-share.repository',()=>({revokeOwnerComparisonRecord:mock.revoke}));
vi.mock('next/cache',()=>({revalidatePath:mock.revalidate}));
import { revokeMyComparisonRecordAction } from '@/actions/owner-comparison-share.actions';
const owner='507f1f77bcf86cd799439011',recordId='507f1f77bcf86cd799439012',expectedExpiry='2030-01-01T00:00:00.000Z';
const request={recordId,expectedExpiry};
beforeEach(()=>{
    vi.resetAllMocks();mock.actor.mockResolvedValue({id:owner});mock.rate.mockResolvedValue({success:true});mock.revoke.mockResolvedValue(true);
});
describe('explicit owner record revocation action',()=>{
    it('takes identity only from live actor; rejects extra guest/foreign actor fields',async()=>{
        expect(await revokeMyComparisonRecordAction({...request,ownerId:'attacker'})).toMatchObject({ok:false,code:'NOT_FOUND'});
        expect(await revokeMyComparisonRecordAction({...request,guestProof:'secret'})).toMatchObject({ok:false,code:'NOT_FOUND'});
        expect(mock.revoke).not.toHaveBeenCalled();
        expect(await revokeMyComparisonRecordAction(request)).toMatchObject({ok:true});
        expect(mock.revoke).toHaveBeenCalledExactlyOnceWith(owner,recordId,expectedExpiry);
        expect(mock.rate).toHaveBeenCalledWith(expect.objectContaining({identifier:owner}));
        expect(mock.revalidate).toHaveBeenCalledExactlyOnceWith('/dashboard/comparison-shares');
    });
    it('never writes unauthenticated/rate-limited attempts',async()=>{
        mock.actor.mockRejectedValueOnce(new AuthenticationError());
        expect(await revokeMyComparisonRecordAction(request)).toMatchObject({ok:false,code:'UNAUTHENTICATED'});
        mock.rate.mockResolvedValueOnce({success:false});
        expect(await revokeMyComparisonRecordAction(request)).toMatchObject({ok:false,code:'RATE_LIMITED'});
        expect(mock.revoke).not.toHaveBeenCalled();
    });
    it('returns generic no-match for foreign/expired/revoked targets and sanitized DB failure',async()=>{
        mock.revoke.mockResolvedValue(false);
        const unavailable=await revokeMyComparisonRecordAction(request);
        expect(unavailable).toMatchObject({ok:false,code:'NOT_FOUND'});
        expect(await revokeMyComparisonRecordAction({...request,recordId:owner})).toEqual(unavailable);
        mock.revoke.mockRejectedValueOnce(new Error('PRIVATE_HASH'));
        const error=await revokeMyComparisonRecordAction(request);
        expect(error).toMatchObject({ok:false,code:'INTERNAL'});
        expect(JSON.stringify(error)).not.toContain('PRIVATE_HASH');
        expect(mock.revalidate).not.toHaveBeenCalled();
    });
});
