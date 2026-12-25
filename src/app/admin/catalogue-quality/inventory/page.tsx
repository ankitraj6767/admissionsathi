import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { Icon } from '@/components/ui/icon';
import { requirePermissionPage } from '@/lib/auth/session';
import { getCatalogueInventory, type InventorySection } from '@/services/admin/catalogue-inventory.service';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Evidence inventory' };

const count = (value: number) => value.toLocaleString('en-IN');

function InventoryCard({ section }: { section: InventorySection }) {
    const report = section.report;
    return (
        <SectionCard title={section.title} icon="ShieldCheck" description={section.scope}>
            {report ? (
                <>
                    <div className="grid grid-cols-2 gap-3 rounded-xl bg-page p-4">
                        <div>
                            <p className="text-xs font-semibold text-ink-soft">Records in scope</p>
                            <p className="mt-1 text-2xl font-extrabold tabular-nums text-navy-800">{count(report.total)}</p>
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-ink-soft">Any listed indicator</p>
                            <p className="mt-1 text-2xl font-extrabold tabular-nums text-navy-800">{count(report.needsReview)}</p>
                        </div>
                    </div>
                    <ul className="mt-3 divide-y divide-line">
                        {report.gaps.map(gap => (
                            <li key={gap.key} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                                <span className="text-ink">{gap.label}</span>
                                <span className={'shrink-0 rounded-lg px-2 py-1 font-bold tabular-nums ' + (gap.count ? 'bg-amber-100 text-amber-900' : 'bg-page text-ink-soft')}>{count(gap.count)}</span>
                            </li>
                        ))}
                    </ul>
                    {report.queue.length ? (
                        <details className="mt-3 rounded-xl border border-line px-3">
                            <summary className="cursor-pointer py-3 text-sm font-bold text-navy-700">Inspect up to six flagged records</summary>
                            <ul className="divide-y divide-line pb-2">
                                {report.queue.map(row => (
                                    <li className="py-3" key={row.id}>
                                        <Link href={row.href} className="inline-flex items-center gap-2 text-sm font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-navy-600">
                                            {row.title || 'Untitled record'} <Icon name="ChevronRight" className="h-4 w-4 shrink-0" />
                                        </Link>
                                        <p className="mt-1 text-xs leading-relaxed text-ink-soft">{row.flags.join(' · ')}</p>
                                    </li>
                                ))}
                            </ul>
                        </details>
                    ) : <p className="mt-3 text-sm text-ink-soft">{report.total ? 'No listed indicators found in scope.' : 'No records in this status scope.'}</p>}
                </>
            ) : (
                <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">This category could not be read. No counts are being reported.</p>
            )}
            <Link href={section.href} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">
                Open review workspace <Icon name="ChevronRight" />
            </Link>
        </SectionCard>
    );
}

export default async function CatalogueInventoryPage() {
    const actor = await requirePermissionPage('college.read');
    const sections = await getCatalogueInventory(actor);
    return (
        <div className="mx-auto max-w-[1500px] space-y-5">
            <AdminPageHeader title="Evidence inventory" icon="ShieldCheck" description="A read-only, cross-catalogue view of actual source and data-completeness indicators." breadcrumbs={[{ label: 'Catalogue quality', href: '/admin/catalogue-quality' }, { label: 'Evidence inventory' }]} />
            <SectionCard title="How to read this inventory" icon="Info">
                <p className="text-sm leading-relaxed text-ink">Counts come from records marked active or published in the database. They are not counts of uniquely verified institutions, publicly visible results, or independent source checks. Gap counts overlap; the same row can have several gaps. Only categories you have permission to read appear here.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Evidence candidates indicate recorded links, dates and basic schedule structure, not verified ownership, accuracy or present-day validity. A missing retrieval date on a legacy/imported claim is an editorial review task, not proof that the information is false. Missing or unknown fees, admission status and deadlines must remain unknown until the official source supports them. Never infer an open application or free tuition from absence of evidence.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Explicit demonstration markers are exact recorded seed signals, not a general-purpose fake-data classifier. Fee schedules can be historical or category-specific, and their presence does not establish that any scalar fee is correct. Review the original source before editing or publishing.</p>
            </SectionCard>
            <div className="grid gap-4 xl:grid-cols-2">
                {sections.map(section => <InventoryCard key={section.key} section={section} />)}
            </div>
        </div>
    );
}
