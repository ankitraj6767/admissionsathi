import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ actor: vi.fn(), rate: vi.fn(), save: vi.fn(), revoke: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mock.actor }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mock.rate }));
vi.mock('@/services/comparison.service', () => ({ saveComparison: mock.save, revokeComparisonShare: mock.revoke }));
import { saveComparisonAction, revokeComparisonShareAction } from '@/actions/comparison.actions';
const owner = '507f1f77bcf86cd799439011';
beforeEach(() => {
    vi.resetAllMocks();
    mock.actor.mockResolvedValue(null);
    mock.rate.mockResolvedValue({ success: true });
});
describe('comparison share actions', () => {
    it('uses live account identity rather than client identity, ignores guest telemetry, rate limits creation', async () => {
        mock.actor.mockResolvedValue({ id: owner });
        mock.save.mockResolvedValue({ shareId: 'c1_public', expiresAt: '2027-01-25T00:00:00.000Z' });
        expect(await saveComparisonAction({ slugs: ['a','b'], title: 'Private title', userId: 'attacker', anonymousId: 'tracking' })).toMatchObject({ ok: true });
        expect(mock.save).toHaveBeenCalledWith({ slugs: ['a','b'], title: 'Private title', userId: owner });
        expect(mock.rate).toHaveBeenCalledWith(expect.objectContaining({ identifier: owner, key: 'compare:share-create' }));
    });
    it('explicit account-only creation cannot silently downgrade to a guest or carry a private title', async () => {
        expect(await saveComparisonAction({ slugs:['a','b'],ownerOnly:true })).toMatchObject({ok:false,code:'UNAUTHENTICATED'});
        expect(mock.save).not.toHaveBeenCalled();
        expect(mock.rate).not.toHaveBeenCalled();
        mock.actor.mockResolvedValue({id:owner});
        mock.save.mockResolvedValue({shareId:'c1_public',expiresAt:'2027-01-25T00:00:00.000Z'});
        expect(await saveComparisonAction({slugs:['a','b'],ownerOnly:true,title:'private note',userId:'foreign'})).toMatchObject({ok:true});
        expect(mock.save).toHaveBeenCalledExactlyOnceWith({ slugs:['a','b'],title:undefined,userId:owner });
    });
    it('does not create or revoke when rate limited', async () => {
        mock.rate.mockResolvedValue({ success: false });
        expect(await saveComparisonAction({ slugs: ['a','b'] })).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
        expect(await revokeComparisonShareAction({ shareId: 'legacy' })).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
        expect(mock.save).not.toHaveBeenCalled();
        expect(mock.revoke).not.toHaveBeenCalled();
    });
    it('does not distinguish unauthorized, unknown or unavailable revocation targets', async () => {
        mock.revoke.mockResolvedValue(false);
        mock.actor.mockResolvedValue({ id: owner });
        const first = await revokeComparisonShareAction({ shareId: 'foreign', revocationProof: 'guest-proof' });
        const second = await revokeComparisonShareAction({ shareId: 'missing' });
        expect(first).toEqual(second);
        expect(mock.revoke.mock.calls[0][0]).toEqual({ token: 'foreign', userId: owner, guestProof: 'guest-proof' });
        expect(first).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    });
});
