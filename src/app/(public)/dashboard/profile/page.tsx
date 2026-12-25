import { MailboxVerificationRequest } from '@/components/dashboard/mailbox-verification-request';
import { mailboxVerificationProviderReady } from '@/services/mailbox-verification.service';
import { ProfileForms } from '@/components/dashboard/profile-forms';
import { requireAuthPage } from '@/lib/auth/session';
import { getProfileScreenData } from '@/services/account.service';
import { isStaff } from '@/lib/auth/rbac';
import { findUserContact } from '@/db/repositories/user.repository';
import { listStates } from '@/db/repositories/geo.repository';

export default async function ProfilePage() {
    const actor = await requireAuthPage();

    const [profile, states, contact] = await Promise.all([
        getProfileScreenData(actor.id, actor.name),
        listStates({ limit: 40 }),
        findUserContact(actor.id),
    ]);

    const emailVerified = contact?.email === actor.email && contact.emailVerified instanceof Date && Number.isFinite(contact.emailVerified.getTime());

    return (
        <div className="space-y-4">
        {!emailVerified ? <MailboxVerificationRequest available={contact?.email === actor.email && mailboxVerificationProviderReady()}/> : null}
        <ProfileForms
            contact={{
                email: actor.email,
                emailVerified,
                phoneVerified: Boolean(profile.phone && contact?.phone === profile.phone && contact.phoneVerified instanceof Date && Number.isFinite(contact.phoneVerified.getTime())),
            }}
            canCloseAccount={!isStaff(actor)}
            states={states.map((state) => ({ label: state.name, value: String(state._id) }))}
            defaults={{
                name: profile.name,
                phone: profile.phone,
                stateId: profile.stateId,
                cityId: profile.cityId,
                currentQualification: profile.currentQualification,
                passingYear: profile.passingYear,
                gender: profile.gender,
                category: profile.category,
            }}
            preferences={profile.preferences}
        />
        </div>
    );
}
