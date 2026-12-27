import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { SiteSetting } from '@/db/models/site.model';
import { getAllSettings, getPublicSettings, listEditableSettings, upsertSetting } from '@/db/repositories/settings.repository';
import { saveSettings } from '@/services/settings.service';

const actor = String(new Types.ObjectId());
function row(key: string, value: unknown, overrides: Record<string, unknown> = {}) {
    return { key, value, group: 'general', label: key, valueType: 'string', isPublic: true, isSecret: false, displayOrder: 0, ...overrides };
}
describe('settings dirty save and secret masking against disposable Mongo', () => {
    it('returns only permitted values, masks all secret/malformed flags in Mongo, and strictly guards actual writes', async () => {
        await SiteSetting.collection.insertMany([
            row('public.valid', 'Display'), row('private.valid', 'Private editable', { isPublic: false }),
            row('secret.valid', 'PRIVATE_SECRET', { isSecret: true }), row('secret.array', 'PRIVATE_ARRAY', { isSecret: [false, true] }),
            row('secret.missing', 'PRIVATE_MISSING', { isSecret: undefined }),
            row('public.malformed', 'PRIVATE_PUBLIC_FLAG', { isPublic: [true] }),
        ]);
        const publicMap = await getPublicSettings();
        expect(publicMap).toEqual({ 'public.valid': 'Display' });
        const admin = await getAllSettings();
        expect(admin.filter(item => item.isSecret)).toEqual(expect.arrayContaining([
            expect.objectContaining({ key: 'secret.valid', isSecret: true, value: null }),
            expect.objectContaining({ key: 'secret.array', isSecret: true, value: null }),
            expect.objectContaining({ key: 'secret.missing', isSecret: true, value: null }),
        ]));
        expect(JSON.stringify(admin)).not.toMatch(/PRIVATE_SECRET|PRIVATE_ARRAY|PRIVATE_MISSING/);
        expect((await listEditableSettings()).map(item => item.key).sort()).toEqual(['private.valid', 'public.malformed', 'public.valid']);
        expect(await saveSettings({ 'secret.valid': 'overwritten', 'secret.array': 'overwritten', 'secret.missing': 'overwritten' }, actor)).toMatchObject({ ok: true, updated: 0 });
        for (const key of ['secret.valid', 'secret.array', 'secret.missing', 'does.not.exist']) {
            await expect(upsertSetting(key, 'overwritten', actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        }
        expect((await SiteSetting.collection.findOne({ key: 'secret.array' }))?.value).toBe('PRIVATE_ARRAY');
        // A row whose editability changed between a prior read and write also
        // fails strictly, not a falsely successful mutation.
        await SiteSetting.collection.updateOne({ key: 'public.valid' }, { $set: { isSecret: true } });
        await expect(upsertSetting('public.valid', 'overwritten', actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect((await SiteSetting.collection.findOne({ key: 'public.valid' }))?.value).toBe('Display');
    });
    it('one edited field leaves another administrator’s updated private switch and equivalent values untouched', async () => {
        await SiteSetting.create([
            row('site.name', 'Old tab name'), row('features.leadAutoAssign', true, { valueType: 'boolean', isPublic: false }),
            row('same.json', { a: 1, b: [2, 3] }, { valueType: 'json' }),
            row('same.number', 2, { valueType: 'number' }),
        ]);
        expect(await saveSettings({ 'features.leadAutoAssign': false }, actor)).toMatchObject({ ok: true, updated: 1 });
        const privateBefore = await SiteSetting.findOne({ key: 'features.leadAutoAssign' }).lean();
        const numberBefore = await SiteSetting.findOne({ key: 'same.number' }).lean();
        const jsonBefore = await SiteSetting.findOne({ key: 'same.json' }).lean();
        const result = await saveSettings({ 'site.name': 'New name', 'same.number': '2.0', 'same.json': '{"b":[2,3],"a":1}' }, actor);
        expect(result).toEqual({ ok: true, updated: 1, previous: { 'site.name': 'Old tab name' }, next: { 'site.name': 'New name' } });
        expect(await SiteSetting.findOne({ key: 'features.leadAutoAssign' }).lean()).toEqual(privateBefore);
        expect(await SiteSetting.findOne({ key: 'same.number' }).lean()).toEqual(numberBefore);
        expect(await SiteSetting.findOne({ key: 'same.json' }).lean()).toEqual(jsonBefore);
    });
});
