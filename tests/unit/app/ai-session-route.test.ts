import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({
    actor: vi.fn(), stream: vi.fn(), persist: vi.fn(), analytics: vi.fn(), error: vi.fn(), rateLimit: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mock.actor }));
vi.mock('@/lib/rate-limit', () => ({ RATE_LIMITS: { aiChat: {} }, rateLimit: mock.rateLimit }));
vi.mock('@/services/ai.service', () => ({ streamAssistant: mock.stream, saveConversationTurn: mock.persist }));
vi.mock('@/services/analytics-collector.service', () => ({ recordAnalyticsEvent: mock.analytics }));
vi.mock('@/lib/logger', () => ({ logger: { error: mock.error } }));
import { POST } from '@/app/api/ai/chat/route';

const owner = '507f1f77bcf86cd799439011';
const other = '507f1f77bcf86cd799439012';
function request(input: Record<string, unknown>) {
    return new NextRequest('https://admissionsathi.test/api/ai/chat', { method: 'POST', body: JSON.stringify(input) });
}
async function meta(input: Record<string, unknown>) {
    const response = await POST(request({ question: 'Which colleges?', ...input }));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const text = await response.text();
    return JSON.parse(text.match(/event: meta\ndata: (.*)\n/)![1]) as { sessionId: string; sessionProof: string; restarted: boolean };
}
beforeEach(() => {
    vi.resetAllMocks();
    mock.actor.mockResolvedValue(null);
    mock.rateLimit.mockResolvedValue({ success: true });
    mock.persist.mockResolvedValue(undefined);
    mock.analytics.mockResolvedValue(undefined);
    mock.stream.mockImplementation(async ({ sessionId }) => ({
        sessionId, grounded: true, provider: 'mock', model: 'mock', sources: [],
        textStream: (async function* () { yield 'Answer'; })(),
    }));
});
describe('AI chat session route', () => {
    it('allows same-account continuation and gives proof only to the response, not provider or persistence or analytics', async () => {
        mock.actor.mockResolvedValue({ id: owner });
        const first = await meta({ consent: true });
        const history = [{ role: 'user', content: 'Prior question' }];
        const second = await meta({ sessionId: first.sessionId, sessionProof: first.sessionProof, history, consent: true });
        expect(second.sessionId).toBe(first.sessionId);
        expect(second.restarted).toBe(false);
        expect(mock.stream.mock.lastCall?.[0]).toMatchObject({ sessionId: first.sessionId, history, userId: owner });
        expect(mock.persist.mock.lastCall?.[0]).toMatchObject({ access: { sessionId: first.sessionId, owner: { kind: 'account', userId: owner } }, consentGiven: true });
        for (const calls of [mock.stream.mock.calls, mock.persist.mock.calls, mock.analytics.mock.calls, mock.error.mock.calls]) {
            expect(JSON.stringify(calls)).not.toContain(first.sessionProof);
            expect(JSON.stringify(calls)).not.toContain(second.sessionProof);
        }
        expect(mock.analytics.mock.lastCall?.[0]).not.toHaveProperty('question');
        expect(mock.analytics.mock.lastCall?.[0]).not.toHaveProperty('answer');
    });
    it('starts a fresh thread and discards old submitted context for a foreign account or guest', async () => {
        mock.actor.mockResolvedValue({ id: owner });
        const first = await meta({ consent: true });
        mock.actor.mockResolvedValue({ id: other });
        const history = [{ role: 'assistant', content: 'PRIVATE_PREVIOUS_THREAD' }];
        const second = await meta({ sessionId: first.sessionId, sessionProof: first.sessionProof, history, consent: true });
        expect(second.restarted).toBe(true);
        expect(second.sessionId).not.toBe(first.sessionId);
        expect(mock.stream.mock.lastCall?.[0].history).toBeUndefined();
        expect(mock.persist.mock.lastCall?.[0].access.owner.userId).toBe(other);
        mock.actor.mockResolvedValue(null);
        const third = await meta({ sessionId: first.sessionId, sessionProof: first.sessionProof, history, anonymousId: 'anon-a' });
        expect(third.restarted).toBe(true);
        expect(mock.stream.mock.lastCall?.[0].history).toBeUndefined();
        expect(mock.persist).toHaveBeenCalledTimes(2);
    });
    it('does not log private provider errors', async () => {
        mock.stream.mockRejectedValue(new Error('PRIVATE_QUESTION_AND_CAPABILITY'));
        const response = await POST(request({ question: 'PRIVATE_QUESTION' }));
        expect(response.status).toBe(503);
        expect(JSON.stringify(mock.error.mock.calls)).not.toContain('PRIVATE');
    });
});
