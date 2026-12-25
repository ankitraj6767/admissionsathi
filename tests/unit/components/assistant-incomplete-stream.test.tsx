// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/analytics/client', () => ({ getAnonymousId: () => 'analytics-id' }));
import { useAiChat } from '@/hooks/use-ai-chat';
const event = (name: string, data: unknown) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const meta = event('meta', { sessionId: 'session', sessionProof: 'proof', grounded: true });
afterEach(() => vi.unstubAllGlobals());

describe('assistant incomplete response', () => {
    it('does not mark a closed stream without done as a successful response', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(meta + event('delta', { text: 'Partial unsafe answer' }))));
        const { result } = renderHook(() => useAiChat());
        await act(async () => { await result.current.ask('College advice'); });
        expect(result.current.status).toBe('error');
        expect(result.current.messages.map(message => message.role)).toEqual(['user']);
        expect(result.current.error?.message).toContain('did not finish');
    });
    it('validates citations and completion provenance, discarding fabricated or null data', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(meta + event('delta', { text: 'Complete' }) +
            event('sources', { sources: [{ label: 'Unsafe', url: '//evil.test' }, null] }) +
            event('done', { sessionId: 'session', mode: 'source-model' }))));
        const { result } = renderHook(() => useAiChat());
        await act(async () => { await result.current.ask('College advice'); });
        expect(result.current.status).toBe('idle');
        expect(result.current.messages[1]).toMatchObject({ content: 'Complete', mode: 'general-model', sources: [] });
        expect(result.current.uncertain).toBe(true);
    });
});
