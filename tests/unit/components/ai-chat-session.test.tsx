// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/analytics/client', () => ({ getAnonymousId: () => 'tracking-id' }));
import { useAiChat } from '@/hooks/use-ai-chat';

function response(meta: Record<string, unknown>, answer = 'Answered') {
    const event = (name: string, data: unknown) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
    return new Response(event('meta', meta) + event('delta', { text: answer }) + event('done', { sessionId: meta.sessionId, mode: 'general-fallback' }));
}
afterEach(() => { vi.unstubAllGlobals(); });

describe('assistant browser thread capability', () => {
    it('reuses in-memory proof, resets old visible transcript on rejected continuation, and clears capability on new chat', async () => {
        const fetch = vi.fn()
            .mockResolvedValueOnce(response({ sessionId: 'first', sessionProof: 'proof-one', grounded: true }))
            .mockResolvedValueOnce(response({ sessionId: 'second', sessionProof: 'proof-two', grounded: true, restarted: true }, 'Fresh answer'))
            .mockResolvedValueOnce(response({ sessionId: 'third', sessionProof: 'proof-three', grounded: true }));
        vi.stubGlobal('fetch', fetch);
        const { result } = renderHook(() => useAiChat({ consent: true }));
        await act(async () => { await result.current.ask('First question'); });
        expect(result.current.messages.map(m => m.content)).toEqual(['First question', 'Answered']);
        await act(async () => { await result.current.ask('Second question'); });
        const second = JSON.parse(fetch.mock.calls[1][1].body);
        expect(second).toMatchObject({ sessionId: 'first', sessionProof: 'proof-one' });
        expect(result.current.restarted).toBe(true);
        expect(result.current.messages.map(m => m.content)).toEqual(['Second question', 'Fresh answer']);
        expect(localStorage.getItem('proof-one')).toBeNull();
        act(() => result.current.reset());
        await act(async () => { await result.current.ask('Third question'); });
        const third = JSON.parse(fetch.mock.calls[2][1].body);
        expect(third).not.toHaveProperty('sessionId');
        expect(third).not.toHaveProperty('sessionProof');
        expect(third.history).toEqual([]);
        expect(result.current.restarted).toBe(false);
    });
});
