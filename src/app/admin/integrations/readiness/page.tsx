import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { requirePermissionPage } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';
import { INDEX_READINESS_GROUPS, readinessGroup, type IndexCheckRow, type IndexSpec } from '@/lib/admin/production-index-readiness';
import { getReadinessConfiguration, inspectReadinessIndexes } from '@/services/admin/production-readiness.service';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Production readiness' };
function IndexRow({ expected, result }: { expected: IndexSpec; result?: IndexCheckRow }) {
    return <li className="space-y-2 rounded-xl border border-line bg-white p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
            <div><p className="font-bold text-navy-800">{expected.model} · {expected.purpose}</p>
                <p className="mt-1 break-all font-mono text-xs text-ink-soft">{expected.name}</p></div>
            <Badge tone={result?.status === 'present' ? 'green' : result?.status === 'missing' || result?.status === 'review' ? 'amber' : 'neutral'}>{result?.status === 'present' ? 'Metadata match' : result?.status === 'missing' ? 'Missing' : result?.status === 'review' ? 'Review mismatch' : 'Not established'}</Badge>
        </div>
        <p className="break-all font-mono text-xs text-ink">{Object.entries(expected.key).map(([field, order]) => field + ': ' + order).join(', ')}</p>
        <p className="text-xs text-ink-soft">{[expected.unique ? 'unique' : 'non-unique', expected.sparse ? 'sparse' : 'non-sparse', expected.expireAfterSeconds !== undefined ? `TTL: ${expected.expireAfterSeconds}s` : '', expected.partialFilterExpression ? 'exact declared partial filter' : ''].filter(Boolean).join(' · ')}</p>
        <p className="text-sm text-ink-soft">{result?.detail ?? 'Expected code declaration only. No inventory command run in this view.'}</p>
    </li>;
}
export default async function ProductionReadinessPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('integration.manage');
    if (!can(actor, 'settings.manage')) redirect('/403');
    const params = await searchParams;
    const selected = params.group === undefined ? INDEX_READINESS_GROUPS[0] : readinessGroup(params.group);
    const configuration = getReadinessConfiguration(actor);
    const checked = selected && params.check === '1' ? await inspectReadinessIndexes(actor, selected.key) : null;
    const checks = [
        { name: 'Automatic index builds off', ok: configuration.autoIndexDisabled, note: 'Keep MONGOOSE_AUTO_INDEX unset or false for production application requests.' },
        { name: 'Resend configuration', ok: configuration.resendConfigured, note: 'Requires the Resend adapter, non-empty API credential and sender configuration. Does not verify sender domain, key acceptance or delivery.' },
        { name: 'Capability email origin', ok: configuration.capabilityOriginConfigured, note: 'Explicit valid HTTPS CAPABILITY_EMAIL_ORIGIN; ownership and deployed-route reachability are not tested here.' },
        { name: 'Authentication secret policy', ok: configuration.authSecretConfigured, note: 'Checks known unsafe/public placeholder patterns only; no value is revealed and random entropy is not independently measured.' },
        { name: 'Secure capability email prerequisites', ok: configuration.capabilityEmailPrerequisites, note: 'Local configuration prerequisites for recovery/newsletter capabilities. Does not send email or establish delivery.' },
    ];
    return <div className="mx-auto max-w-[1400px] space-y-4">
        <AdminPageHeader title="Production readiness" icon="ShieldCheck" description="Review critical deployment prerequisites and selected MongoDB index declarations, without changing providers, data or indexes." breadcrumbs={[{ label: 'Integrations', href: '/admin/integrations' }, { label: 'Readiness' }]} />
        <SectionCard title="Configuration prerequisites" icon="Cog">
            <ul className="grid gap-3 lg:grid-cols-2">{checks.map(check => <li key={check.name} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold text-navy-800">{check.name}</p><Badge tone={check.ok ? 'green' : 'amber'}>{check.ok ? 'Local check passed' : 'Needs configuration'}</Badge></div>
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">{check.note}</p>
            </li>)}</ul>
        </SectionCard>
        <SectionCard title="Index readiness · explicit metadata check" icon="Database">
            <p className="text-sm leading-relaxed text-ink">Only this fixed group of code-declared model indexes is checked, on demand. No record values, connection strings, unknown index names, arbitrary collections, external provider calls or database mutations are shown or performed. Index presence is not proof of query speed, uniqueness of existing data without the constraint, live authorization correctness, overlap prevention or actual delivery.</p>
            <form className="mt-3 flex flex-wrap items-end gap-3" method="get" action="/admin/integrations/readiness">
                <label className="flex-1 text-xs font-semibold text-ink-soft">Reviewed group
                    <select name="group" defaultValue={selected?.key ?? ''} className="mt-1 block h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink">
                        {!selected ? <option value="" disabled>Select group</option> : null}
                        {INDEX_READINESS_GROUPS.map(group => <option key={group.key} value={group.key}>{group.label}</option>)}
                    </select>
                </label>
                <button className="min-h-11 rounded-lg border border-line bg-white px-4 text-sm font-bold text-navy-700" type="submit">View declarations</button>
                <button className="min-h-11 rounded-lg bg-navy-700 px-4 text-sm font-bold text-white" name="check" value="1" type="submit">Check selected index metadata</button>
            </form>
            {selected ? <>
                <p className="mt-4 text-sm font-bold text-navy-800">{selected.label}</p>
                <p className="mb-3 mt-1 text-xs text-ink-soft">{checked ? 'Selected group check attempted. Unknown results are not missing indexes; no automatic repairs.' : 'Offline expected index specifications only. Choose Check to request a bounded metadata inventory.'}</p>
                <ul className="grid gap-3 lg:grid-cols-2">{selected.specs.map(expected => <IndexRow key={expected.model + '.' + expected.name} expected={expected} result={checked?.find(row => row.expected.model === expected.model && row.expected.name === expected.name)} />)}</ul>
            </> : <p className="mt-3 text-sm text-ink-soft">Unrecognized group; no inventory command was run.</p>}
        </SectionCard>
        <SectionCard title="Authorized operator rollout" icon="BookOpenCheck">
            <p className="text-sm leading-relaxed text-ink">Use the local-only schema preview and existing reviewed maintenance process. The full <code>npm run db:indexes</code> migration creates all declared indexes, is not a preview, and must be separately authorized and reviewed for load, existing conflicts and production access. A mismatch is not an instruction to drop or rename anything.</p>
            <ul className="mt-3 flex flex-wrap gap-3 text-sm font-bold text-navy-700">
                <li><a href="https://github.com/ankitraj6767/admissionsathi/blob/main/docs/index-readiness.md" target="_blank" rel="noopener noreferrer" className="underline">Reviewed index rollout policy</a></li>
                <li><a href="https://github.com/ankitraj6767/admissionsathi/blob/main/docs/deployment.md" target="_blank" rel="noopener noreferrer" className="underline">Deployment runbook</a></li>
                <li><Link href="/admin/integrations" className="underline">Back to integrations</Link></li>
            </ul>
        </SectionCard>
    </div>;
}
