import { IntentLink as Link } from '@/components/ui/intent-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { requireAuthPage } from '@/lib/auth/session';
import { listUserPredictionSessions } from '@/services/predictor.service';
import { formatDate } from '@/lib/utils';
import { PROBABILITY_BAND_META, type ProbabilityBand } from '@/config/constants';
import { predictionCountLabel, predictionInputFacts } from '@/lib/dashboard-presentation';

interface HistoryRow {
    collegeName: string;
    branchName?: string;
    band?: ProbabilityBand;
    previousClosing?: number;
    collegeSlug?: string;
}

function historyRows(value: unknown): HistoryRow[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((input): HistoryRow[] => {
        if (!input || typeof input !== 'object' || typeof input.collegeName !== 'string' || !input.collegeName.trim()) return [];
        return [{
            collegeName: input.collegeName,
            branchName: typeof input.branchName === 'string' && input.branchName.trim() ? input.branchName : undefined,
            band: typeof input.band === 'string' && Object.hasOwn(PROBABILITY_BAND_META, input.band) ? input.band as ProbabilityBand : undefined,
            previousClosing: typeof input.previousClosing === 'number' && Number.isFinite(input.previousClosing) ? input.previousClosing : undefined,
            collegeSlug: validSlug(input.collegeSlug) ? input.collegeSlug : undefined,
        }];
    });
}

function validSlug(value: unknown): value is string {
    return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,139}$/.test(value);
}

export default async function PredictionHistoryPage() {
    const actor = await requireAuthPage();
    const sessions = await listUserPredictionSessions(actor.id, 30);

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Predictor history" description={`${sessions.length} recent ${sessions.length === 1 ? 'run' : 'runs'} shown, up to 30. These are recorded estimates from past runs, not guaranteed admission outcomes. The current issuer rules and counselling results determine offers.`} actions={[{ label: 'Run a predictor', href: '/predictors' }, { label: 'Find college matches', href: '/college-match' }, { label: 'Compare priorities', href: '/college-decision' }]} />

            {sessions.length === 0 ? (
                <DashboardEmpty icon="Target" title="No predictor runs yet" description="Run a predictor where source data is available. Your recent history will appear here when a run is recorded for this account." actions={[{ label: 'Open predictors', href: '/predictors' }, { label: 'Explore college matches', href: '/college-match' }]} />
            ) : sessions.map((session) => {
                const inputs = predictionInputFacts(session.inputs);
                const rows = historyRows(session.results);
                const shown = rows.slice(0, 8);
                const hasSlug = validSlug(session.predictorSlug);
                return (
                    <SectionCard key={String(session._id)} title={session.predictorSlug ? session.predictorSlug.replace(/-/g, ' ') : 'Recorded predictor run'} icon="Target"
                        description={`${predictionCountLabel(session.resultCount)} · ${formatDate(session.createdAt)}${typeof session.datasetVersion === 'number' && Number.isFinite(session.datasetVersion) ? ` · Dataset version ${session.datasetVersion}` : ''}`}
                        actions={hasSlug ? <Link href={`/predictors/${session.predictorSlug}`} className="link-more">Run again →</Link> : undefined}>
                        {inputs.length ? (
                            <div className="mb-3 rounded-xl bg-muted/55 p-3">
                                <p className="mb-2 text-xs font-bold text-navy-900">Inputs recorded for this run</p>
                                <dl className="grid min-w-0 grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                                    {inputs.map(input => <div key={input.label} className="min-w-0"><dt className="break-words text-ink-soft">{input.label}</dt><dd className="mt-1 break-words font-bold text-ink">{input.value}</dd></div>)}
                                </dl>
                            </div>
                        ) : <p className="mb-3 text-xs text-ink-soft">Input details are not recorded for this run.</p>}
                        {shown.length ? (
                            <>
                                <p className="mb-2 text-xs leading-relaxed text-ink-soft">Showing {shown.length} of {rows.length} stored result rows. Bands reflect the recorded estimate at that time.</p>
                                <ul className="space-y-2">
                                    {shown.map((row, index) => {
                                        const band = row.band && Object.hasOwn(PROBABILITY_BAND_META, row.band) ? PROBABILITY_BAND_META[row.band] : undefined;
                                        return (
                                            <li key={`${row.collegeName}-${index}`} className="flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-xl border border-line p-3">
                                                <div className="min-w-0 flex-1">
                                                    {validSlug(row.collegeSlug) ? <Link href={`/colleges/${row.collegeSlug}`} className="block break-words text-sm font-bold leading-snug text-navy-900 hover:underline">{row.collegeName}</Link> : <p className="break-words text-sm font-bold text-navy-900">{row.collegeName}</p>}
                                                    <p className="mt-1 break-words text-xs text-ink-soft">{row.branchName || 'Programme not recorded'}</p>
                                                </div>
                                                <div className="min-w-0 space-y-1">
                                                    <Badge tone={band ? row.band === 'very_high' || row.band === 'high' ? 'green' : row.band === 'moderate' ? 'amber' : 'orange' : 'neutral'}>{band?.label ?? 'Band not recorded'}</Badge>
                                                    {typeof row.previousClosing === 'number' && Number.isFinite(row.previousClosing) ? <p className="text-xs text-ink-soft">Previous closing: {row.previousClosing.toLocaleString('en-IN')}</p> : null}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </>
                        ) : (
                            <div className="rounded-xl border border-dashed border-line bg-muted/40 p-3 text-sm leading-relaxed text-ink-soft">
                                {session.resultCount === 0 ? 'No records were returned for this run. That does not mean no college is available; check your inputs, current official notices and alternative routes.' : 'Result details are not stored in this history. Run the predictor again to view currently available estimates.'}
                            </div>
                        )}
                    </SectionCard>
                );
            })}
        </div>
    );
}
