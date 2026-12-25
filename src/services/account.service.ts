import 'server-only';
import { Types } from 'mongoose';
import {
    anonymiseUser,
} from '@/db/repositories/user.repository';
import { activeProfileCity, activeProfileState, readOwnerProfile, updateOwnerProfile, type OwnerProfileRecord } from '@/db/repositories/owner-profile.repository';
import { readOwnerNotificationPreferences, updateOwnerNotificationPreferences } from '@/db/repositories/owner-notification-preferences.repository';
import { enablesNewOptionalDelivery, notificationPreferenceRevision } from '@/lib/notification-owner-revision';
import { ownerProfileRevision } from '@/lib/owner-profile-revision';
import { ConflictError, NotFoundError, StaleDataError } from '@/lib/action-helpers';
import { buildAccountExport } from '@/services/account-export.service';
import { logger } from '@/lib/logger';
import { cleanupClosureSavedItems } from '@/services/closure-saved-cleanup.service';
import type { UpdateProfileInput, NotificationPreferencesInput } from '@/schemas/auth.schema';

export interface ProfileScreenData {
    name: string;
    email: string;
    emailVerified: boolean;
    phoneVerified: boolean;
    revision: string;
    preferencesRevision: string;
    phone: string;
    stateId: string;
    cityId: string;
    currentQualification: string;
    passingYear?: number;
    gender: string;
    category: string;
    preferences: {
        channels: ('email' | 'whatsapp' | 'sms' | 'in_app')[];
        examAlerts: boolean;
        admissionAlerts: boolean;
        savedCollegeUpdates: boolean;
        marketing: boolean;
    };
}

/** Current account projection; unavailable is not a default profile. */
export async function getProfileScreenData(userId: string): Promise<ProfileScreenData> {
    const user = await readOwnerProfile(userId);
    if (!user) throw new NotFoundError('Account profile is unavailable.');
    const prefs = user.notificationPreferences;
    const dateRecorded = (value: unknown) => value instanceof Date && Number.isFinite(value.getTime());
    return {
        name: user.name,
        email: user.email,
        emailVerified: dateRecorded(user.emailVerified),
        phoneVerified: Boolean(user.phone && dateRecorded(user.phoneVerified)),
        revision: ownerProfileRevision(user),
        preferencesRevision: notificationPreferenceRevision(user),
        phone: user.phone ?? '',
        stateId: user.profile?.state ? String(user.profile.state) : '',
        cityId: user.profile?.city ? String(user.profile.city) : '',
        currentQualification: user.profile?.currentQualification ?? '',
        passingYear: user.profile?.passingYear,
        gender: user.profile?.gender ?? '',
        category: user.profile?.category ?? '',
        preferences: {
            channels: (['email','whatsapp','sms','in_app'] as const).filter(channel => Array.isArray(prefs?.channels) && prefs.channels.includes(channel)),
            examAlerts: prefs?.examAlerts === true,
            admissionAlerts: prefs?.admissionAlerts === true,
            savedCollegeUpdates: prefs?.savedCollegeUpdates === true,
            marketing: prefs?.marketing === true && user.consent?.marketingOptIn === true,
        },
    };
}

export async function saveProfile(userId: string, data: UpdateProfileInput): Promise<string> {
    const previous = await readOwnerProfile(userId);
    if (!previous) throw new NotFoundError('Account profile is unavailable.');
    const priorRevision = ownerProfileRevision(previous);
    if (data.profileRevision && data.profileRevision !== priorRevision) throw new StaleDataError('Your profile changed elsewhere. Reload before saving.');
    const prior = previous.profile ?? {};
    const next: OwnerProfileRecord = { ...previous, profile: { ...previous.profile } };
    const set: Record<string, unknown> = {};
    const unset: Record<string, 1> = {};
    const state = data.stateId === undefined ? String(prior.state ?? '') : data.stateId.toLowerCase();
    const priorState = String(prior.state ?? '');
    const stateChanged = state !== priorState;
    if (stateChanged && state && !await activeProfileState(state)) throw new ConflictError('The selected state is not currently available.');
    // Changing/clearing state without a new explicit city clears the old city.
    const city = data.cityId === undefined ? (stateChanged ? '' : String(prior.city ?? '')) : data.cityId.toLowerCase();
    const priorCity = String(prior.city ?? '');
    if (city && (stateChanged || city !== priorCity) && (!state || (!stateChanged && !await activeProfileState(state)) || !await activeProfileCity(city, state))) {
        throw new ConflictError('Choose a city belonging to the selected active state, or clear the city.');
    }
    if (stateChanged) {
        if (state) { const value = new Types.ObjectId(state); set['profile.state'] = value; next.profile.state = value; }
        else { unset['profile.state'] = 1; delete next.profile.state; }
    }
    if (city !== priorCity) {
        if (city) { const value = new Types.ObjectId(city); set['profile.city'] = value; next.profile.city = value; }
        else { unset['profile.city'] = 1; delete next.profile.city; }
    }
    for (const field of ['currentQualification', 'gender', 'category'] as const) {
        const value = data[field];
        if (value === undefined || value === prior[field]) continue;
        if (value) { set[`profile.${field}`] = value; next.profile[field] = value; }
        else { unset[`profile.${field}`] = 1; delete next.profile[field]; }
    }
    if (data.passingYear !== undefined && data.passingYear !== prior.passingYear) {
        if (data.passingYear === null) { unset['profile.passingYear'] = 1; delete next.profile.passingYear; }
        else { set['profile.passingYear'] = data.passingYear; next.profile.passingYear = data.passingYear; }
    }
    if (data.name !== previous.name) { set.name = data.name; next.name = data.name; }
    if (data.phone !== undefined && data.phone !== (previous.phone ?? '')) {
        if (data.phone) { set.phone = data.phone; next.phone = data.phone; }
        else { unset.phone = 1; delete next.phone; }
        set.phoneVerified = null;
        next.phoneVerified = null;
    }
    if (!Object.keys(set).length && !Object.keys(unset).length) return priorRevision;
    if (!await updateOwnerProfile(userId, previous, set, unset)) throw new StaleDataError('Your profile changed elsewhere or is unavailable. Reload before saving.');
    return ownerProfileRevision(next);
}

export async function saveNotificationPreferences(
    userId: string,
    data: NotificationPreferencesInput,
): Promise<string> {
    const previous = await readOwnerNotificationPreferences(userId);
    if (!previous) throw new NotFoundError('Current account preferences are unavailable.');
    const revision = notificationPreferenceRevision(previous);
    if ((data.preferencesRevision !== undefined && data.preferencesRevision !== revision)
        || (data.preferencesRevision === undefined && enablesNewOptionalDelivery(previous, data))) {
        throw new StaleDataError('Preferences changed or need a current confirmation. Reload your profile before saving.');
    }
    if (!await updateOwnerNotificationPreferences(userId, previous, data)) {
        throw new StaleDataError('Preferences changed or the account is unavailable. Reload before trying again.');
    }
    return notificationPreferenceRevision({ notificationPreferences: data, consent: { marketingOptIn: data.marketing } });
}

/* --------------------------- export and deletion -------------------------- */

/** Backward-compatible internal entry point for the bounded owner snapshot. */
export async function buildDataExport(userId: string): Promise<string> {
    return (await buildAccountExport(userId)).json;
}

/**
 * Closes an account: the row is anonymised rather than removed so leads and
 * bookings keep their references, and the shortlist is purged.
 */
export async function closeAccount(userId: string): Promise<{ savedCleanupPending: boolean }> {
    const ticket = await anonymiseUser(userId);
    // Closure already committed. Never report a false closure failure if a
    // later strictly scoped cleanup could not finish; its durable marker stays.
    try {
        const cleanup = await cleanupClosureSavedItems(ticket);
        return { savedCleanupPending: cleanup !== 'completed' };
    } catch {
        logger.warn('account.saved_closure_cleanup_pending');
        return { savedCleanupPending: true };
    }
}
