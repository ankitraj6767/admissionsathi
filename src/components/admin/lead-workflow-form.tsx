'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { changedLeadFollowUpInput, leadFollowUpInputValue } from '@/lib/admin/lead-follow-up';
import { Field, Select, Textarea } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { updateLeadWorkflowAction } from '@/actions/admin/lead.actions';
import { CALL_OUTCOMES } from '@/schemas/lead.schema';
import { LEAD_PRIORITIES } from '@/config/constants';
import { LEAD_STATUS_OPTIONS } from '@/config/lead-board';
import type { CounsellorOption } from '@/services/admin/lead-admin.service';

export interface LeadWorkflowState {
    id: string;
    status: string;
    priority: string;
    assignedTo?: string;
    followUpAt?: string;
    lostReason?: string;
}

/**
 * Workflow panel on the lead detail screen.
 *
 * One submit covers stage, priority, assignment, follow-up, call outcome and an
 * internal note, because a counsellor typically changes several of those in the
 * same breath after a call. The action records each as its own timeline entry.
 */
interface LeadWorkflowFormProps {
    lead: LeadWorkflowState;
    counsellors: CounsellorOption[];
    canAssign: boolean;
}
const workflowValues = (lead: LeadWorkflowState, canAssign: boolean) => ({
    status: lead.status, priority: lead.priority,
    assignedTo: canAssign ? lead.assignedTo ?? '' : '',
    followUpAt: leadFollowUpInputValue(lead.followUpAt), lostReason: lead.lostReason ?? '',
});
type WorkflowValues = ReturnType<typeof workflowValues>;
const workflowFields = ['status', 'priority', 'assignedTo', 'followUpAt', 'lostReason'] as const;

export function LeadWorkflowForm(props: LeadWorkflowFormProps) {
    // Never let an old lead's local drafts or unresolved request states become
    // the next lead's form after navigation.
    return <WorkflowEditor key={props.lead.id} {...props} />;
}

function WorkflowEditor({ lead, counsellors, canAssign }: LeadWorkflowFormProps) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
    const saveState = useRef<'idle' | 'saving' | 'uncertain'>('idle');
    const [uncertain, setUncertain] = useState(false);
    const incoming = workflowValues(lead, canAssign);
    const incomingKey = JSON.stringify([canAssign, incoming]);
    const [form, setForm] = useState({ incomingKey, canAssign, baseline: incoming, draft: incoming });

    // Rebase pristine controls on committed server props, preserving only
    // actual local edits. A read/assignment permission change clears the
    // local assignment even if it had been edited.
    let current = form;
    if (form.incomingKey !== incomingKey) {
        const draft = { ...form.draft };
        for (const field of workflowFields) {
            if (form.draft[field] === form.baseline[field] || (field === 'assignedTo' && !canAssign)) {
                draft[field] = incoming[field];
            }
        }
        current = { incomingKey, canAssign, baseline: incoming, draft };
        setForm(current);
    }
    const { status, priority, assignedTo, followUpAt, lostReason } = current.draft;
    const editField = (field: keyof WorkflowValues, value: string) =>
        setForm(previous => ({ ...previous, draft: { ...previous.draft, [field]: value } }));
    const [callOutcome, setCallOutcome] = useState('');
    const [note, setNote] = useState('');
    const noteRevision = useRef(0);
    const callRevision = useRef(0);

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (saveState.current !== 'idle') return;
        const { baseline, draft } = current;
        // Only intentional changes may overwrite current server values.
        // An unrelated note or call must never restore a stale stage,
        // priority, counsellor or reason from the initial form snapshot.
        const changed: Partial<WorkflowValues> = {
            ...(status !== baseline.status ? { status } : {}),
            ...(priority !== baseline.priority ? { priority } : {}),
            ...(canAssign && assignedTo !== baseline.assignedTo ? { assignedTo } : {}),
            ...(changedLeadFollowUpInput(followUpAt, baseline.followUpAt) !== undefined ? { followUpAt } : {}),
            // Preserve the existing nonempty reason semantics of this editor.
            ...(lostReason && lostReason !== baseline.lostReason ? { lostReason } : {}),
        };
        const submittedNoteRevision = noteRevision.current;
        const submittedCallRevision = callRevision.current;
        saveState.current = 'saving';
        setNotice(null);
        startTransition(async () => {
            try {
                const result = await updateLeadWorkflowAction({
                    id: lead.id,
                    ...changed,
                    ...(callOutcome ? { callOutcome } : {}),
                    ...(note ? { note } : {}),
                });

                if (result.ok) {
                    setNotice({ tone: 'ok', text: result.message ?? 'Lead updated.' });
                    if (noteRevision.current === submittedNoteRevision) setNote('');
                    if (callRevision.current === submittedCallRevision) setCallOutcome('');
                    setForm(previous => {
                        const nextBaseline = { ...previous.baseline };
                        const nextDraft = { ...previous.draft };
                        for (const field of workflowFields) {
                            if (!Object.hasOwn(changed, field) || (field === 'assignedTo' && !previous.canAssign)) continue;
                            // A newer observed server change is not replaced by
                            // an older local baseline. A changed user draft
                            // remains dirty; the submitted value isn't replayed.
                            if (previous.baseline[field] === baseline[field]) nextBaseline[field] = draft[field];
                            else if (previous.draft[field] === draft[field]) nextDraft[field] = previous.baseline[field];
                        }
                        return { ...previous, baseline: nextBaseline, draft: nextDraft };
                    });
                    router.refresh();
                } else {
                    setNotice({ tone: 'error', text: result.error });
                }
            } catch {
                saveState.current = 'uncertain';
                setUncertain(true);
                setNotice(null);
            } finally {
                if (saveState.current === 'saving') saveState.current = 'idle';
            }
        });
    };

    return (
        <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Stage" htmlFor="lead-status">
                    <Select
                        id="lead-status"
                        value={status}
                        onChange={(event) => editField('status', event.target.value)}
                        options={LEAD_STATUS_OPTIONS}
                    />
                </Field>

                <Field label="Priority" htmlFor="lead-priority">
                    <Select
                        id="lead-priority"
                        value={priority}
                        onChange={(event) => editField('priority', event.target.value)}
                        options={LEAD_PRIORITIES.map((value) => ({ label: value, value }))}
                    />
                </Field>

                {canAssign ? (
                    <Field
                        label="Assigned counsellor"
                        htmlFor="lead-assigned"
                        hint="Number in brackets is the counsellor's current open load."
                    >
                        <Select
                            id="lead-assigned"
                            value={assignedTo}
                            onChange={(event) => editField('assignedTo', event.target.value)}
                            placeholder="Unassigned"
                            options={counsellors.map((counsellor) => ({
                                label: `${counsellor.name} (${counsellor.activeLeadCount})`,
                                value: counsellor.id,
                                disabled: !counsellor.isAcceptingLeads && counsellor.id !== lead.assignedTo,
                            }))}
                        />
                    </Field>
                ) : null}

                <Field label="Follow-up time (IST)" htmlFor="lead-followup" hint="Use India time. Clear the field to remove the saved follow-up; staff reminders are queued separately.">
                    <input
                        id="lead-followup"
                        type="datetime-local"
                        value={followUpAt}
                        onChange={(event) => editField('followUpAt', event.target.value)}
                        className="h-11 w-full rounded-[10px] border border-line bg-white px-3.5 text-sm text-ink outline-none focus:border-navy-300 focus:ring-2 focus:ring-navy-100"
                    />
                </Field>

                <Field label="Call outcome" htmlFor="lead-call" hint="Logs a call attempt on the timeline.">
                    <Select
                        id="lead-call"
                        value={callOutcome}
                        onChange={(event) => { callRevision.current += 1; setCallOutcome(event.target.value); }}
                        placeholder="No call to log"
                        options={CALL_OUTCOMES.map((value) => ({ label: value.replace(/_/g, ' '), value }))}
                    />
                </Field>

                {status === 'lost' || lostReason ? (
                    <Field label="Lost reason" htmlFor="lead-lost">
                        <Select
                            id="lead-lost"
                            value={lostReason}
                            onChange={(event) => editField('lostReason', event.target.value)}
                            placeholder="Select a reason"
                            options={[
                                'Not reachable',
                                'Budget mismatch',
                                'Chose another platform',
                                'Admission already secured',
                                'Not eligible',
                                'Not interested',
                            ].map((value) => ({ label: value, value }))}
                        />
                    </Field>
                ) : null}
            </div>

            <Field label="Internal note" htmlFor="lead-note" hint="Visible to staff only. Never shown to the student.">
                <Textarea
                    id="lead-note"
                    rows={3}
                    value={note}
                    onChange={(event) => { noteRevision.current += 1; setNote(event.target.value); }}
                    placeholder="What did the student say? What is the next step?"
                    maxLength={4000}
                />
            </Field>

            <div aria-live="polite">
                {notice ? (
                    <p
                        className={
                            notice.tone === 'ok'
                                ? 'rounded-[10px] border border-green-50 bg-green-50 px-3 py-2 text-[12px] font-semibold text-green'
                                : 'rounded-[10px] border border-red-100 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-alert'
                        }
                    >
                        {notice.text}
                    </p>
                ) : null}
            </div>

            {uncertain ? <div role="alert" className="space-y-2 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-ink">
                <p>The lead update could not be confirmed. The note or call may already be recorded. Review the current timeline before retrying. Your local edits are still shown; reloading discards unsaved edits.</p>
                <Button type="button" variant="outline" size="sm" onClick={() => {
                    if (window.confirm('Reload lead and discard unsaved local edits?')) window.location.reload();
                }}>Reload current lead</Button>
            </div> : null}
            <Button type="submit" disabled={pending || uncertain} loading={pending} loadingText="Saving…" className="w-full sm:w-auto">
                Save update
            </Button>
        </form>
    );
}
