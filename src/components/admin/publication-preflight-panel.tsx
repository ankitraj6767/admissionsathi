import type { PublicationReport } from '@/lib/admin/publication-preflight';

const labels = { validation: 'Save validation', permission: 'Permission', review: 'Review', info: 'Information' };

export function PublicationPreflightPanel({ report, editable }: { report: PublicationReport; editable: boolean }) {
    return (
        <section className="space-y-3 rounded-panel border border-line bg-white p-4 shadow-card" aria-label={report.mode === 'saved' ? 'Saved publication review' : 'Unsaved publication preview'}>
            <header>
                <p className="text-xs font-bold uppercase tracking-wide text-primary">Publication preflight · read only</p>
                <h2 className="mt-1 text-lg font-extrabold text-navy-800">{report.mode === 'saved' ? 'Saved database record' : 'Unsaved form snapshot'}</h2>
                <p className="text-sm text-muted-foreground">Database status: {report.storedStatus.replace(/_/g, ' ')}{report.mode === 'unsaved' ? ` · Form status: ${report.candidateStatus.replace(/_/g, ' ')}` : ''}. This review does not save, publish or inspect the deployed page.</p>
            </header>
            <div className="rounded-xl border border-line bg-surface p-3 text-sm text-navy-700">
                <p className="font-bold">Deployment boundary</p>
                {report.deployment === 'immutable'
                    ? <p>Public HTML is a build snapshot. Publishing, unpublishing, correcting or renaming this record requires a fresh production build to change the deployed catalogue. Verify the resulting public route afterward.</p>
                    : <p>News routes may read live or cached data; static homepage, directory and sitemap references can still require a fresh build. Verify the public route after release.</p>}
                <a className="font-bold text-primary underline" href="https://github.com/ankitraj6767/admissionsathi/blob/main/docs/vercel-isr-write-budget.md" target="_blank" rel="noopener noreferrer">Release and cache policy</a>
            </div>
            <p className="text-xs text-muted-foreground">{report.schemaChecked ? 'Existing form schema checked. ' : 'Review of stored fields; run an unsaved preview to check the form schema. '}Database constraints, uniqueness, linked records, source accuracy and deployed content are not verified here. Advisory findings do not change publishing rules.</p>
            {report.findings.length ? <ul className="divide-y divide-line rounded-xl border border-line">
                {report.findings.map((finding, index) => <li key={index} className="space-y-1 p-3 text-sm">
                    <p className="font-bold text-navy-800">{labels[finding.category]} · {editable && finding.field ? <a className="text-primary underline" href={`#field-${finding.field.replace(/\./g, '-')}`}>{finding.label}</a> : finding.label}</p>
                    <p className="text-muted-foreground">{finding.message}</p>
                </li>)}
            </ul> : <p className="text-sm text-navy-700">No findings from these limited checks. This is not verification or approval to publish.</p>}
        </section>
    );
}
