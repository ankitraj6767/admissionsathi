import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { SiteSetting, type SiteSettingDoc } from '@/db/models/site.model';
import { ConflictError } from '@/lib/action-helpers';
import { aggregateLean, findLean, findOneLean } from './base.repository';

export type SettingsMap = Record<string, unknown>;
// Ordinary query equality also matches legacy arrays containing false. Require
// the exact scalar non-secret flag at every display/edit boundary.
const explicitNonSecret = { $eq: ['$isSecret', false] };
const scalarSettingKey = { $eq: [{ $type: '$key' }, 'string'] };

/** All public settings as a flat key → value map. */
export async function getPublicSettings(): Promise<SettingsMap> {
    const rows = await findLean<SiteSettingDoc>(
        SiteSetting,
        { isPublic: true, isSecret: false, $expr: { $and: [explicitNonSecret, scalarSettingKey, { $eq: ['$isPublic', true] }] } },
        { projection: { _id: 0, key: 1, value: 1 }, limit: 500, sort: { displayOrder: 1 } },
    );
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function getSettingsByGroup(group: string): Promise<SiteSettingDoc[]> {
    return findLean<SiteSettingDoc>(SiteSetting, { group }, { sort: { displayOrder: 1 }, limit: 200 });
}

export type AdminSettingEditorRow = Pick<SiteSettingDoc, 'key' | 'group' | 'label' | 'description' | 'valueType' | 'value' | 'isSecret'>;
/** The database masks secrets, including malformed/unknown privacy flags. */
export async function getAllSettings(): Promise<AdminSettingEditorRow[]> {
    return aggregateLean<AdminSettingEditorRow>(SiteSetting, [
        { $match: { $expr: scalarSettingKey } },
        { $sort: { displayOrder: 1, _id: 1 } },
        { $limit: 500 },
        { $project: {
            _id: 0, key: 1, group: 1, label: 1, description: 1, valueType: 1,
            isSecret: { $cond: [explicitNonSecret, false, true] },
            value: { $cond: [explicitNonSecret, '$value', null] },
        } },
    ]);
}

/**
 * Definitions an admin is allowed to edit.
 * Secrets are excluded here rather than in the caller so a submitted payload can
 * never reach a secret row.
 */
export type EditableSettingDefinition = Pick<SiteSettingDoc, 'key' | 'value' | 'valueType' | 'label' | 'isSecret'>;
export async function listEditableSettings(): Promise<EditableSettingDefinition[]> {
    return findLean<SiteSettingDoc>(
        SiteSetting,
        { isSecret: false, $expr: { $and: [explicitNonSecret, scalarSettingKey] } },
        { sort: { displayOrder: 1, _id: 1 }, limit: 500, projection: { _id: 0, key: 1, value: 1, valueType: 1, label: 1, isSecret: 1 } },
    );
}

/**
 * Raw value of a single setting, including non-public ones.
 * Used for server-side settings (like the AI system prompt) that must never be
 * exposed through the public settings map.
 */
export async function findSettingValue(key: string): Promise<unknown> {
    const row = await findOneLean<SiteSettingDoc>(SiteSetting, { key }, { projection: { value: 1 } });
    return row?.value;
}

/** Exact private operational setting. Search by key alone so a present
 * but malformed row is never mistaken for a truly absent setting. */
export type LeadAutoAssignmentSetting = Pick<SiteSettingDoc, 'key' | 'value' | 'valueType' | 'isPublic' | 'isSecret'>;
export function listLeadAutoAssignmentSettingRows(): Promise<LeadAutoAssignmentSetting[]> {
    return findLean<SiteSettingDoc>(SiteSetting, { key: 'features.leadAutoAssign' }, {
        limit: 2,
        sort: { _id: 1 },
        projection: { _id: 0, key: 1, value: 1, valueType: 1, isPublic: 1, isSecret: 1 },
    });
}

export async function upsertSetting(
    key: string,
    value: unknown,
    updatedBy?: string,
): Promise<void> {
    await connectToDatabase();
    const result = await SiteSetting.updateOne(
        { key, isSecret: false, $expr: { $and: [explicitNonSecret, scalarSettingKey] } },
        { $set: { value, updatedBy } },
    ).exec();
    if (!result.acknowledged) throw new Error('Setting write was not acknowledged.');
    if (result.matchedCount !== 1) {
        throw new ConflictError('Setting is no longer editable. Reload before trying again.');
    }
}
