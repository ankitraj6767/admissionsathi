import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mintGuestPredictionProof, predictionLeadCaptureKey } from '@/lib/prediction-session-access';
const mock = vi.hoisted(() => ({ actor: null as { id: string } | null, summary: vi.fn(), reserve: vi.fn(), link: vi.fn(), lead: vi.fn(), run: vi.fn(), rate: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: async () => mock.actor }));
vi.mock('@/services/predictor.service', () => ({
    getPredictionSessionSummary: mock.summary, reservePredictionLead: mock.reserve, linkLeadToPredictionSession: mock.link, runPrediction: mock.run,
    PredictorDatasetUnavailableError: class extends Error {}, PredictorMetricInvalidError: class extends Error {},
}));
vi.mock('@/services/lead.service', () => ({ createLeadFromForm: mock.lead }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mock.rate, RATE_LIMITS: { predictorRun: {} } }));
import { runPredictorAction, savePredictorLeadAction } from '@/actions/predictor.actions';
const sessionId = '507f1f77bcf86cd799439011';
const ownerId = '507f1f77bcf86cd799439012';
const leadId = '507f1f77bcf86cd799439013';
const guest = mintGuestPredictionProof();
const input = { sessionId, name: 'Student', phone: '9876543210', email: 'student@example.com', consent: true, idempotencyKey: 'client-retry-key' };
beforeEach(() => {
    vi.resetAllMocks();
    mock.actor = null;
    mock.rate.mockResolvedValue({ success: true });
    mock.summary.mockResolvedValue({ id: sessionId, predictorSlug: 'predictor', resultCount: 1 });
    mock.reserve.mockResolvedValue(true);
    mock.lead.mockResolvedValue({ lead: { _id: leadId, reference: 'REFERENCE' } });
    mock.link.mockResolvedValue(true);
});
describe('predictor lead action security boundary', () => {
    it('denies anonymous ID-only capture and foreign actor even given a guest proof', async () => {
        expect(await savePredictorLeadAction(input)).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(mock.summary).not.toHaveBeenCalled();
        mock.actor = { id: ownerId };
        mock.summary.mockResolvedValue(null);
        expect(await savePredictorLeadAction({ ...input, guestProof: guest.proof })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(mock.summary).toHaveBeenCalledExactlyOnceWith(sessionId, { kind: 'owner', userId: ownerId });
        expect(mock.lead).not.toHaveBeenCalled();
        expect(mock.link).not.toHaveBeenCalled();
    });
    it('binds a guest capture to hashed proof and server-generated idempotency key', async () => {
        const key = predictionLeadCaptureKey(sessionId, input.phone, input.email);
        expect(await savePredictorLeadAction({ ...input, guestProof: guest.proof })).toMatchObject({ ok: true, data: { reference: 'REFERENCE' } });
        const access = { kind: 'guest', proofHash: guest.proofHash };
        expect(mock.reserve).toHaveBeenCalledExactlyOnceWith(sessionId, access, key);
        expect(mock.lead).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ idempotencyKey: key, userId: undefined, predictionSessionId: sessionId }));
        expect(mock.link).toHaveBeenCalledExactlyOnceWith(sessionId, access, key, leadId);
        expect(JSON.stringify(mock.lead.mock.calls)).not.toContain(guest.proof);
        expect(JSON.stringify(mock.lead.mock.calls)).not.toContain(input.idempotencyKey);
    });
    it('refuses empty results and conflicting contact reservation before any lead write', async () => {
        mock.actor = { id: ownerId };
        mock.summary.mockResolvedValueOnce({ id: sessionId, predictorSlug: 'predictor', resultCount: 0 });
        expect(await savePredictorLeadAction(input)).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mock.reserve).not.toHaveBeenCalled();
        mock.reserve.mockResolvedValue(false);
        expect(await savePredictorLeadAction(input)).toMatchObject({ ok: false, code: 'CONFLICT' });
        expect(mock.lead).not.toHaveBeenCalled();
    });
    it('does not confirm receipt if the link compare-and-set fails; same contact uses the same server key', async () => {
        mock.actor = { id: ownerId };
        mock.link.mockResolvedValueOnce(false);
        expect(await savePredictorLeadAction(input)).toMatchObject({ ok: false, code: 'CONFLICT' });
        expect(await savePredictorLeadAction({ ...input, phone: '+91 9876543210', idempotencyKey: 'new-client-key' })).toMatchObject({ ok: true });
        expect(mock.lead.mock.calls[0][0].idempotencyKey).toBe(mock.lead.mock.calls[1][0].idempotencyKey);
        expect(mock.lead.mock.calls[1][0].userId).toBe(ownerId);
    });
    it('passes current authenticated owner into run creation, not a subsequent claim', async () => {
        mock.actor = { id: ownerId };
        mock.run.mockResolvedValue({ sessionId, rows: [], totalMatched: 0 });
        expect(await runPredictorAction({ predictorSlug: 'predictor', metricValue: 1000 })).toMatchObject({ ok: true });
        expect(mock.run).toHaveBeenCalledWith(expect.objectContaining({ predictorSlug: 'predictor', metricValue: 1000 }), ownerId);
    });
});
