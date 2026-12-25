import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ stream: vi.fn(), persist: vi.fn(), analytics: vi.fn(), error: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: vi.fn().mockResolvedValue(null) }));
vi.mock('@/lib/rate-limit', () => ({ RATE_LIMITS: { aiChat: {} }, rateLimit: vi.fn().mockResolvedValue({ success: true }) }));
vi.mock('@/services/ai.service', () => ({ streamAssistant: mock.stream, saveConversationTurn: mock.persist }));
vi.mock('@/services/analytics-collector.service', () => ({ recordAnalyticsEvent: mock.analytics }));
vi.mock('@/lib/logger', () => ({ logger: { error: mock.error } }));
import { POST } from '@/app/api/ai/chat/route';
const request = (question: string) => new NextRequest('https://admissionsathi.test/api/ai/chat', { method: 'POST', body: JSON.stringify({ question, consent: true }) });
beforeEach(() => vi.clearAllMocks());
describe('AI stream completion and citations', () => {
    it('uses actual fallback on completed response, never exposes unsafe sources or pasted tokens', async () => {
        const proof = 'a'.repeat(43);
        const question = `Could you check this https://example.test/reset-password#token=${proof}`;
        mock.stream.mockResolvedValue({
            provider: 'nvidia', model: 'live', grounded: true, sources: [{ label: 'Unsafe', url: '//evil.test' }, { label: 'Guide', url: '/historical-admission-ranks' }],
            completion: { provider: 'mock', model: 'extractive-retrieval', mode: 'source-fallback' },
            textStream: (async function* () { yield 'See the source '; yield `#token=${proof}`; })(),
        });
        const result = await (await POST(request(question))).text();
        expect(result).toContain('"mode":"source-fallback"');
        expect(result).toContain('/historical-admission-ranks');
        expect(result).not.toContain('//evil.test');
        expect(result).not.toContain(proof);
        expect(mock.stream.mock.calls[0][0].question).not.toContain(proof);
        expect(mock.persist.mock.calls[0][0]).toMatchObject({ provider: 'mock', model: 'extractive-retrieval', sources: [{ label: 'Guide', url: '/historical-admission-ranks' }] });
        expect(JSON.stringify(mock.persist.mock.calls)).not.toContain(proof);
        expect(mock.analytics.mock.calls[0][0].properties).toMatchObject({ provider: 'mock', sourceCount: 1 });
    });
    it('emits an error without done or persistence on an interrupted response', async () => {
        mock.stream.mockResolvedValue({
            provider: 'nvidia', model: 'live', grounded: true, sources: [],
            textStream: (async function* () { yield 'Incomplete answer '; throw new Error('PRIVATE_PROVIDER_RESPONSE'); })(),
        });
        const result = await (await POST(request('College advice'))).text();
        expect(result).toContain('event: error');
        expect(result).not.toContain('event: done');
        expect(result).not.toContain('PRIVATE_PROVIDER_RESPONSE');
        expect(mock.persist).not.toHaveBeenCalled();
        expect(mock.analytics).not.toHaveBeenCalled();
    });
});
