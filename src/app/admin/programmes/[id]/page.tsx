import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { ProgrammeEvidenceForm } from '@/components/admin/programme-evidence-form';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { requirePermissionPage } from '@/lib/auth/session';
import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { formatDate } from '@/lib/utils';
import { canEditProgrammeEvidence, getProgrammeEvidence } from '@/services/admin/programme-evidence.service';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Review programme evidence' };

function SourceLink({ value }: { value?: string }) {
    const safe = safeCatalogueEvidenceUrl(value);
    return safe ? <a href={safe} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-navy-700 underline">{safe}</a> : <span className="text-ink-soft">No usable HTTPS source recorded</span>;
}

export default async function AdminProgrammeEvidencePage({ params }: { params: Promise<{ id: string }> }) {
    const actor = await requirePermissionPage('college.read');
    const { id } = await params;
    if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
    const record = await getProgrammeEvidence(actor, id);
    if (!record) notFound();

    const editable = canEditProgrammeEvidence(actor);
    const mode = record.studyMode === 'unknown' ? 'Unknown' : record.studyMode;
    return (
        <div className="mx-auto max-w-5xl space-y-4">
            <AdminPageHeader title={record.courseName} icon="GraduationCap" description={record.collegeName + (record.specializationName ? ' — ' + record.specializationName : '')} breadcrumbs={[{ label: 'Programme evidence', href: '/admin/programmes' }, { label: record.courseName }]} actions={<Link href={'/admin/programmes?college=' + encodeURIComponent(record.collegeSlug)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold text-navy-700">Other college programmes</Link>} />
            <SectionCard title="Programme identity and current evidence" icon="ShieldCheck">
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    {[
                        ['Record status', <Badge key="status" tone="neutral">{record.status}</Badge>],
                        ['College', record.collegeName],
                        ['Level', record.level || 'Not recorded'],
                        ['Duration', record.durationLabel || 'Not recorded'],
                        ['Admission status', record.admissionStatus === 'unknown' ? 'Unknown — not confirmed' : 'Marked ' + record.admissionStatus + (record.provenance ? '' : ' — unsourced')],
                        ['Study mode', mode],
                        ['Existing application deadline', formatDate(record.applicationDeadline)],
                        ['Last edited', formatDate(record.updatedAt)],
                        ['Programme source', <SourceLink key="programme-url" value={record.provenance?.programmeSourceUrl} />],
                        ['Admissions source', <SourceLink key="admissions-url" value={record.provenance?.admissionsUrl} />],
                        ['Source reviewed on', record.provenance?.retrievedOn || 'Not recorded'],
                        ['Source identity', record.provenance?.sourceId || 'Not assigned'],
                    ].map(([label, value]) => <div key={String(label)} className="min-w-0 rounded-xl bg-page p-3"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 break-words font-semibold text-ink">{value}</dd></div>)}
                </dl>
                {record.provenance?.evidenceNote ? <p className="mt-3 break-words whitespace-pre-wrap text-xs leading-relaxed text-ink-soft"><strong>Recorded evidence note:</strong> {record.provenance.evidenceNote}</p> : null}
                {record.provenance?.additionalEvidenceUrls?.length ? <div className="mt-3"><p className="text-xs font-bold text-ink">Additional evidence (preserved by editor)</p><ul className="mt-2 space-y-1 text-xs">{record.provenance.additionalEvidenceUrls.map((url, index) => <li key={index}><SourceLink value={url} /></li>)}</ul></div> : null}
                {record.provenance?.admissionRoute ? <p className="mt-3 text-xs text-ink-soft"><strong>Admission route:</strong> {record.provenance.admissionRoute}</p> : null}
            </SectionCard>
            {editable && record.updatedAt ? <ProgrammeEvidenceForm key={record.updatedAt} record={{ ...record, updatedAt: record.updatedAt }} /> : (
                <SectionCard title="Read-only programme evidence" icon="Shield">
                    <p className="text-sm text-ink-soft">{editable ? 'This record has no valid edit version. It cannot be safely updated without a version timestamp.' : 'Your role does not have college editing permission.'}</p>
                </SectionCard>
            )}
        </div>
    );
}
