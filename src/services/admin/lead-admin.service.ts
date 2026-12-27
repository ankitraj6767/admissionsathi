import 'server-only';
import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { LEAD_STATUSES } from '@/config/constants';
import {
    addLeadActivity,
    bulkUpdateLeads,
    getLeadById,
    leadBoardColumns,
    leadCountsByCounsellor,
    leadCountsBySource,
    leadCountsByStatus,
    leadTrend,
    listLeadActivities,
    listAdminLeadRows,
    type AdminLeadRow,
    listLeadsForExport,
    normalizePhone,
    updateLead,
    type LeadBoardColumn,
    type LeadQuery,
} from '@/db/repositories/lead.repository';
import { createLead, generateLeadReference } from '@/db/repositories/lead.repository';
import {
    getAssignableCounsellorById,
    incrementCounsellorLoad,
    listLeadCounsellorOptions,
} from '@/db/repositories/counsellor.repository';
import { cancelQueuedLeadFollowUpReminders } from '@/db/repositories/lead-follow-up-reminder.repository';
import { leadFollowUpHasChanged, parseLeadFollowUpInput, recordedLeadFollowUpDate } from '@/lib/admin/lead-follow-up';
import { logger } from '@/lib/logger';
import { toPlain } from '@/db/repositories/base.repository';
import { queueNotification } from '@/services/notification.service';
import { recordAudit, recordRequiredAudit } from '@/services/audit.service';
import { ConflictError, NotFoundError } from '@/lib/action-helpers';
import { INTAKE_REFERENCE_ATTEMPTS, isIntakeDuplicateKey } from '@/lib/intake-reference';
import { formatDate } from '@/lib/utils';
import type { LeadActivityDoc, LeadDoc } from '@/db/models/lead.model';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';
import type { AdminLeadCreateInput, AdminLeadUpdateInput, BulkLeadUpdateInput } from '@/schemas/lead.schema';
import type { Paginated } from '@/types/common';

/** Counsellor picker options, shared by the board, the table and the detail form. */
export interface CounsellorOption {
    id: string;
    name: string;
    activeLeadCount: number;
    isAcceptingLeads: boolean;
}

async function counsellorOptions(): Promise<CounsellorOption[]> {
    const rows = await listLeadCounsellorOptions();
    return rows.map((row) => ({
        id: String(row._id),
        name: row.name,
        activeLeadCount: row.activeLeadCount ?? 0,
        isAcceptingLeads: Boolean(row.isAcceptingLeads),
    }));
}

/* ---------------------------------- board --------------------------------- */

export interface LeadBoardData {
    columns: LeadBoardColumn[];
    counsellors: CounsellorOption[];
    total: number;
}

/**
 * Kanban board grouped by lifecycle status.
 *
 * Columns follow `LEAD_STATUSES` order rather than the aggregation's, so the board
 * always reads new → converted → lost even when a status is empty.
 */
export async function getLeadBoardData(query: LeadQuery): Promise<LeadBoardData> {
    const [rows, counsellors] = await Promise.all([leadBoardColumns(query, 25), counsellorOptions()]);
    const byStatus = new Map(rows.map((row) => [row.status, row]));

    const columns = LEAD_STATUSES.map<LeadBoardColumn>((status) => {
        const row = byStatus.get(status);
        return { status, total: row?.total ?? 0, items: toPlain(row?.items ?? []) };
    });

    return {
        columns,
        counsellors,
        total: columns.reduce((sum, column) => sum + column.total, 0),
    };
}

/* ---------------------------------- table --------------------------------- */

export interface LeadTableData {
    result: Paginated<AdminLeadRow>;
    counsellors: CounsellorOption[];
}

export async function getLeadTableData(query: LeadQuery): Promise<LeadTableData> {
    const [result, counsellors] = await Promise.all([
        listAdminLeadRows(query),
        counsellorOptions(),
    ]);

    return { result: toPlain(result), counsellors };
}

/* --------------------------------- detail --------------------------------- */

export interface LeadDetailData {
    lead: LeadDoc;
    activities: LeadActivityDoc[];
    counsellors: CounsellorOption[];
}

export async function getLeadDetailData(actor: Pick<SessionActor, 'roles' | 'permissions'>, id: string): Promise<LeadDetailData | null> {
    // The route already checks a live actor. Require the same staff/read
    // scope here before any identity or timeline lookup, preventing accidental
    // unguarded reuse (including metadata or speculative reads).
    if (!isStaff(actor) || !can(actor, 'lead.read')) throw new AuthorizationError();
    if (!Types.ObjectId.isValid(id)) return null;

    const lead = await getLeadById(id);
    if (!lead) return null;

    // Only the authorized assignment selector consumes this data. A
    // read-only, update-without-assign, or owner-withdrawn lead never needs
    // unrelated counsellor options or their operational load counters.
    const canChoose = lead.ownerWithdrawnAt === undefined && can(actor, 'lead.update') && can(actor, 'lead.assign');
    const [activities, counsellors] = await Promise.all([listLeadActivities(id, 60), canChoose ? counsellorOptions() : Promise.resolve([])]);
    return { lead: toPlain(lead), activities: toPlain(activities), counsellors };
}

/* -------------------------------- analytics ------------------------------- */

export interface LeadAnalytics {
    statusCounts: Record<string, number>;
    sources: { source: string; count: number }[];
    trend: { date: string; count: number }[];
    counsellors: { counsellorName: string; total: number; converted: number }[];
    total: number;
    converted: number;
    conversionRate: number;
}

export type LeadSummary = Pick<LeadAnalytics, 'statusCounts' | 'total' | 'converted' | 'conversionRate'>;

export async function getLeadSummary(): Promise<LeadSummary | null> {
    const statusCounts = await leadCountsByStatus().catch(() => null);
    if (statusCounts === null) return null;
    const total = Object.values(statusCounts).reduce((sum, count) => sum + count, 0);
    const converted = statusCounts.converted ?? 0;
    return { statusCounts, total, converted, conversionRate: total > 0 ? Math.round((converted / total) * 1000) / 10 : 0 };
}

/** The CRM table need not wait for the slower below-fold breakdown queries. */
export async function getLeadBreakdown() {
    const [sources, counsellors] = await Promise.all([
        leadCountsBySource(30).catch(() => null),
        leadCountsByCounsellor(12).catch(() => null),
    ]);
    return { sources, counsellors };
}

export async function getLeadAnalytics(): Promise<LeadAnalytics> {
    const [summary, breakdown, trend] = await Promise.all([
        getLeadSummary(),
        getLeadBreakdown(),
        leadTrend(14).catch(() => []),
    ]);
    return {
        ...(summary ?? { statusCounts: {}, total: 0, converted: 0, conversionRate: 0 }),
        sources: breakdown.sources ?? [],
        counsellors: breakdown.counsellors ?? [],
        trend,
    };
}

/* -------------------------------- mutations ------------------------------- */

export interface LeadWorkflowResult {
    leadId: string;
    reference: string;
    status: string;
}

/**
 * Applies a workflow change to one lead and records it on the timeline.
 *
 * Every field is optional, so the same action backs the board's drag-and-drop
 * (status only), the assignment dropdown, and the full detail form. Each change
 * writes its own activity row, which is what makes the timeline auditable rather
 * than a diff of the current document.
 */
export async function applyLeadWorkflow(
    input: AdminLeadUpdateInput,
    actor: SessionActor,
): Promise<LeadWorkflowResult> {
    if (!isStaff(actor) || !can(actor, 'lead.update') || (input.assignedTo !== undefined && !can(actor, 'lead.assign'))) throw new AuthorizationError();
    const followUpInput = parseLeadFollowUpInput(input.followUpAt);
    if (followUpInput.kind === 'invalid') throw new ConflictError('Enter a valid follow-up date and time (IST).');
    const lead = await getLeadById(input.id);
    if (!lead) throw new NotFoundError('Lead not found.');
    if (lead.ownerWithdrawnAt !== undefined) throw new ConflictError('This loan guidance enquiry was withdrawn by its owner and is read-only.');

    const update: Partial<LeadDoc> = {};
    /** Fields that must be removed rather than set — see `updateLead`. */
    const unset: (keyof LeadDoc)[] = [];
    const activities: Parameters<typeof addLeadActivity>[0][] = [];
    const auditNew: Record<string, unknown> = {};
    let assignmentChange: { from?: string; to?: string; counsellorName?: string } | undefined;

    if (input.status && input.status !== lead.status) {
        update.status = input.status;
        if (input.status === 'converted') update.convertedAt = new Date();
        if (input.status === 'contacted') {
            update.lastContactedAt = new Date();
            update.contactAttempts = (lead.contactAttempts ?? 0) + 1;
        }
        activities.push({
            lead: lead._id,
            type: 'status_change',
            title: `Status moved to ${input.status.replace(/_/g, ' ')}`,
            fromValue: lead.status,
            toValue: input.status,
            actor: Types.ObjectId.isValid(actor.id) ? new Types.ObjectId(actor.id) : undefined,
            actorName: actor.name,
            isInternal: true,
        });
        auditNew.status = input.status;
    }

    if (input.priority && input.priority !== lead.priority) {
        update.priority = input.priority;
        activities.push({
            lead: lead._id,
            type: 'system',
            title: `Priority set to ${input.priority}`,
            fromValue: lead.priority,
            toValue: input.priority,
            actorName: actor.name,
            isInternal: true,
        });
        auditNew.priority = input.priority;
    }

    if (input.assignedTo !== undefined) {
        const nextId = input.assignedTo || '';
        const currentId = lead.assignedTo ? String(lead.assignedTo) : '';

        if (nextId !== currentId) {
            if (nextId) {
                const counsellor = await getAssignableCounsellorById(nextId);
                if (!counsellor) throw new ConflictError('The selected counsellor is not available for assignment. Choose an available active counsellor.');

                update.assignedTo = counsellor._id;
                update.assignedToName = counsellor.name;
                update.assignedAt = new Date();

                assignmentChange = { from: currentId || undefined, to: nextId, counsellorName: counsellor.name };

                activities.push({
                    lead: lead._id,
                    type: 'assignment',
                    title: `Assigned to ${counsellor.name}`,
                    fromValue: lead.assignedToName,
                    toValue: counsellor.name,
                    actorName: actor.name,
                    isInternal: true,
                });
                auditNew.assignedTo = counsellor.name;


            } else {
                unset.push('assignedTo', 'assignedToName', 'assignedAt');
                assignmentChange = { from: currentId || undefined };
                activities.push({
                    lead: lead._id,
                    type: 'assignment',
                    title: 'Assignment cleared',
                    fromValue: lead.assignedToName,
                    actorName: actor.name,
                    isInternal: true,
                });
                auditNew.assignedTo = null;
            }
        }
    }

    const previousFollowUp = recordedLeadFollowUpDate(lead.followUpAt);
    const followUpChanged = leadFollowUpHasChanged(followUpInput, previousFollowUp);
    if (followUpChanged && followUpInput.kind === 'set') {
        const followUpAt = followUpInput.date;
        update.followUpAt = followUpAt;
        activities.push({
            lead: lead._id,
            type: 'follow_up',
            title: `Follow-up set for ${formatDate(followUpAt, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} IST`,
            fromValue: previousFollowUp?.toISOString(),
            toValue: followUpAt.toISOString(),
            actorName: actor.name,
            isInternal: true,
        });
        auditNew.followUpAt = followUpAt.toISOString();
    } else if (followUpChanged && followUpInput.kind === 'clear') {
        unset.push('followUpAt');
        activities.push({
            lead: lead._id, type: 'follow_up', title: 'Follow-up cleared',
            fromValue: previousFollowUp?.toISOString(), actorName: actor.name, isInternal: true,
        });
        auditNew.followUpAt = null;
    }

    if (input.callOutcome) {
        update.lastContactedAt = new Date();
        update.contactAttempts = (lead.contactAttempts ?? 0) + 1;
        activities.push({
            lead: lead._id,
            type: 'call',
            title: `Call logged — ${input.callOutcome.replace(/_/g, ' ')}`,
            detail: input.note,
            callOutcome: input.callOutcome,
            actorName: actor.name,
            isInternal: true,
        });
        auditNew.callOutcome = input.callOutcome;
    }

    if (input.lostReason !== undefined && input.lostReason !== lead.lostReason) {
        update.lostReason = input.lostReason || undefined;
        auditNew.lostReason = input.lostReason;
    }

    // A note with no call outcome is a standalone timeline entry.
    if (input.note && !input.callOutcome) {
        activities.push({
            lead: lead._id,
            type: 'note',
            title: `Note by ${actor.name}`,
            detail: input.note,
            actorName: actor.name,
            isInternal: true,
        });
    }

    if (Object.keys(update).length > 0 || unset.length > 0) {
        const stored = await updateLead(input.id, update, unset);
        if (!stored) throw new ConflictError('The lead was withdrawn or changed. Refresh before editing.');
    }
    // Do not change counters or queue assignment activity before the
    // conditional workflow write succeeds.
    if (assignmentChange) {
        if (assignmentChange.to) await incrementCounsellorLoad(assignmentChange.to, 1).catch(() => logger.warn('lead.assignment_counter_failed'));
        if (assignmentChange.from) await incrementCounsellorLoad(assignmentChange.from, -1).catch(() => logger.warn('lead.assignment_counter_failed'));
        const latest = await getLeadById(input.id).catch(() => null);
        if (assignmentChange.to && latest && latest.ownerWithdrawnAt === undefined && String(latest.assignedTo) === assignmentChange.to) {
            await queueNotification({
                event: 'lead.assigned', channel: 'in_app', audience: 'staff',
                title: 'Lead assigned', body: 'Review the current lead and assignment before taking action.',
                actionUrl: `/admin/leads/${lead._id}`, dedupeKey: `lead-assign-${lead._id}-${assignmentChange.to}`,
            });
        }
    }
    // Queue operations happen only after persistence. Cancellation is best
    // effort for the old queued staff reminder; already claimed/sent rows
    // remain history. The database follow-up queue is the authoritative view.
    if (followUpChanged) {
        if (previousFollowUp) {
            try { await cancelQueuedLeadFollowUpReminders(input.id, previousFollowUp); }
            catch { logger.warn('lead.follow_up_cancel_failed', { leadId: input.id }); }
        }
        if (followUpInput.kind === 'set') {
            const followUpAt = followUpInput.date;
            const latest = await getLeadById(input.id).catch(() => null);
            if (latest && latest.ownerWithdrawnAt === undefined && recordedLeadFollowUpDate(latest.followUpAt)?.getTime() === followUpAt.getTime()) {
                await queueNotification({
                    event: 'lead.follow_up_reminder',
                    channel: 'in_app',
                    audience: 'staff',
                    title: 'Lead follow-up',
                    body: 'Review the lead record and current follow-up time before taking action.',
                    actionUrl: `/admin/leads/${lead._id}`,
                    payload: { followUpAt: followUpAt.toISOString() },
                    scheduledFor: followUpAt,
                    // Re-opening the same instant after a clear is a new intent.
                    dedupeKey: `lead-followup-${lead._id}-${followUpAt.toISOString()}-${randomUUID()}`,
                });
                const checked = await getLeadById(input.id).catch(() => null);
                if (checked?.ownerWithdrawnAt !== undefined) {
                    await cancelQueuedLeadFollowUpReminders(input.id, followUpAt).catch(() => logger.warn('lead.follow_up_cancel_failed'));
                }
            }
        }
    }
    for (const activity of activities) {
        await addLeadActivity(activity);
    }

    if (Object.keys(auditNew).length > 0 || input.note) {
        await recordAudit({
            actor,
            action: 'lead.update',
            entity: 'Lead',
            entityId: String(lead._id),
            entityLabel: `${lead.reference} — ${lead.name}`,
            previousValues: {
                status: lead.status,
                priority: lead.priority,
                assignedTo: lead.assignedToName,
                ...(followUpChanged ? { followUpAt: previousFollowUp?.toISOString() ?? null } : {}),
            },
            newValues: auditNew,
        });
    }

    return {
        leadId: String(lead._id),
        reference: lead.reference,
        status: update.status ?? lead.status,
    };
}

/** Bulk status / priority / assignment change from the table's selection. */
export async function applyBulkLeadUpdate(
    input: BulkLeadUpdateInput,
    actor: SessionActor,
): Promise<number> {
    if (!isStaff(actor) || !can(actor, 'lead.update') || (input.assignedTo !== undefined && !can(actor, 'lead.assign'))) throw new AuthorizationError();
    const update: Partial<LeadDoc> = {};

    if (input.status) update.status = input.status;
    if (input.priority) update.priority = input.priority;

    if (input.assignedTo) {
        const counsellor = await getAssignableCounsellorById(input.assignedTo);
        if (!counsellor) throw new ConflictError('The selected counsellor is not available for assignment. Choose an available active counsellor.');
        update.assignedTo = counsellor._id;
        update.assignedToName = counsellor.name;
        update.assignedAt = new Date();
    }

    if (Object.keys(update).length === 0) return 0;

    const modifiedIds = await bulkUpdateLeads(input.ids, update);
    const modified = modifiedIds.length;

    // One timeline entry per lead keeps the audit story intact for bulk edits too.
    for (const id of modifiedIds) {
        if (!Types.ObjectId.isValid(id)) continue;
        await addLeadActivity({
            lead: new Types.ObjectId(id),
            type: 'system',
            title: `Bulk update by ${actor.name}`,
            detail: [
                input.status ? `status → ${input.status}` : null,
                input.priority ? `priority → ${input.priority}` : null,
                update.assignedToName ? `assigned → ${update.assignedToName}` : null,
            ]
                .filter(Boolean)
                .join(', '),
            actorName: actor.name,
            isInternal: true,
        });
    }

    await recordAudit({
        actor,
        action: 'lead.bulk_update',
        entity: 'Lead',
        entityLabel: `${modified} lead(s)`,
        newValues: {
            status: input.status,
            priority: input.priority,
            assignedTo: update.assignedToName,
            count: modified,
        },
    });

    return modified;
}

/** Manual creation must never serialize hidden assignment options to a
 * staff actor without lead.assign, or query them before authorization. */
export type LeadCreateCounsellorOption = Pick<CounsellorOption, 'id' | 'name' | 'activeLeadCount'>;
export async function getLeadCreateCounsellorOptions(actor: SessionActor): Promise<LeadCreateCounsellorOption[]> {
    if (!isStaff(actor) || !can(actor, 'lead.create')) throw new AuthorizationError();
    if (!can(actor, 'lead.assign')) return [];
    return (await counsellorOptions()).map(({ id, name, activeLeadCount }) => ({ id, name, activeLeadCount }));
}

/** Creates a lead by hand — phone enquiries, walk-ins and events. */
export async function createLeadManually(
    input: AdminLeadCreateInput,
    actor: SessionActor,
): Promise<{ leadId: string; reference: string }> {
    if (!isStaff(actor) || !can(actor, 'lead.create') || (input.assignedTo && !can(actor, 'lead.assign'))) throw new AuthorizationError();
    const counsellor = input.assignedTo ? await getAssignableCounsellorById(input.assignedTo) : null;
    if(input.assignedTo&&!counsellor)throw new ConflictError('The selected counsellor is not available for assignment. Choose an available active counsellor.');
    const payload: Partial<LeadDoc> = {
        name: input.name,
        phone: input.phone,
        phoneNormalized: normalizePhone(input.phone),
        email: input.email || undefined,
        state: input.stateId && Types.ObjectId.isValid(input.stateId) ? new Types.ObjectId(input.stateId) : undefined,
        city: input.cityId && Types.ObjectId.isValid(input.cityId) ? new Types.ObjectId(input.cityId) : undefined,
        courseInterestName: input.courseInterest || undefined,
        message: input.message || undefined,
        source: input.source,
        priority: input.priority,
        status: 'new',
        assignedTo: counsellor?._id,
        assignedToName: counsellor?.name,
        assignedAt: counsellor ? new Date() : undefined,
        // Staff-entered leads record verbal consent against the actor who took it.
        consent: { given: true, givenAt: new Date(), textVersion: 'staff-verbal' },
    };
    let lead: LeadDoc | undefined;
    for (let attempt = 0; attempt < INTAKE_REFERENCE_ATTEMPTS; attempt++) {
        try {
            lead = await createLead({ ...payload, reference: await generateLeadReference() });
            break;
        } catch (error) {
            if (!isIntakeDuplicateKey(error)) throw error;
        }
    }
    if (!lead) throw new ConflictError('A unique lead reference could not be allocated. Please retry.');
    const reference = lead.reference;

    if (counsellor) await incrementCounsellorLoad(String(counsellor._id), 1);

    await addLeadActivity({
        lead: lead._id,
        type: 'created',
        title: `Lead created manually by ${actor.name}`,
        detail: input.message,
        actorName: actor.name,
        isInternal: true,
    });

    await recordAudit({
        actor,
        action: 'lead.create_manual',
        entity: 'Lead',
        entityId: String(lead._id),
        entityLabel: `${reference} — ${input.name}`,
        newValues: { source: input.source, assignedTo: counsellor?.name },
    });

    return { leadId: String(lead._id), reference };
}

/* ---------------------------------- export -------------------------------- */

const EXPORT_COLUMNS: { key: string; label: string; get: (lead: LeadDoc) => string }[] = [
    { key: 'reference', label: 'Reference', get: (l) => l.reference },
    { key: 'createdAt', label: 'Received', get: (l) => new Date(l.createdAt).toISOString() },
    { key: 'name', label: 'Name', get: (l) => l.name },
    { key: 'phone', label: 'Phone', get: (l) => l.phone },
    { key: 'email', label: 'Email', get: (l) => l.email ?? '' },
    { key: 'stateName', label: 'State', get: (l) => l.stateName ?? '' },
    { key: 'cityName', label: 'City', get: (l) => l.cityName ?? '' },
    { key: 'courseInterestName', label: 'Course interest', get: (l) => l.courseInterestName ?? '' },
    { key: 'collegeInterestName', label: 'College interest', get: (l) => l.collegeInterestName ?? '' },
    { key: 'examInterestName', label: 'Exam interest', get: (l) => l.examInterestName ?? '' },
    { key: 'source', label: 'Source', get: (l) => l.source },
    { key: 'campaign', label: 'Campaign', get: (l) => l.campaign ?? '' },
    { key: 'utmSource', label: 'UTM source', get: (l) => l.utm?.source ?? '' },
    { key: 'utmMedium', label: 'UTM medium', get: (l) => l.utm?.medium ?? '' },
    { key: 'status', label: 'Status', get: (l) => l.status },
    { key: 'ownerWithdrawnAt', label: 'Owner withdrawal (internal guidance only)', get: l => l.ownerWithdrawnAt ? formatDate(l.ownerWithdrawnAt) : '' },
    { key: 'priority', label: 'Priority', get: (l) => l.priority },
    { key: 'score', label: 'Score', get: (l) => String(l.score ?? 0) },
    { key: 'assignedToName', label: 'Counsellor', get: (l) => l.assignedToName ?? '' },
    { key: 'followUpAt', label: 'Follow-up', get: (l) => (l.followUpAt ? new Date(l.followUpAt).toISOString() : '') },
    { key: 'contactAttempts', label: 'Contact attempts', get: (l) => String(l.contactAttempts ?? 0) },
    { key: 'isDuplicate', label: 'Duplicate', get: (l) => (l.isDuplicate ? 'yes' : 'no') },
    { key: 'lostReason', label: 'Lost reason', get: (l) => l.lostReason ?? '' },
];

/**
 * Escapes a CSV cell.
 *
 * The leading apostrophe on `=`, `+`, `-` and `@` blocks CSV formula injection:
 * without it a lead named `=HYPERLINK(...)` would execute when the export is
 * opened in a spreadsheet.
 */
export function csvCell(value: string): string {
    const guarded = /^(?:[\s\u0000-\u001f\u007f-\u009f]*[=+\-@＝＋－＠]|[\t\r\n])/.test(value) ? `'${value}` : value;
    return `"${guarded.replace(/"/g, '""')}"`;
}

const EXPORT_LIMIT = 5_000;

export async function buildLeadCsvExport(query: LeadQuery, actor: SessionActor): Promise<{ csv: string; count: number }> {
    if (!isStaff(actor) || !can(actor, 'lead.read') || !can(actor, 'lead.export')) {
        throw new AuthorizationError('Private lead export requires lead.read and lead.export.');
    }
    let leads: LeadDoc[];
    try {
        leads = await listLeadsForExport(query, EXPORT_LIMIT + 1);
    } catch {
        // Do not surface raw DB/read errors containing the private search term.
        throw new Error('Private lead export read failed.');
    }
    if (leads.length > EXPORT_LIMIT) {
        throw new ConflictError('More than 5,000 leads match. Narrow the date range or other filters before exporting.');
    }

    const header = EXPORT_COLUMNS.map((column) => csvCell(column.label)).join(',');
    const rows = leads.map((lead) => EXPORT_COLUMNS.map((column) => csvCell(column.get(lead))).join(','));
    const csv = [header, ...rows].join('\n');
    // Preserve a safe margin below serverless JSON response limits.
    if (Buffer.byteLength(JSON.stringify(csv), 'utf8') > 3_000_000) {
        throw new ConflictError('The export is too large. Narrow the date range or other filters before exporting.');
    }

    await recordRequiredAudit({
        actor,
        action: 'lead.export',
        entity: 'Lead',
        entityLabel: `${leads.length} lead(s)`,
        newValues: {
            count: leads.length,
            filters: {
                // Search text may contain a student's phone, name or email.
                hasSearch: Boolean(query.q), status: query.status, priority: query.priority,
                source: query.source, assignedTo: query.assignedTo, from: query.from, to: query.to,
            },
        },
    });

    return { csv, count: leads.length };
}

/** Compatibility for internal callers; it uses the same mandatory audit gate. */
export async function exportLeadsCsv(query: LeadQuery, actor: SessionActor): Promise<string> {
    return (await buildLeadCsvExport(query, actor)).csv;
}
