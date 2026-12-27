import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionActor } from '@/lib/auth/rbac';

const mocks = vi.hoisted(() => ({
    list: vi.fn(), count: vi.fn(), turns: vi.fn(), names: vi.fn(),
}));
vi.mock('@/db/repositories/system.repository', () => ({
    listRecentAiConversations: mocks.list,
    countAiConversations: mocks.count,
    aggregateAiConversationTurns: mocks.turns,
    appendAiMessages: vi.fn(),
}));
vi.mock('@/db/repositories/user.repository', () => ({ listUserNamesByIds: mocks.names }));

import { getAiStats, listRecentConversations } from '@/services/ai.service';

const actor: SessionActor = {
    id: '507f1f77bcf86cd799439011', name: 'Test staff', email: 'staff@example.org',
    roles: ['admin'], permissions: ['ai.manage'],
};
beforeEach(() => {
    vi.resetAllMocks();
    mocks.list.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);
    mocks.turns.mockResolvedValue(0);
    mocks.names.mockResolvedValue([]);
});

describe('admin AI conversation reporting', () => {
    it.each([null, { ...actor, roles: ['student'] }, { ...actor, permissions: [] }])(
        'denies missing staff or permission before any reporting or user-name lookup (%j)',
        async (unauthorized) => {
            await expect(listRecentConversations(unauthorized)).rejects.toThrow('permission');
            await expect(getAiStats(unauthorized)).rejects.toThrow('permission');
            for (const fn of Object.values(mocks)) expect(fn).not.toHaveBeenCalled();
        },
    );
    it('preserves displayed excerpt formatting, flags, count and label for allowed users', async () => {
        const now = new Date();
        mocks.list.mockResolvedValue([{
            _id: actor.id, sessionId: 'synthetic-session', user: actor.id,
            firstQuestion: 'q'.repeat(300), lastAnswer: '<b>answer</b>  text',
            turns: 4, flagged: true, sourceCount: 2, provider: 'mock', model: 'model',
            handedOffToCounsellor: true, createdAt: now, updatedAt: now,
        }]);
        mocks.names.mockResolvedValue([{ _id: actor.id, name: '', email: 'student@example.org' }]);
        const [row] = await listRecentConversations(actor, 25);
        expect(row).toEqual({
            id: actor.id, sessionId: 'synthetic-session', turns: 4,
            firstQuestion: 'q'.repeat(159) + '…', lastAnswer: 'answer text',
            provider: 'mock', model: 'model', handedOff: true, flagged: true,
            identified: true, sourceCount: 2, userLabel: 'student@example.org',
            createdAt: now, updatedAt: now,
        });
        expect(mocks.names).toHaveBeenCalledWith([actor.id]);
    });
    it('retains the four exact counter definitions', async () => {
        mocks.count.mockResolvedValueOnce(10).mockResolvedValueOnce(3).mockResolvedValueOnce(5);
        mocks.turns.mockResolvedValue(40);
        await expect(getAiStats(actor)).resolves.toEqual({ conversations: 10, turns: 40, handedOff: 3, last7Days: 5 });
        expect(mocks.count.mock.calls).toEqual([[{}], [{ handedOffToCounsellor: true }], [{ createdAt: { $gte: expect.any(Date) } }]]);
    });
});
