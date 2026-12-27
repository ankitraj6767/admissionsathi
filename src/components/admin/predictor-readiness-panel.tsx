import { IntentLink as Link } from '@/components/ui/intent-link';
import { Badge } from '@/components/ui/primitives';
import type { SessionActor } from '@/lib/auth/rbac';
import { getPredictorReadiness, type PredictorReadiness } from '@/services/admin/predictor-readiness.service';

const copy = {
    'not-published': { title: 'Definition not publicly enabled', detail: 'Publish the reviewed predictor definition before a live dataset can be used by this tool.' },
    'configuration-invalid': { title: 'Review predictor configuration', detail: 'The definition’s metric or dataset reference could not be recognised. Review it before attempting to run the predictor.' },
    'no-dataset': { title: 'No published dataset found', detail: 'No matching non-demo published snapshot or active reference was detected. A published predictor definition alone does not supply cutoffs.' },
    'dataset-inconsistent': { title: 'Conflicting dataset state or reference', detail: 'More than one published snapshot matched, or the stored active reference disagrees with the available snapshot. Review the dataset versions before relying on this predictor.' },
    'dataset-invalid': { title: 'Review dataset metadata', detail: 'The available dataset parent, state, version or reporting year is not recognised. Review or re-import the authentic source data.' },
    'no-metric-rows': { title: 'No matching published metric row found', detail: 'The selected snapshot does not contain a detected published cutoff with the configured metric and matching year. Review the validated import and its publication state.' },
    'published-data-found': { title: 'Published metric data detected', detail: 'At least one matching cutoff row is present. This is not a complete review of row integrity, population coverage, admission eligibility or predictive accuracy.' },
    'unavailable': { title: 'Readiness check unavailable', detail: 'The data check could not finish. This does not mean cutoffs are missing. Retry later before making publication decisions.' },
} satisfies Record<PredictorReadiness['state'], { title: string; detail: string }>;

export function PredictorReadinessPanel({ report }: { report: PredictorReadiness }) {
    const status = copy[report.state];
    return <section aria-labelledby="predictor-readiness-title" className="mb-4 rounded-panel border border-line bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="predictor-readiness-title" className="font-extrabold text-navy-800">Predictor data readiness</h2>
            <Badge tone={report.state === 'published-data-found' ? 'navy' : 'neutral'} size="lg">Read-only check</Badge>
        </div>
        <p className="mt-2 text-sm font-bold text-ink">{status.title}</p>
        {'year' in report ? <p className="mt-1 text-xs font-semibold text-ink-soft">Dataset year {report.year} · Version {report.version} · Closing {report.metric}</p> : null}
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{status.detail}</p>
        <p className="mt-2 text-xs leading-relaxed text-ink-soft">Separate public historical source guides may still be available. This check concerns the configurable predictor and its cutoff dataset only; it neither runs a prediction nor verifies future admission chances.</p>
        <div className="mt-2 flex flex-wrap gap-2">
            <Link href="/admin/cutoff-datasets" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Open cutoff dataset management</Link>
            <Link href="/admin/cutoff-datasets#historical-evidence-inventory" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Review separate historical source inventory</Link>
        </div>
    </section>;
}

export async function PredictorReadinessSection({ actor, id }: { actor: SessionActor; id: string }) {
    return <PredictorReadinessPanel report={await getPredictorReadiness(actor, id)} />;
}
