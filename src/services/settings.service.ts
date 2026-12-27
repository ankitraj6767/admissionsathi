import 'server-only';
import { cache } from 'react';
import { isDeepStrictEqual } from 'node:util';
import { ConflictError } from '@/lib/action-helpers';
import {
    getPublicSettings,
    listEditableSettings,
    listLeadAutoAssignmentSettingRows,
    upsertSetting,
} from '@/db/repositories/settings.repository';
import { SETTING_DEFAULTS } from '@/config/settings-schema';
import { sanitizePublicSettings, publicPhoneContact, publicEmailContact, publicWhatsappContact } from '@/lib/public-settings';
import { readSubmittedSettingValue } from '@/lib/settings-payload';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import { markReadFailure, withHealthyReads } from '@/lib/db-read-context';
import { logger } from '@/lib/logger';

export type PublicSettings = Record<string, unknown>;

export async function readPublicSettings(): Promise<PublicSettings> {
    try {
        const stored = await withHealthyReads(getPublicSettings);
        return sanitizePublicSettings({ ...SETTING_DEFAULTS, ...stored });
    } catch (error) {
        markReadFailure();
        logger.error('settings.load_failed', {
            error: error instanceof Error ? error.message : String(error),
        });
        // An unavailable stored map may have explicitly cleared a channel;
        // default branding/content remain useful, direct contact claims do not.
        return sanitizePublicSettings({ ...SETTING_DEFAULTS, 'contact.phone':'', 'contact.email':'', 'contact.whatsappNumber':'' });
    }
}

// Settings-only consumers include the manifest, auth screens and admin area.
const loadPublicSettings = cached(
    readPublicSettings,
    ['public-settings-v3-safe-contact-channels'],
    { tags: [CACHE_TAGS.settings], revalidate: CACHE_TTL.long },
);

/** Memoised per request, cached across requests via the data cache. */
export const getSettings = cache(async (): Promise<PublicSettings> => loadPublicSettings());

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
    const settings = await getSettings();
    const value = settings[key];
    return (value === undefined || value === null ? fallback : value) as T;
}

export function readSetting<T>(settings: PublicSettings, key: string, fallback: T): T {
    const value = settings[key];
    return (value === undefined || value === null ? fallback : value) as T;
}

export function readBool(settings: PublicSettings, key: string, fallback = false): boolean {
    const value = settings[key];
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') return value === 'true';
    return fallback;
}

export function readNumber(settings: PublicSettings, key: string, fallback = 0): number {
    const value = settings[key];
    const n = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(n) ? n : fallback;
}

export function readString(settings: PublicSettings, key: string, fallback = ''): string {
    const value = settings[key];
    return typeof value === 'string' && value.length > 0 ? value : fallback;
}

/** Operational assignment policy is private, not a public/cacheable
 * display setting. Preserve the configured default only after a successful
 * read confirms genuine absence. A malformed/ambiguous row or failed read
 * must not assign new leads automatically. */
export async function readLeadAutoAssignmentEnabled(): Promise<boolean> {
    try {
        const rows = await withHealthyReads(listLeadAutoAssignmentSettingRows);
        if (!rows.length) return SETTING_DEFAULTS['features.leadAutoAssign'] === true;
        if (rows.length !== 1) return false;
        const row = rows[0];
        return row.key === 'features.leadAutoAssign'
            && row.isPublic === false
            && row.isSecret === false
            && row.valueType === 'boolean'
            && row.value === true;
    } catch {
        logger.warn('lead.auto_assignment_setting_unavailable');
        return false;
    }
}

/* -------------------------------- admin write ----------------------------- */

export type SaveSettingsResult =
    | {
        ok: true;
        updated: number;
        previous: Record<string, unknown>;
        next: Record<string, unknown>;
    }
    | { ok: false; code: 'INVALID_JSON' | 'INVALID_NUMBER'; key: string; label: string }
    | { ok: false; code: 'INVALID_CONTACT'; key: string; label: string; message: string }
    | { ok: false; code: 'WRITE_CONFLICT' | 'WRITE_UNCONFIRMED'; updated: number; previous: Record<string, unknown>; next: Record<string, unknown> };

/**
 * Persists a batch of settings.
 *
 * Iterates the stored, non-secret definitions instead of the submitted keys, so
 * an unknown or secret key in the payload is ignored, and coerces each value to
 * its declared `valueType`. Returns the before/after maps for the audit record.
 */
export async function saveSettings(
    values: Record<string, unknown>,
    actorId?: string,
): Promise<SaveSettingsResult> {
    const definitions = await listEditableSettings();

    const pending: {key:string;value:unknown;previous:unknown}[] = [];
    const previous: Record<string, unknown> = {};
    const next: Record<string, unknown> = {};

    for (const definition of definitions) {
        if (definition.isSecret !== false || typeof definition.key !== 'string') continue;
        const submitted = readSubmittedSettingValue(values, definition.key);
        if (!submitted.found) continue;

        const key = definition.key;
        const raw = submitted.value;

        let value: unknown = raw;
        if (definition.valueType === 'boolean') value = raw === true || raw === 'true' || raw === 'on';
        else if (definition.valueType === 'number') {
            value = Number(raw);
            if(typeof value!=='number'||!Number.isFinite(value))return {ok:false,code:'INVALID_NUMBER',key,label:definition.label};
        }
        else if (definition.valueType === 'json' && typeof raw === 'string') {
            try {
                value = JSON.parse(raw) as unknown;
            } catch {
                return { ok: false, code: 'INVALID_JSON', key, label: definition.label };
            }
        } else if (definition.valueType === 'richtext') {
            // Public settings are rendered as HTML (the footer summary), so the
            // same allow-list that guards resource content has to apply here.
            const { sanitizeRichText } = await import('@/lib/html/sanitize');
            value = sanitizeRichText(raw) ?? '';
        } else value = typeof raw === 'string' ? raw : String(raw ?? '');

        const contactValidator=key==='contact.phone'?publicPhoneContact:key==='contact.email'?publicEmailContact:key==='contact.whatsappNumber'?publicWhatsappContact:null;
        if(contactValidator){
            // Do not rewrite or reject a legacy unchanged contact when editing
            // unrelated settings; cleared contacts intentionally stay blank.
            if(value===definition.value)continue;
            if(typeof value==='string'&&!value.trim())value='';
            else if(!contactValidator(value)){
                const message=key==='contact.whatsappNumber'?'Enter an explicitly configured international WhatsApp number (including country code; no extension).':key==='contact.email'?'Enter one public mailbox without recipient or message parameters.':'Enter one callable support phone number, with an optional explicit extension.';
                return {ok:false,code:'INVALID_CONTACT',key,label:definition.label,message};
            }
        }
        // Compare after type coercion/validation. An unchanged boolean,
        // numeric string or equivalent JSON object is not a write or audit.
        if (isDeepStrictEqual(value, definition.value)) continue;
        pending.push({ key, value, previous: definition.value });
    }

    // Validate the complete requested batch before the first upsert. A later
    // invalid JSON/contact field must not leave earlier settings changed.
    let updated = 0;
    for (const setting of pending) {
        try {
            await upsertSetting(setting.key, setting.value, actorId);
        } catch (error) {
            // Existing writes are serial, not atomic. Report and audit only
            // confirmed prior writes; a transport error may leave the latest
            // write uncertain. The action invalidates and asks for reload.
            return { ok: false, code: error instanceof ConflictError ? 'WRITE_CONFLICT' : 'WRITE_UNCONFIRMED', updated, previous, next };
        }
        previous[setting.key] = setting.previous;
        next[setting.key] = setting.value;
        updated++;
    }
    return { ok: true, updated, previous, next };
}
