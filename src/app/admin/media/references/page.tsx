import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';
import { requirePermissionPage } from '@/lib/auth/session';
import { getMediaReferenceInventory, type MediaReferenceGroup } from '@/services/admin/media-reference.service';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Media reference review' };
const format = (n: number) => n.toLocaleString('en-IN');

function ReferenceGroup({ group }: { group: MediaReferenceGroup }) {
    const state = group.state;
    const visible = state === 'complete' || state === 'truncated' || state === 'partial';
    const detail = state === 'restricted' ? 'Not inspected: your role cannot read this CMS family.'
        : state === 'unavailable' ? 'Not inspected successfully: database unavailable or query timed out. No counts are reported.'
        : state === 'not-checked' ? 'Not inspected: this family has only URL fields and the selected asset has no safe searchable URL.'
        : state === 'truncated' ? 'More matching records may exist. Only confirmed references in the first bounded set are shown.'
        : state === 'partial' ? 'Some field types or matching records could not be checked exactly. Review this as partial, not a complete count.'
        : 'Complete for the explicit fields and exact aliases searched, excluding deleted CMS content.';
    return (
        <SectionCard title={group.label} icon="FileText">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="max-w-prose text-xs leading-relaxed text-ink-soft">{detail}</p>
                {visible ? <Badge tone={state === 'complete' ? 'neutral' : 'amber'}>{state === 'complete' ? format(group.records.length) : 'At least ' + format(group.records.length)} matched records</Badge> : <Badge tone="amber">Unknown</Badge>}
            </div>
            {group.records.length ? (
                <ul className="mt-3 divide-y divide-line">
                    {group.records.map(record => (
                        <li key={record.id} className="py-3">
                            <Link href={record.href} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-extrabold text-navy-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-navy-600">{record.title}<Icon name="ChevronRight" /></Link>
                            <p className="text-xs text-ink-soft">{[record.location, record.state].filter(Boolean).join(' · ')}</p>
                            <ul className="mt-2 flex flex-wrap gap-1.5">
                                {record.matches.map(match => (
                                    <li key={match.path + ':' + match.kind} className="break-all rounded-lg border border-line bg-page px-2 py-1 text-xs text-ink">
                                        <code>{match.path}</code> · {match.kind === 'id' ? 'Media ID' : 'Exact URL'}
                                    </li>
                                ))}
                            </ul>
                            {(group.key === 'homepage' || group.key === 'navigation' || group.key === 'settings') ? <p className="mt-1 text-xs text-ink-soft">Open the builder and locate the record above; no direct record-editor route exists for this family.</p> : null}
                        </li>
                    ))}
                </ul>
            ) : state === 'complete' ? <p className="mt-3 rounded-xl bg-page p-3 text-sm text-ink-soft">No exact references found in these checked fields.</p> : null}
        </SectionCard>
    );
}

export default async function MediaReferencePage({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
    const actor = await requirePermissionPage('media.read');
    const { id } = await searchParams;
    const report = await getMediaReferenceInventory(actor, id);
    const known = report.state === 'ok' ? report.groups.filter(group => ['complete', 'truncated', 'partial'].includes(group.state)) : [];
    const count = known.reduce((sum, group) => sum + group.records.length, 0);

    return (
        <div className="mx-auto max-w-[1500px] space-y-4">
            <AdminPageHeader title="Media reference review" icon="ShieldCheck" description="Read-only inventory of explicit CMS references to one library asset." breadcrumbs={[{ label: 'Media library', href: '/admin/media' }, { label: 'Reference review' }]} actions={
                <Link href="/admin/media" className="inline-flex min-h-10 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Back to library</Link>
            } />
            <form method="get" action="/admin/media/references" className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white p-3">
                <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-bold text-ink-soft">
                    Lookup another library asset by its ID
                    <input name="id" type="text" maxLength={24} pattern="[a-fA-F0-9]{24}" required defaultValue={typeof id === 'string' ? id.slice(0, 24) : ''} placeholder="24-character media ID" className="h-10 w-full rounded-lg border border-line px-3 text-sm font-normal text-ink focus-visible:outline-2 focus-visible:outline-navy-600" />
                </label>
                <button type="submit" className="min-h-10 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Inspect asset</button>
            </form>
            {report.state !== 'ok' ? (
                <SectionCard title={report.state === 'unavailable' ? 'Media lookup unavailable' : 'Select a library asset'} icon="Info">
                    <p role="status" className="rounded-xl border border-line bg-page p-4 text-sm text-ink-soft">
                        {report.state === 'unavailable' ? 'The selected asset could not be read. No reference counts are reported.' : report.state === 'not-found' ? 'No library asset matches this identifier.' : 'Open Review references from an asset in the media library.'}
                    </p>
                </SectionCard>
            ) : (
                <>
                    <SectionCard title={report.asset.name} icon="Palette" description={report.asset.archived ? 'Archived library record. Existing public file links are not revoked by archiving.' : 'Current library record.'}>
                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="rounded-xl bg-page p-3"><p className="text-xs font-bold text-ink-soft">Confirmed CMS records found</p><p className="mt-1 text-2xl font-extrabold text-navy-800">{known.length ? `At least ${format(count)}` : 'Unknown'}</p></div>
                            <div className="rounded-xl bg-page p-3"><p className="text-xs font-bold text-ink-soft">Recorded library usage metadata</p><p className="mt-1 text-2xl font-extrabold text-navy-800">{format(report.asset.recordedUsage)}</p><p className="text-xs text-ink-soft">May be incomplete or stale; not a live reference count.</p></div>
                            <div className="rounded-xl bg-page p-3"><p className="text-xs font-bold text-ink-soft">Safe URL aliases checked</p><p className="mt-1 text-2xl font-extrabold text-navy-800">{format(report.asset.urlAliasCount)}</p><p className="text-xs text-ink-soft">{report.asset.urlAliasCount ? 'Plus exact stored media ID.' : 'URL unavailable or unsafe; only explicit media-ID fields can be inspected.'}</p></div>
                        </div>
                        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                            These are stored reference signals, not a count of publicly visible pages or a guarantee that a link is currently rendered. Drafts, inactive and archived CMS records can retain links. Media IDs may point to outdated URLs, and URL references may exist without a media ID.
                        </p>
                    </SectionCard>
                    <SectionCard title="Do not treat a zero as unused" icon="Info">
                        <p className="text-sm leading-relaxed text-ink">This review searches a fixed set of explicit fields for exact library IDs and safe stored or configured same-origin URL aliases. It does not inspect rich-text HTML, article revision history, CDN transformations, other source models, private user records, or arbitrary files. Unchecked URL aliases and unavailable or restricted families remain unknown. References can change after this read.</p>
                        <p className="mt-2 text-sm font-semibold text-navy-800">Archiving remains a library-only operation. This report does not delete, archive or unlink any file or record, and is not a safe-delete certificate.</p>
                    </SectionCard>
                    <div className="grid gap-4 xl:grid-cols-2">
                        {report.groups.map(group => <ReferenceGroup key={group.key} group={group} />)}
                    </div>
                </>
            )}
        </div>
    );
}
