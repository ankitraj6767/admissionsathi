import { Types, mongo } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { AiConversation } from '@/db/models/system.model';
import { listRecentAiConversations, countAiConversations } from '@/db/repositories/system.repository';
import { getAiStats, listRecentConversations } from '@/services/ai.service';
import type { SessionActor } from '@/lib/auth/rbac';

const actor: SessionActor = {
    id: String(new Types.ObjectId()), name: 'Synthetic admin', email: 'staff@example.org',
    roles: ['admin'], permissions: ['ai.manage'],
};
const now = new Date();
const old = new Date(now.getTime() - 9 * 86400_000);
const messages = [
    { role: 'system', content: 'SYSTEM_INTERMEDIATE_PRIVATE' },
    { role: 'user', content: 'first question', flagged: false },
    { role: 'assistant', content: 'INTERMEDIATE_PRIVATE', flagged: true },
    { role: 'user', content: 'SECOND_QUESTION_PRIVATE' },
    { role: 'assistant', content: '<b> final </b> answer', sources: [{ label: 'private source', url: 'https://example.org/private' }] },
    { role: 'user', content: 'LAST_QUESTION_PRIVATE' },
];
function record(sessionId: string, extras: Record<string, unknown> = {}) {
    return { _id: new Types.ObjectId(), sessionId, anonymousId: 'synthetic-123456', createdAt: now,
        updatedAt: now, messages, provider: 'mock', model: 'synthetic',
        lead: new Types.ObjectId(), tokensUsed: 123, handedOffToCounsellor: true, ...extras };
}

describe('exact BSON consent and projected AI reporting on disposable Mongo', () => {
    it('excludes absent, false, array, string, number and object consent everywhere before limiting', async () => {
        await AiConversation.collection.insertMany([
            record('allowed', { consentGiven: true, updatedAt: old }),
            record('allowed-empty', { consentGiven: true, createdAt: old, updatedAt: old, handedOffToCounsellor: false, messages: [] }),
            record('false', { consentGiven: false }), record('missing'),
            record('array', { consentGiven: [true] }), record('array-mixed', { consentGiven: [false, true] }),
            record('string', { consentGiven: 'true' }), record('number', { consentGiven: 1 }),
            record('null', { consentGiven: null }), record('object', { consentGiven: { value: true } }),
        ]);
        expect(await countAiConversations({ consentGiven: { $ne: false } })).toBe(2);
        expect(await getAiStats(actor)).toEqual({ conversations: 2, turns: 6, handedOff: 1, last7Days: 1 });
        const rows = await listRecentAiConversations(25);
        expect(rows.map(row => row.sessionId).sort()).toEqual(['allowed', 'allowed-empty']);
        const row = rows.find(row => row.sessionId === 'allowed')!;
        expect(row).toMatchObject({ turns: 6, firstQuestion: 'first question', lastAnswer: '<b> final </b> answer', flagged: true, sourceCount: 1 });
        for (const key of ['messages', 'consentGiven', 'lead', 'tokensUsed', 'firstUser', 'lastAssistant']) expect(row).not.toHaveProperty(key);
        expect(JSON.stringify(rows)).not.toMatch(/INTERMEDIATE_PRIVATE|QUESTION_PRIVATE|example.org\/private/);
        const summaries = await listRecentConversations(actor);
        expect(summaries.find(row => row.sessionId === 'allowed')).toMatchObject({ firstQuestion: 'first question', lastAnswer: 'final answer', userLabel: 'Guest · 123456', sourceCount: 1, handedOff: true });
        expect(summaries.find(row => row.sessionId === 'allowed-empty')).toMatchObject({ firstQuestion: '—', lastAnswer: '—', turns: 0, flagged: false, sourceCount: 0 });
        await expect(getAiStats({ ...actor, permissions: [] })).rejects.toThrow('permission');
        expect(await AiConversation.collection.countDocuments()).toBe(10);
    });
    it('preserves newest eligible limit, returning only necessary data on large opted-in synthetic transcripts', async () => {
        const largeMessages = [
            { role: 'user', content: 'q'.repeat(4000) },
            ...Array.from({ length: 38 }, (_, i) => ({ role: i % 2 ? 'user' : 'assistant', content: 'x'.repeat(4000), flagged: i === 15 })),
            { role: 'assistant', content: 'a'.repeat(8000), sources: [{ label: 'Synthetic', url: 'https://example.org/raw' }] },
        ];
        await AiConversation.collection.insertMany(Array.from({ length: 30 }, (_, i) => record('large-' + i, {
            consentGiven: true, messages: largeMessages, updatedAt: new Date(now.getTime() + i),
        })));
        await AiConversation.collection.insertOne(record('excluded-newest', { consentGiven: [true], updatedAt: new Date(now.getTime() + 999) }));
        const base = await AiConversation.collection.find({ $expr: { $eq: ['$consentGiven', true] } }).sort({ updatedAt: -1 }).limit(25).toArray();
        const projected = await listRecentAiConversations(25);
        expect(projected.map(row => row.sessionId)).toEqual(base.map(row => row.sessionId));
        expect(projected.every(row => row.turns === 40 && row.flagged && row.sourceCount === 1)).toBe(true);
        const bytes = (rows: object[]) => rows.reduce((total, row) => total + mongo.BSON.calculateObjectSize(row), 0);
        const before = bytes(base), after = bytes(projected);
        console.log(JSON.stringify({ scenario: '25 opt-in synthetic 40-turn transcripts', fullBsonBytes: before, projectedBsonBytes: after }));
        expect(after).toBeLessThan(before / 10);
    });
});
