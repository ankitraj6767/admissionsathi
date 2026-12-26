'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateProgrammeEvidenceAction } from '@/actions/admin/programme-evidence.actions';
import { ADMISSION_STATES, PROGRAMME_STUDY_MODES, currentIndiaDate } from '@/schemas/programme-evidence.schema';
import type { ProgrammeEvidenceRow } from '@/services/admin/programme-evidence.service';
import type { ActionResult, FieldErrors } from '@/types/common';

const labelClass = 'text-sm font-semibold text-ink';
const inputClass = 'mt-1 block min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100';

export function ProgrammeEvidenceForm({ record }: { record: ProgrammeEvidenceRow & { updatedAt: string } }) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [version, setVersion] = useState(record.updatedAt);
    const [result, setResult] = useState<ActionResult<{ id: string; updatedAt: string | undefined }> | null>(null);
    const errors: FieldErrors = result && !result.ok ? result.fieldErrors ?? {} : {};

    function fieldError(name: string) {
        return errors[name]?.length ? <p id={name + '-errors'} className="mt-1 text-xs font-semibold text-red-alert">{errors[name].join(' ')}</p> : null;
    }

    function fieldAccessibility(name: string) {
        return { 'aria-invalid': Boolean(errors[name]?.length), 'aria-describedby': errors[name]?.length ? name + '-errors' : undefined };
    }

    return (
        <form onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const values = {
                id: record.id,
                expectedUpdatedAt: version,
                programmeSourceUrl: String(fields.get('programmeSourceUrl') ?? ''),
                admissionsUrl: String(fields.get('admissionsUrl') ?? ''),
                retrievedOn: String(fields.get('retrievedOn') ?? ''),
                admissionStatus: String(fields.get('admissionStatus') ?? ''),
                studyMode: String(fields.get('studyMode') ?? ''),
                evidenceNote: String(fields.get('evidenceNote') ?? ''),
            };
            setResult(null);
            startTransition(async () => {
                const response = await updateProgrammeEvidenceAction(values);
                setResult(response);
                if (response.ok && response.data.updatedAt) {
                    setVersion(response.data.updatedAt);
                    router.refresh();
                }
            });
        }} className="space-y-4 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6">
            <fieldset disabled={pending} className="space-y-4">
                <legend className="font-display text-lg font-extrabold text-navy-800">Edit source and admission evidence</legend>
                <p className="text-sm leading-relaxed text-ink-soft">Use the actual public notice or institutional page. To record an open or closed flag, or a study mode, provide both source URLs, the checked date and a short evidence note. Imported identities require a recognized issuer link.</p>
                <div className="grid gap-4 md:grid-cols-2">
                    <label className={labelClass}>
                        Programme source URL
                        <input type="url" name="programmeSourceUrl" defaultValue={record.provenance?.programmeSourceUrl ?? ''} placeholder="https://institution.edu/programme" maxLength={1000} className={inputClass} {...fieldAccessibility('programmeSourceUrl')} />
                        {fieldError('programmeSourceUrl')}
                    </label>
                    <label className={labelClass}>
                        Admissions source URL
                        <input type="url" name="admissionsUrl" defaultValue={record.provenance?.admissionsUrl ?? ''} placeholder="https://institution.edu/admissions" maxLength={1000} className={inputClass} {...fieldAccessibility('admissionsUrl')} />
                        {fieldError('admissionsUrl')}
                    </label>
                    <label className={labelClass}>
                        Source retrieved / reviewed on
                        <input type="date" name="retrievedOn" defaultValue={record.provenance?.retrievedOn ?? ''} max={currentIndiaDate()} className={inputClass} {...fieldAccessibility('retrievedOn')} />
                        {fieldError('retrievedOn')}
                    </label>
                    <label className={labelClass}>
                        Admission status
                        <select name="admissionStatus" defaultValue={record.admissionStatus} className={inputClass} {...fieldAccessibility('admissionStatus')}>
                            {ADMISSION_STATES.map((state) => <option key={state} value={state}>{state === 'unknown' ? 'Unknown — not confirmed' : state === 'open' ? 'Reported open — source cited' : 'Reported closed — source cited'}</option>)}
                        </select>
                        {fieldError('admissionStatus')}
                    </label>
                    <label className={labelClass}>
                        Study mode
                        <select name="studyMode" defaultValue={record.studyMode} className={inputClass} {...fieldAccessibility('studyMode')}>
                            {PROGRAMME_STUDY_MODES.map((mode) => <option key={mode} value={mode}>{mode === 'unknown' ? 'Unknown — not confirmed' : mode}</option>)}
                        </select>
                        {fieldError('studyMode')}
                    </label>
                </div>
                <label className={'block ' + labelClass}>
                    Evidence note
                    <textarea name="evidenceNote" rows={4} maxLength={1000} defaultValue={record.provenance?.evidenceNote ?? ''} placeholder="Describe what the official source establishes, for which intake or admission cycle, and any limits." className={inputClass} {...fieldAccessibility('evidenceNote')} />
                    {fieldError('evidenceNote')}
                </label>
                <div className="rounded-xl border border-orange-100 bg-orange-50 p-3 text-xs leading-relaxed text-orange-700">
                    Unknown removes the stored admission or study-mode assertion. Existing programme identity, fees, application deadline and additional imported evidence are not changed. This editor does not automatically verify external sources.
                </div>
                {result && !result.ok ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-alert">
                    <p>{result.error}</p>
                    {result.code === 'STALE' ? <button type="button" onClick={() => router.refresh()} className="mt-2 min-h-10 rounded-lg border border-red-200 px-3 font-semibold">Reload current record</button> : null}
                    {errors.root?.length ? <p className="mt-1 text-xs">{errors.root.join(' ')}</p> : null}
                </div> : null}
                {result?.ok ? <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm font-semibold text-green-700">{result.message ?? 'Saved.'}</p> : null}
                <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-navy-800 px-5 text-sm font-bold text-white hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-60">{pending ? 'Saving reviewed evidence…' : 'Save reviewed evidence'}</button>
                <p className="text-xs leading-relaxed text-ink-soft">Saved data appears in the admin record. A new deployment is needed to update immutable public pages.</p>
            </fieldset>
        </form>
    );
}
