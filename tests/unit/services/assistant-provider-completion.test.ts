import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/env', async importOriginal => {
    const actual = await importOriginal<typeof import('@/lib/env')>();
    return { ...actual, env: { ...actual.env, AI_PROVIDER: 'nvidia', AI_MODEL: 'test-model', NVIDIA_API_KEY: 'synthetic-test-key' } };
});
vi.mock('@/services/settings.service', () => ({
    getSettings: vi.fn().mockResolvedValue({}),
    readBool: (_settings: unknown, _key: string, fallback: boolean) => fallback,
    readString: (_settings: unknown, _key: string, fallback: string) => fallback,
}));
vi.mock('@/db/repositories/settings.repository', () => ({ findSettingValue: vi.fn().mockResolvedValue(null) }));
vi.mock('@/db/repositories/content.repository', () => ({
    searchArticlePassages: vi.fn().mockResolvedValue([]), searchFaqPassages: vi.fn().mockResolvedValue([]),
    searchNewsPassages: vi.fn().mockResolvedValue([]), searchResourcePassages: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/services/search.service', () => ({ globalSearch: vi.fn().mockResolvedValue({ groups: [] }) }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));
import { streamAssistant } from '@/services/ai.service';
const event = (text: string, reason: string | null = null) => `data: ${JSON.stringify({ choices: [{ delta: { content: text }, finish_reason: reason }] })}\n\n`;
const question = 'How can I prepare for admissions?';
async function all(stream: AsyncIterable<string>) {
    let answer = '';
    for await (const chunk of stream) answer += chunk;
    return answer;
}
afterEach(() => vi.unstubAllGlobals());

describe('provider completion evidence', () => {
    it('reports actual complete live model only on explicit terminal event', async () => {
        const fetch = vi.fn().mockResolvedValue(new Response(event('This is a complete answer. ') + ': heartbeat\n\n' + event('Review the official notice.', 'stop') + 'data: [DONE]\n\n'));
        vi.stubGlobal('fetch', fetch);
        const result = await streamAssistant({ question });
        expect(await all(result.textStream)).toContain('Review the official notice.');
        expect(result.completion).toMatchObject({ provider: 'nvidia', mode: 'general-model' });
        expect(fetch).toHaveBeenCalledTimes(1);
    });
    it('uses truthful fallback if provider ends before a complete answer is emitted', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(event('short partial'))));
        const result = await streamAssistant({ question });
        expect(await all(result.textStream)).not.toContain('short partial');
        expect(result.completion).toMatchObject({ provider: 'mock', mode: 'general-fallback' });
    });
    it('rejects an interrupted live stream after tokens were emitted, instead of completing/persisting it', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(event('Partial sentence. '))));
        const result = await streamAssistant({ question });
        await expect(all(result.textStream)).rejects.toThrow('Assistant response interrupted');
    });
    it('rejects provider length-truncated response after tokens were emitted', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(event('Partial sentence. ') + event('', 'length') + 'data: [DONE]\n\n')));
        const result = await streamAssistant({ question });
        await expect(all(result.textStream)).rejects.toThrow('Assistant response interrupted');
    });
});
