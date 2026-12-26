import { IntentLink as Link } from '@/components/ui/intent-link';
import { Badge } from '@/components/ui/primitives';
import { SectionCard } from '@/components/shared/content-blocks';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { DashboardReadUnavailable } from '@/components/dashboard/dashboard-read-unavailable';
import { OwnerShareRevoke } from '@/components/dashboard/owner-share-revoke';
import { requireAuthPage } from '@/lib/auth/session';
import { readDashboardSection } from '@/lib/dashboard-read-health';
import { readOwnerComparisonSharePage } from '@/db/repositories/owner-comparison-share.repository';
import { comparisonSharePage, comparisonSharePageHref, SHARE_HISTORY_MAX_PAGE, SHARE_HISTORY_PAGE_SIZE, type ShareRecordStatus } from '@/lib/owner-comparison-share';

const statusLabels: Record<ShareRecordStatus, string> = {
    active: 'Expiring link active at load', expired: 'Expired', revoked: 'Revoked',
    legacy: 'Legacy link — not manageable here', unconfirmed: 'Link state unconfirmed',
};
const dateFormat = new Intl.DateTimeFormat('en-IN', {dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
function displayDate(value?: string) {
    return value ? `${dateFormat.format(new Date(value))} IST` : 'Not recorded';
}
const pageLink = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600';

export default async function ComparisonSharesPage({ searchParams }: { searchParams?: Promise<{ page?: string | string[] }> } = {}) {
    const actor = await requireAuthPage();
    const page = comparisonSharePage((await searchParams)?.page);
    const result = await readDashboardSection(() => readOwnerComparisonSharePage(actor.id, page));
    return <div className="min-w-0 space-y-4">
        <DashboardIntro title="Comparison share links" description="Manage recorded account-owned comparison capabilities. Direct links containing public college slugs are not private or revocable. Guest links and links originally created outside your account are not claimed here." actions={[{label:'Compare colleges',href:'/compare-colleges'},{label:'Saved items',href:'/dashboard/saved'}]} />
        <SectionCard title="Recorded share history" icon="Share2" description={result === null ? 'Share records could not be confirmed.' : `${result.items.length} records on page ${page}, up to ${SHARE_HISTORY_PAGE_SIZE} at a time. This is not an account total.`}>
            <p className="mb-3 text-sm leading-relaxed text-ink-soft">Expiring links are stored as non-recoverable digests, so their original URLs cannot be displayed or regenerated here. You can revoke an active account-owned expiring link even if you lost the original URL. Legacy links do not have this management protection. The labels below identify stored college choices, not current publication or admission status.</p>
            {result === null ? <DashboardReadUnavailable title="Could not load your comparison shares" /> : !result.items.length ? <DashboardEmpty icon="Share2"
                title={page === 1 ? 'No recorded account share links' : 'No share records on this page'}
                description={page === 1 ? 'Direct comparison URLs do not create a managed share record.' : 'The recorded history may have changed. Return to the newer pages.'}
                actions={page === 1 ? [{label:'Compare colleges',href:'/compare-colleges'}] : [{label:'First page',href:comparisonSharePageHref(1)}]} /> : <ul className="space-y-3">
                {result.items.map((row,index)=><li key={row.id || `unconfirmed-${index}`} className="space-y-2 rounded-xl border border-line bg-white p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                            <p className="break-words font-bold text-navy-900">{row.collegeSlugs.length ? row.collegeSlugs.join(' · ') : 'College choices not recorded'}</p>
                            <p className="text-xs text-ink-soft">Created {displayDate(row.createdAt)}</p>
                        </div>
                        <Badge tone={row.status==='active'?'navy':'neutral'}>{statusLabels[row.status]}</Badge>
                    </div>
                    <dl className="grid gap-1 text-xs text-ink-soft sm:grid-cols-2">
                        <div><dt className="font-semibold text-ink">Recorded expiry</dt><dd>{displayDate(row.expiresAt)}</dd></div>
                        <div><dt className="font-semibold text-ink">Recorded revocation</dt><dd>{displayDate(row.revokedAt)}</dd></div>
                    </dl>
                    {row.status === 'active' && row.expiresAt && row.id ? <OwnerShareRevoke recordId={row.id} expiresAt={row.expiresAt} /> : null}
                </li>)}
            </ul>}
            {result !== null && (result.items.length > 0 || page > 1) ? <nav aria-label="Comparison share pages" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-3">
                {page>1?<Link href={comparisonSharePageHref(page-1)} className={pageLink}>Newer page</Link>:<span className="text-xs text-ink-soft">First page</span>}
                <span aria-current="page" className="text-sm font-semibold text-ink">Page {page}</span>
                {result.hasNext&&page<SHARE_HISTORY_MAX_PAGE?<Link href={comparisonSharePageHref(page+1)} className={pageLink}>Older page</Link>:<span className="text-xs text-ink-soft">{result.hasNext?'Page limit reached; more records may exist':'End of results'}</span>}
                {page>2&&result.items.length>0?<Link href={comparisonSharePageHref(1)} className={pageLink}>First page</Link>:null}
            </nav>:null}
        </SectionCard>
    </div>;
}
