// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { PredictionResult } from '@/services/predictor.service';
const mocks = vi.hoisted(() => ({ run: vi.fn(), lead: vi.fn(), track: vi.fn() }));
vi.mock('@/actions/predictor.actions', () => ({ runPredictorAction: mocks.run, savePredictorLeadAction: mocks.lead }));
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));
import { PredictorRunner } from '@/components/predictors/predictor-runner';
const sessionId = '507f1f77bcf86cd799439011';
const proof = 'a'.repeat(43);
const result: PredictionResult = {
    sessionId, guestProof: proof,
    predictor: { name: 'Predictor', slug: 'predictor', metric: 'rank', disclaimer: 'Historical evidence only' },
    inputs: { predictorSlug: 'predictor', metricValue: 1000, category: 'General', gender: undefined, quota: undefined, round: 1, preferredStates: [], branches: [] },
    rows: [{ collegeName: 'Example College', branchName: 'Engineering', band: 'high', bandLabel: 'High', bandTone: 'green', category: 'General', quota: 'All India', round: 1 }],
    summary: { very_high: 0, high: 1, moderate: 0, low: 0, very_low: 0 }, totalMatched: 1,
};
const props = { predictorSlug: 'predictor', predictorName: 'Predictor', metric: 'rank' as const, disclaimer: 'Historical only', options: { branches: [], states: [], collegeTypes: [], rounds: [1] }, consentText: 'Allow follow-up' };
beforeEach(() => { vi.resetAllMocks(); mocks.run.mockResolvedValue({ ok: true, data: result }); });
afterEach(cleanup);
async function run() {
    fireEvent.change(screen.getByLabelText(/Your All India Rank/), { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: /Predict my colleges/ }));
    await screen.findByText('Example College');
}
function fillLead() {
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Student' } });
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'student@example.com' } });
    fireEvent.click(screen.getByLabelText('Allow follow-up'));
}
describe('predictor result and lead workflow', () => {
    it('clears previous result/lead controls after a new failed prediction', async () => {
        render(<PredictorRunner {...props} />);
        await run();
        mocks.run.mockResolvedValueOnce({ ok: false, error: 'New query failed' });
        fireEvent.change(screen.getByLabelText(/Your All India Rank/), { target: { value: '2000' } });
        fireEvent.click(screen.getByRole('button', { name: /Predict my colleges/ }));
        await screen.findByText('New query failed');
        expect(screen.queryByText('Example College')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Send my result list to a counsellor' })).not.toBeInTheDocument();
    });
    it('keeps retry key stable per current result/contact and shows the actual receipt only after success', async () => {
        mocks.lead.mockResolvedValueOnce({ ok: false, error: 'Temporary failure' }).mockResolvedValueOnce({ ok: true, data: { reference: 'RECEIPT' } });
        render(<PredictorRunner {...props} />);
        await run();
        fillLead();
        fireEvent.click(screen.getByRole('button', { name: 'Send my result list to a counsellor' }));
        await screen.findByText('Temporary failure');
        fireEvent.click(screen.getByRole('button', { name: 'Send my result list to a counsellor' }));
        await screen.findByText(/Reference RECEIPT/);
        expect(mocks.lead).toHaveBeenCalledTimes(2);
        expect(mocks.lead.mock.calls[0][0]).toMatchObject({ sessionId, guestProof: proof });
        expect(mocks.lead.mock.calls[0][0].idempotencyKey).toBe(mocks.lead.mock.calls[1][0].idempotencyKey);
        expect(screen.getByText(/does not confirm an appointment or response/)).toBeInTheDocument();
        expect(JSON.stringify(mocks.track.mock.calls)).not.toContain(proof);
        expect(JSON.stringify(mocks.track.mock.calls)).not.toContain('student@example.com');
    });
    it('ignores a previous lead receipt if a new query has superseded it', async () => {
        let resolveLead!: (value: unknown) => void;
        mocks.lead.mockImplementationOnce(() => new Promise(resolve => { resolveLead = resolve; }));
        render(<PredictorRunner {...props} />);
        await run();
        fillLead();
        fireEvent.click(screen.getByRole('button', { name: 'Send my result list to a counsellor' }));
        await waitFor(() => expect(mocks.lead).toHaveBeenCalledOnce());
        const next = { ...result, sessionId: '507f1f77bcf86cd799439014', rows: [{ ...result.rows[0], collegeName: 'New College' }] };
        mocks.run.mockResolvedValueOnce({ ok: true, data: next });
        fireEvent.change(screen.getByLabelText(/Your All India Rank/), { target: { value: '2000' } });
        fireEvent.click(screen.getByRole('button', { name: /Predict my colleges/ }));
        await screen.findByText('New College');
        await act(async () => { resolveLead({ ok: true, data: { reference: 'OLD-RECEIPT' } }); });
        expect(screen.queryByText(/OLD-RECEIPT/)).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Send my result list to a counsellor' })).toBeInTheDocument();
    });

    it('clears old results even when a blank new query fails client-side validation', async () => {
        render(<PredictorRunner {...props} />);
        await run();
        fireEvent.change(screen.getByLabelText(/Your All India Rank/), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: /Predict my colleges/ }));
        await waitFor(() => expect(screen.queryByText('Example College')).not.toBeInTheDocument());
        expect(mocks.run).toHaveBeenCalledOnce();
    });
});
