import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionActor } from '@/lib/auth/rbac';
const session = vi.hoisted(() => ({ actor: null as SessionActor | null }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: async () => session.actor }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.67', 'user-agent': 'vitest' }) }));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined, updateTag: () => undefined, unstable_cache: <T>(fn: T) => fn }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => ({ success: true }), clientFingerprint: async () => ({ ipHash: 'fixture', userAgent: 'vitest' }), RATE_LIMITS: { predictorRun: {}, leadCreate: {} } }));
import { savePredictorLeadAction } from '@/actions/predictor.actions';
import { PredictionSession } from '@/db/models/predictor.model';
import { Lead } from '@/db/models/lead.model';
import { mintGuestPredictionProof, predictionSessionAccess, predictionLeadCaptureKey } from '@/lib/prediction-session-access';
import { reservePredictionLeadCapture, attachLeadToPredictionSession, listPredictionSessionsForUser } from '@/db/repositories/predictor.repository';
function actor(): SessionActor { return { id: String(new Types.ObjectId()), name: 'Student', email: 'student@example.com', roles: ['student'], permissions: [] }; }
async function fixture(owner?: SessionActor, guest = false) {
    const proof = guest ? mintGuestPredictionProof() : undefined;
    const row = await PredictionSession.create({
        predictor: new Types.ObjectId(), predictorSlug: 'predictor', user: owner?.id, completedAt: new Date(),
        inputs: { metricValue: 1000, category: 'General' }, resultCount: 1, results: [{ collegeName: 'Example' }],
        ...(proof ? { guestProofHash: proof.proofHash, guestProofExpiresAt: proof.expiresAt } : {}),
    });
    return { row, proof };
}
function capture(id: string, overrides = {}) { return { sessionId: id, name: 'Student', phone: '9876543210', email: 'student@example.com', consent: true, idempotencyKey: 'client-retry-key', ...overrides }; }
beforeEach(() => { session.actor = null; });
describe('predictor ownership and atomic capture with real Mongo', () => {
    it('rejects anonymous ID-only, legacy guest, expired proof and signed-in foreign actor', async () => {
        const { row, proof } = await fixture(undefined, true);
        const legacy = await fixture();
        const id = String(row._id);
        expect(await savePredictorLeadAction(capture(id))).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(await savePredictorLeadAction(capture(String(legacy.row._id), { guestProof: proof!.proof }))).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        session.actor = actor();
        expect(await savePredictorLeadAction(capture(id, { guestProof: proof!.proof }))).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        session.actor = null;
        await PredictionSession.updateOne({ _id: row._id }, { $set: { guestProofExpiresAt: new Date(Date.now() - 1000) } });
        expect(await savePredictorLeadAction(capture(id, { guestProof: proof!.proof }))).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(await Lead.countDocuments()).toBe(0);
    });
    it('creates one guest enquiry with a reciprocal link and reuses it for matching retries only', async () => {
        const { row, proof } = await fixture(undefined, true);
        const id = String(row._id);
        const input = capture(id, { guestProof: proof!.proof });
        const first = await savePredictorLeadAction(input);
        expect(first).toMatchObject({ ok: true });
        const retry = await savePredictorLeadAction({ ...input, phone: '+91 9876543210', idempotencyKey: 'different-client-key' });
        expect(retry).toEqual(first);
        expect(await savePredictorLeadAction({ ...input, phone: '9876543211' })).toMatchObject({ ok: false, code: 'CONFLICT' });
        const lead = await Lead.findOne({ predictionSession: id }).lean();
        expect(lead?.user).toBeUndefined();
        expect(lead?.idempotencyKey).toBe(predictionLeadCaptureKey(id, input.phone, input.email));
        expect(String((await PredictionSession.findById(id).lean())?.lead)).toBe(String(lead?._id));
        expect(await Lead.countDocuments()).toBe(1);
    });
    it('refuses another account and does not return private fields from the owner list', async () => {
        const owner = actor(); const { row } = await fixture(owner);
        const id = String(row._id);
        session.actor = actor();
        expect(await savePredictorLeadAction(capture(id))).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        session.actor = owner;
        expect(await savePredictorLeadAction(capture(id))).toMatchObject({ ok: true });
        const [history] = await listPredictionSessionsForUser(owner.id);
        expect(history).not.toHaveProperty('guestProofHash');
        expect(history).not.toHaveProperty('guestProofExpiresAt');
        expect(history).not.toHaveProperty('leadCaptureKey');
        expect(history).not.toHaveProperty('lead');
        expect(history).not.toHaveProperty('userAgent');
        expect(String((await Lead.findOne({ predictionSession: id }).lean())?.user)).toBe(owner.id);
    });
    it('atomically permits one contact reservation and prevents a competing lead overwrite', async () => {
        const { row, proof } = await fixture(undefined, true);
        const id = String(row._id);
        const access = predictionSessionAccess(undefined, proof!.proof)!;
        const keys = ['9876543210', '9876543211'].map(phone => predictionLeadCaptureKey(id, phone));
        const attempts = await Promise.all(keys.map(key => reservePredictionLeadCapture(id, access, key)));
        expect(attempts.filter(Boolean)).toHaveLength(1);
        const winningKey = keys[attempts.findIndex(Boolean)];
        expect(await attachLeadToPredictionSession(id, access, winningKey, String(new Types.ObjectId()))).toBe(false);
        const linkedLead = await Lead.create({ reference: 'PRED-TEST', name: 'Student', phone: '9876543210', phoneNormalized: '9876543210', source: 'predictor_submission', predictionSession: id, idempotencyKey: winningKey, consent: { given: true } });
        const leadId = String(linkedLead._id);
        expect(await attachLeadToPredictionSession(id, access, winningKey, leadId)).toBe(true);
        expect(await attachLeadToPredictionSession(id, access, winningKey, String(new Types.ObjectId()))).toBe(false);
        expect(await attachLeadToPredictionSession(id, access, keys[1 - attempts.findIndex(Boolean)], leadId)).toBe(false);
        expect(String((await PredictionSession.findById(id).lean())?.lead)).toBe(leadId);
    });
});
