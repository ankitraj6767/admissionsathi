import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { User } from '@/db/models/user.model';
import { readLiveAccessUser } from '@/db/repositories/live-access.repository';
import { reservePasswordReset, claimPasswordReset, findClaimedPasswordReset, findRedeemablePasswordReset, redeemPasswordReset } from '@/db/repositories/password-recovery.repository';
import { reserveMailboxVerification, claimMailboxVerification, findClaimedMailboxVerification, redeemMailboxVerification } from '@/db/repositories/mailbox-verification.repository';
import { deriveResetProof, hashResetProof } from '@/lib/auth/password-recovery-proof';
import { deriveMailboxProof, hashMailboxProof } from '@/lib/auth/mailbox-verification-proof';
const secret='synthetic-integration-closed-account-proof-test-key';
const seed=(overrides:Record<string,unknown>={})=>User.create({name:'Fixture',email:'student@example.invalid',roles:['student'],status:'active',passwordHash:'synthetic-hash',...overrides});
describe('closed owner identity exclusion in ephemeral Mongo only',()=>{
    it('denies marked and exact legacy tombstones but not unrelated stored addresses',async()=>{
        const legacyId=new Types.ObjectId(), mismatchId=new Types.ObjectId();
        const legacyEmail=`deleted-${legacyId}@deleted.invalid`;
        const legacy=await seed({_id:legacyId,email:legacyEmail});
        const marked=await seed({email:'marked@example.invalid',selfClosedAt:new Date()});
        const ordinary=await seed({_id:mismatchId,email:`deleted-${new Types.ObjectId()}@deleted.invalid`});
        for(const user of [legacy,marked]){
            const id=String(user._id);
            expect(await readLiveAccessUser(id)).toBeNull();
            expect(await reservePasswordReset(user.email,secret)).toBeNull();
            expect(await reserveMailboxVerification(id,user.email,secret)).toBeNull();
        }
        expect(await readLiveAccessUser(String(ordinary._id))).toMatchObject({email:ordinary.email});
        expect(await reservePasswordReset(ordinary.email,secret)).toEqual(String(ordinary._id));
        expect(await reserveMailboxVerification(String(ordinary._id),ordinary.email,secret)).toEqual(String(ordinary._id));
    });
    it('fails current and already-read proof redemption after a concurrent closure marker despite active flags',async()=>{
        const user=await seed(), id=String(user._id), email=user.email;
        await reservePasswordReset(email,secret);
        await reserveMailboxVerification(id,email,secret);
        const resetClaim=(await claimPasswordReset(new Date(),id))!;
        const mailboxClaim=(await claimMailboxVerification(new Date(),id))!;
        const row=(await User.findById(id).select('+passwordReset +emailVerification +passwordHash').lean())!;
        const resetHash=hashResetProof(deriveResetProof(secret,id,email,row.passwordReset!.credentialVersion,row.passwordReset!.generation));
        const mailboxHash=hashMailboxProof(deriveMailboxProof(secret,id,email,row.emailVerification!.credentialVersion,row.emailVerification!.generation));
        const snapshot=(await findRedeemablePasswordReset(resetHash))!;
        expect(snapshot).toBeTruthy();
        // Model accidental old restoration: leave active flags and old proofs
        // intact to verify the marker alone forbids further use.
        await User.updateOne({_id:id},{$set:{selfClosedAt:new Date()}});
        expect(await readLiveAccessUser(id)).toBeNull();
        expect(await findClaimedPasswordReset(resetClaim)).toBeNull();
        expect(await findClaimedMailboxVerification(mailboxClaim)).toBeNull();
        expect(await findRedeemablePasswordReset(resetHash)).toBeNull();
        expect(await redeemPasswordReset(snapshot,resetHash,'replacement-hash')).toBe(false);
        expect(await redeemMailboxVerification(id,email,mailboxHash)).toBe(false);
        const unchanged=(await User.findById(id).select('+passwordHash').lean())!;
        expect(unchanged.passwordHash).toBe('synthetic-hash');
        expect(unchanged.emailVerified).toBeNull();
    });
});
