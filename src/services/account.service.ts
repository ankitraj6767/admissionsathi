import 'server-only';
import { Types } from 'mongoose';
import {
    anonymiseUser,
    findUserById,
    updateUser,
    updateUserPhone,
} from '@/db/repositories/user.repository';
import { listSavedItemsForUser } from '@/db/repositories/system.repository';
import { listBookingsForUserExport } from '@/db/repositories/counsellor.repository';
import { listLeadsForUser } from '@/db/repositories/lead.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { purgeSavedItems } from '@/services/saved.service';
import type { UpdateProfileInput, NotificationPreferencesInput } from '@/schemas/auth.schema';

export interface ProfileScreenData {
    name: string;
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

/** Profile form defaults, falling back to session values when a field is unset. */
export async function getProfileScreenData(
    userId: string,
    fallbackName: string,
): Promise<ProfileScreenData> {
    const user = await findUserById(userId);

    return {
        name: user?.name ?? fallbackName,
        phone: user?.phone ?? '',
        stateId: user?.profile?.state ? String(user.profile.state) : '',
        cityId: user?.profile?.city ? String(user.profile.city) : '',
        currentQualification: user?.profile?.currentQualification ?? '',
        passingYear: user?.profile?.passingYear,
        gender: user?.profile?.gender ?? '',
        category: user?.profile?.category ?? '',
        preferences: {
            channels:
                (user?.notificationPreferences?.channels as ProfileScreenData['preferences']['channels']) ?? [
                    'email',
                    'in_app',
                ],
            examAlerts: user?.notificationPreferences?.examAlerts ?? true,
            admissionAlerts: user?.notificationPreferences?.admissionAlerts ?? true,
            savedCollegeUpdates: user?.notificationPreferences?.savedCollegeUpdates ?? true,
            marketing: user?.notificationPreferences?.marketing === true && user?.consent?.marketingOptIn === true,
        },
    };
}

const asObjectId = (value?: string) =>
    value && Types.ObjectId.isValid(value) ? value : undefined;

export async function saveProfile(
    userId: string,
    data: UpdateProfileInput,
): Promise<void> {
    await updateUser(userId, {
        name: data.name,
        'profile.state': asObjectId(data.stateId),
        'profile.city': asObjectId(data.cityId),
        'profile.currentQualification': data.currentQualification,
        'profile.passingYear': data.passingYear,
        'profile.gender': data.gender,
        'profile.category': data.category,
        updatedBy: userId,
    });
    if (data.phone !== undefined) await updateUserPhone(userId, data.phone);
}

export async function saveNotificationPreferences(
    userId: string,
    data: NotificationPreferencesInput,
): Promise<void> {
    await updateUser(userId, { notificationPreferences: data, 'consent.marketingOptIn': data.marketing });
}

/* --------------------------- export and deletion -------------------------- */

/** Everything the platform holds for one account, as portable JSON. */
export async function buildDataExport(userId: string): Promise<string> {
    const [user, saved, leads, bookings] = await Promise.all([
        findUserById(userId),
        listSavedItemsForUser(userId, { limit: 500 }),
        listLeadsForUser(userId),
        listBookingsForUserExport(userId),
    ]);

    return JSON.stringify(
        {
            exportedAt: new Date().toISOString(),
            account: user ? toPlain({ ...user, passwordHash: undefined }) : null,
            savedItems: toPlain(saved),
            enquiries: toPlain(leads),
            counsellingBookings: toPlain(bookings),
            note: 'Enquiries made as a guest or before account ownership was recorded are not automatically linked by email.',
        },
        null,
        2,
    );
}

/**
 * Closes an account: the row is anonymised rather than removed so leads and
 * bookings keep their references, and the shortlist is purged.
 */
export async function closeAccount(userId: string): Promise<void> {
    await anonymiseUser(userId);
    await purgeSavedItems(userId);
}
