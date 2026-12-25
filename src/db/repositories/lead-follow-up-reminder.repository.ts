import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { Notification } from '@/db/models/system.model';

/** Only old queued staff/in-app reminders of this exact lead and time.
 * Already claimed or sent history cannot be recalled. */
export async function cancelQueuedLeadFollowUpReminders(leadId: string, prior: Date): Promise<void> {
    if (!/^[a-f0-9]{24}$/i.test(leadId) || !Number.isFinite(prior.getTime())) return;
    await connectToDatabase();
    const iso = prior.toISOString();
    await Notification.updateMany({
        event: 'lead.follow_up_reminder', audience: 'staff', channel: 'in_app', state: 'queued',
        actionUrl: '/admin/leads/' + leadId,
        $or: [{ dedupeKey: `lead-followup-${leadId}-${iso}` }, { 'payload.followUpAt': iso }],
    }, { $set: { state: 'cancelled', lastError: 'Follow-up time changed or cleared.' } }).exec();
}
