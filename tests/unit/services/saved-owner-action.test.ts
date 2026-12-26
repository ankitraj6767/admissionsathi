import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ actor: vi.fn(), rate: vi.fn(), save: vi.fn(), remove: vi.fn(), revalidate: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mocks.actor }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.rate }));
vi.mock('@/services/saved.service', () => ({ toggleSavedItem: mocks.save, removeSavedItem: mocks.remove }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }));
import { removeSavedItemAction, toggleSavedItemAction } from '@/actions/saved.actions';
import { ConflictError } from '@/lib/action-helpers';
const owner = '507f1f77bcf86cd799439011', id = '507f1f77bcf86cd799439012';
const base = { entityType: 'college', entityId: id, entitySlug: 'public-college' };
beforeEach(() => {
    vi.resetAllMocks();
    mocks.actor.mockResolvedValue({ id: owner });
    mocks.rate.mockResolvedValue({ success: true });
    mocks.save.mockResolvedValue({ saved: true, changed: true });
});
describe('saved public action boundary', () => {
    it('legacy default request ensures save and new explicit false removes; never trusts supplied user identity', async () => {
        expect(await toggleSavedItemAction({ ...base, userId: 'attacker' })).toMatchObject({ ok: true });
        expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ userId: owner, desiredSaved: true }));
        expect(JSON.stringify(mocks.rate.mock.calls)).not.toContain(owner);
        await toggleSavedItemAction({ ...base, desiredSaved: false, entitySlug: 'old-slug' });
        expect(mocks.save).toHaveBeenLastCalledWith(expect.objectContaining({ desiredSaved: false, userId: owner }));
    });
    it('rejects guest, invalid IDs and arbitrary URL paths before a save or removal', async () => {
        mocks.actor.mockResolvedValueOnce(null);
        expect(await toggleSavedItemAction(base)).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        for (const entitySlug of ['../admin','//evil','public-college?token=private']) expect(await toggleSavedItemAction({ ...base, entitySlug })).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(await toggleSavedItemAction({ ...base, entityId: 'wrong' })).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(await removeSavedItemAction('../admin')).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(mocks.save).not.toHaveBeenCalled(); expect(mocks.remove).not.toHaveBeenCalled();
    });
    it('handles protected application progress for both unsave actions without leaking unexpected failures',async()=>{
        const message='Remove programme progress in Application readiness before removing the saved college.';
        mocks.remove.mockRejectedValueOnce(new ConflictError(message));
        expect(await removeSavedItemAction(id)).toMatchObject({ok:false,code:'CONFLICT',error:message});
        mocks.save.mockRejectedValueOnce(new ConflictError(message));
        expect(await toggleSavedItemAction({...base,desiredSaved:false})).toMatchObject({ok:false,code:'CONFLICT',error:message});
        mocks.remove.mockRejectedValueOnce(new Error('private internal failure'));
        const failure=await removeSavedItemAction(id);
        expect(failure).toMatchObject({ok:false,code:'INTERNAL'});
        expect(JSON.stringify(failure)).not.toContain('private internal failure');
        expect(mocks.revalidate).not.toHaveBeenCalled();
    });
    it('foreign and missing own-row IDs get the same unavailable receipt and no revalidation', async () => {
        mocks.remove.mockResolvedValue(false);
        expect(await removeSavedItemAction(id)).toEqual(await removeSavedItemAction('507f1f77bcf86cd799439013'));
        expect(await removeSavedItemAction(id)).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(mocks.revalidate).not.toHaveBeenCalled();
    });
});
