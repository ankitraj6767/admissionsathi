import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ update: vi.fn(), connect: vi.fn(), exec: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/system.model', () => ({ AiConversation: { updateOne: mock.update } }));
import { appendAiMessages } from '@/db/repositories/system.repository';
import { resolveAiSession, aiConversationFilter } from '@/lib/ai-session-access';

const access = resolveAiSession({ userId: '507f1f77bcf86cd799439011' }).access;
const message = [{ role: 'user', content: 'private' }];
const meta = { provider: 'mock', model: 'model' };

beforeEach(() => {
    vi.resetAllMocks();
    mock.update.mockReturnValue({ exec: mock.exec });
});
describe('scoped conversation atomic writes', () => {
    it('writes identity, consent and version only on insert with exact match in filter', async () => {
        mock.exec.mockResolvedValue({ acknowledged: true, matchedCount: 0, upsertedCount: 1 });
        expect(await appendAiMessages(access, message, meta)).toBe(true);
        const filter = aiConversationFilter(access);
        expect(mock.update).toHaveBeenCalledWith(filter, {
            $push: { messages: { $each: message } }, $set: meta, $setOnInsert: filter,
        }, { upsert: true, runValidators: true });
    });
    it('on duplicate first-write race retries one exact scoped non-upsert and accepts same-owner match', async () => {
        mock.exec.mockRejectedValueOnce({ code: 11000 }).mockResolvedValueOnce({ acknowledged: true, matchedCount: 1 });
        expect(await appendAiMessages(access, message, meta)).toBe(true);
        expect(mock.update).toHaveBeenCalledTimes(2);
        expect(mock.update.mock.lastCall?.[0]).toEqual(aiConversationFilter(access));
        expect(mock.update.mock.lastCall?.[1]).not.toHaveProperty('$setOnInsert');
        expect(mock.update.mock.lastCall?.[2]).toEqual({ runValidators: true });
    });
    it('rejects foreign or legacy duplicate instead of relaxing owner scope or retrying unscoped', async () => {
        mock.exec.mockRejectedValueOnce({ code: 11000 }).mockResolvedValueOnce({ acknowledged: true, matchedCount: 0 });
        expect(await appendAiMessages(access, message, meta)).toBe(false);
        expect(mock.update).toHaveBeenCalledTimes(2);
        expect(mock.update.mock.lastCall?.[0]).toEqual(aiConversationFilter(access));
    });
    it('propagates real failures, never retries unscoped', async () => {
        mock.exec.mockRejectedValue(new Error('database down'));
        await expect(appendAiMessages(access, message, meta)).rejects.toThrow('database down');
        expect(mock.update).toHaveBeenCalledTimes(1);
    });
});
