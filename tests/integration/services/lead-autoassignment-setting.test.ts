import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { SiteSetting } from '@/db/models/site.model';
import { listLeadAutoAssignmentSettingRows, getPublicSettings } from '@/db/repositories/settings.repository';
import { readLeadAutoAssignmentEnabled, saveSettings } from '@/services/settings.service';

const key = 'features.leadAutoAssign';
const row = { key, group: 'features', label: 'Auto assign', value: true, valueType: 'boolean', isPublic: false, isSecret: false, displayOrder: 64 };
describe('private lead autoassignment control on disposable Mongo', () => {
    it('reads actual admin-saved boolean changes instantly, unaffected by the public cache', async () => {
        expect(await readLeadAutoAssignmentEnabled()).toBe(true);
        await SiteSetting.create(row);
        expect(Object.hasOwn(await getPublicSettings(), key)).toBe(false);
        expect(await readLeadAutoAssignmentEnabled()).toBe(true);
        const actorId = String(new Types.ObjectId());
        expect(await saveSettings({ [key]: false }, actorId)).toMatchObject({ ok: true, updated: 1 });
        expect(await readLeadAutoAssignmentEnabled()).toBe(false);
        expect(await saveSettings({ [key]: true }, actorId)).toMatchObject({ ok: true, updated: 1 });
        expect(await readLeadAutoAssignmentEnabled()).toBe(true);
        expect(await listLeadAutoAssignmentSettingRows()).toEqual([{ key, value: true, valueType: 'boolean', isPublic: false, isSecret: false }]);
    });
    it('does not treat malformed raw BSON as absent or true, regardless of Mongoose coercion', async () => {
        for (const overrides of [
            { value: 'true' }, { value: [true] }, { value: null }, { value: 1 },
            { valueType: 'string' }, { isPublic: true }, { isSecret: true }, { isPublic: [false] },
            { key: [key] }, { value: undefined },
        ]) {
            await SiteSetting.collection.deleteMany({});
            const doc = { ...row, ...overrides };
            if (overrides.value === undefined && Object.hasOwn(overrides, 'value')) delete (doc as Partial<typeof doc>).value;
            await SiteSetting.collection.insertOne(doc);
            expect(await readLeadAutoAssignmentEnabled(), JSON.stringify(overrides)).toBe(false);
        }
        await SiteSetting.collection.deleteMany({});
        expect(await readLeadAutoAssignmentEnabled()).toBe(true);
    });
});
