import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
const mocks=vi.hoisted(()=>({find:vi.fn(),claim:vi.fn(),update:vi.fn(),exec:vi.fn(),writeExec:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:vi.fn()}));
vi.mock('@/db/models/user.model',()=>({User:{findOne:mocks.find,findOneAndUpdate:mocks.claim,updateOne:mocks.update}}));
vi.mock('@/db/models/role.model',()=>({Role:{}}));
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';
import { reservePasswordReset, claimPasswordReset, findClaimedPasswordReset, findRedeemablePasswordReset, redeemPasswordReset } from '@/db/repositories/password-recovery.repository';
import { reserveMailboxVerification, claimMailboxVerification, findClaimedMailboxVerification, redeemMailboxVerification } from '@/db/repositories/mailbox-verification.repository';
import { readLiveAccessUser } from '@/db/repositories/live-access.repository';
const id=new Types.ObjectId('507f1f77bcf86cd799439011'), email='student@example.invalid', secret='synthetic-proof-secret-abc123';
const ordinary={_id:id,email,credentialVersion:1,passwordHash:'synthetic-hash'};
const proof={generation:'a'.repeat(32),emailAtRequest:email,credentialVersion:1,tokenHash:'b'.repeat(64),requestedAt:new Date(),expiresAt:new Date('2090-01-01'),delivery:'processing' as const};
const filter=notSelfClosedAccountFilter();
beforeEach(()=>{
    const query={select:vi.fn().mockReturnThis(),lean:vi.fn().mockReturnThis(),maxTimeMS:vi.fn().mockReturnThis(),exec:mocks.exec};
    mocks.find.mockReturnValue(query);mocks.claim.mockReturnValue(query);
    mocks.update.mockReturnValue({exec:mocks.writeExec});
    mocks.exec.mockResolvedValue(null);mocks.writeExec.mockResolvedValue({modifiedCount:1});
});
describe('exact closure filter is present in all active proof and session operations',()=>{
    it('uses only marker absence/null and comparison to the same row ID, not a broad invalid domain exclusion',()=>{
        expect(filter).toEqual({selfClosedAt:null,$expr:{$ne:[{$toLower:{$convert:{input:'$email',to:'string',onError:'',onNull:''}}},{$concat:['deleted-',{$toLower:{$toString:'$_id'}},'@deleted.invalid']}]}});
    });
    it('requires an unclosed account for reservation, claim, delivery recheck and redemption lookup',async()=>{
        await reservePasswordReset(email,secret);await reserveMailboxVerification(String(id),email,secret);
        await claimPasswordReset(new Date(),String(id));await claimMailboxVerification(new Date(),String(id));
        await findClaimedPasswordReset({_id:id,generation:proof.generation});await findClaimedMailboxVerification({_id:id,generation:proof.generation});
        await findRedeemablePasswordReset(proof.tokenHash);await redeemMailboxVerification(String(id),email,proof.tokenHash);
        await readLiveAccessUser(String(id));
        expect(mocks.find).toHaveBeenCalledTimes(7);expect(mocks.claim).toHaveBeenCalledTimes(2);
        for(const [query] of [...mocks.find.mock.calls,...mocks.claim.mock.calls]) expect(query).toMatchObject(filter);
    });
    it('keeps the exact filter on writes and refuses a marked or legacy returned identity before issuing a proof',async()=>{
        for(const closed of [{...ordinary,selfClosedAt:new Date()},{...ordinary,email:`deleted-${id}@deleted.invalid`}]) {
            mocks.exec.mockResolvedValue(closed);
            expect(await reservePasswordReset(closed.email,secret)).toBeNull();
            expect(await reserveMailboxVerification(String(id),closed.email,secret)).toBeNull();
        }
        expect(mocks.update).not.toHaveBeenCalled();
        mocks.exec.mockResolvedValue(ordinary);
        expect(await reservePasswordReset(email,secret)).toBe(String(id));
        expect(await reserveMailboxVerification(String(id),email,secret)).toBe(String(id));
        mocks.exec.mockResolvedValue({...ordinary,emailVerification:proof});
        expect(await redeemMailboxVerification(String(id),email,proof.tokenHash)).toBe(true);
        expect(await redeemPasswordReset({...ordinary,passwordReset:proof},proof.tokenHash,'replacement')).toBe(true);
        for(const [query] of mocks.update.mock.calls) expect(query).toMatchObject(filter);
        mocks.writeExec.mockResolvedValueOnce({modifiedCount:0});
        expect(await redeemPasswordReset({...ordinary,passwordReset:proof},proof.tokenHash,'replacement')).toBe(false);
    });
});
