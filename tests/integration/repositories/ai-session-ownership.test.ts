import { describe, expect, it, beforeAll } from 'vitest';
import { Types } from 'mongoose';
import { AiConversation } from '@/db/models/system.model';
import { appendAiMessages } from '@/db/repositories/system.repository';
import { resolveAiSession, type AiConversationAccess } from '@/lib/ai-session-access';

const owner = String(new Types.ObjectId());
const other = String(new Types.ObjectId());
const message = (content: string) => [{ role: 'user', content, createdAt: new Date() }];
const meta = { provider: 'mock', model: 'mock' };
beforeAll(async () => { await AiConversation.init(); });

describe('atomic assistant ownership', () => {
    it('writes only exact owner, and concurrent first writes both append to the same single row', async () => {
        const { access } = resolveAiSession({ userId: owner });
        const results = await Promise.all([
            appendAiMessages(access, message('first'), meta),
            appendAiMessages(access, message('second'), meta),
        ]);
        expect(results).toEqual([true, true]);
        expect(await AiConversation.countDocuments({ sessionId: access.sessionId })).toBe(1);
        const foreign: AiConversationAccess = { sessionId: access.sessionId, owner: { kind: 'account', userId: other } };
        expect(await appendAiMessages(foreign, message('FOREIGN'), meta)).toBe(false);
        expect(await appendAiMessages({ sessionId: access.sessionId, owner: { kind: 'guest', anonymousId: 'anon' } }, message('GUEST'), meta)).toBe(false);
        const stored = await AiConversation.findOne({ sessionId: access.sessionId }).lean().orFail();
        expect(String(stored.user)).toBe(owner);
        expect(stored.ownershipVersion).toBe(1);
        expect(stored.messages.map(m => m.content).sort()).toEqual(['first', 'second']);
    });
    it('blocks legacy and nonconsented rows even with matching owner, without changing records', async () => {
        const { access } = resolveAiSession({ userId: owner });
        await AiConversation.create({ sessionId: access.sessionId, user: owner, consentGiven: true, messages: message('legacy') });
        expect(await appendAiMessages(access, message('NEW'), meta)).toBe(false);
        expect((await AiConversation.findOne({ sessionId: access.sessionId }).lean().orFail()).messages.map(m => m.content)).toEqual(['legacy']);
        const otherAccess = resolveAiSession({ userId: owner }).access;
        await AiConversation.create({ sessionId: otherAccess.sessionId, user: owner, ownershipVersion: 1, consentGiven: false, messages: [] });
        expect(await appendAiMessages(otherAccess, message('NEW'), meta)).toBe(false);
    });
    it('binds guests to exact tracking scope without storing capability or promoting guest to registered account', async () => {
        const first = resolveAiSession({ anonymousId: 'guest-a' });
        expect(await appendAiMessages(first.access, message('guest'), meta)).toBe(true);
        expect(await appendAiMessages({ sessionId: first.access.sessionId, owner: { kind: 'guest', anonymousId: 'guest-b' } }, message('FOREIGN'), meta)).toBe(false);
        expect(await appendAiMessages({ sessionId: first.access.sessionId, owner: { kind: 'account', userId: owner } }, message('ACCOUNT'), meta)).toBe(false);
        const row = await AiConversation.findOne({ sessionId: first.access.sessionId }).lean().orFail();
        expect(row.user).toBeNull();
        expect(row.anonymousId).toBe('guest-a');
        expect(row.messages).toHaveLength(1);
        expect(JSON.stringify(row)).not.toContain(first.proof);
    });
});
