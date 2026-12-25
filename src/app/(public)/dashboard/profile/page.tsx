import { MailboxVerificationRequest } from '@/components/dashboard/mailbox-verification-request';
import { mailboxVerificationProviderReady } from '@/services/mailbox-verification.service';
import { ProfileForms } from '@/components/dashboard/profile-forms';
import { requireAuthPage } from '@/lib/auth/session';
import { getProfileScreenData } from '@/services/account.service';
import { isStaff } from '@/lib/auth/rbac';
import { DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { DashboardReadUnavailable } from '@/components/dashboard/dashboard-read-unavailable';
import { readDashboardSection } from '@/lib/dashboard-read-health';
import { listStates } from '@/db/repositories/geo.repository';

export default async function ProfilePage() {
    const actor = await requireAuthPage();

    const [profile, states] = await Promise.all([
        readDashboardSection(() => getProfileScreenData(actor.id)),
        listStates({ limit: 40 }),
    ]);
    if (!profile || profile.email !== actor.email) return (
        <div className="space-y-4">
            <DashboardIntro title="Your account settings" description="Your current profile could not be confirmed. No settings have been changed." />
            <DashboardReadUnavailable title="Could not load your account profile" />
        </div>
    );
    const emailVerified = profile.emailVerified;

    return (
        <div className="space-y-4">
        {!emailVerified ? <MailboxVerificationRequest available={mailboxVerificationProviderReady()}/> : null}
        <ProfileForms
            contact={{
                email: actor.email,
                emailVerified,
                phoneVerified: profile.phoneVerified,
            }}
            canCloseAccount={!isStaff(actor)}
            profileRevision={profile.revision}
            preferencesRevision={profile.preferencesRevision}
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
