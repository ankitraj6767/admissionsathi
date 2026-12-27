import type { SessionActor } from '@/lib/auth/rbac';
import { Badge } from '@/components/ui/primitives';
import {
    getHistoricalRankInventory, HISTORICAL_RANK_INVENTORY_LIMITS,
    type HistoricalRankInventory, type HistoricalRankInventoryEntry,
} from '@/services/admin/historical-rank-inventory.service';

const fmt = (value: number) => value.toLocaleString('en-IN');

function InventoryStatus({ entry, limit }: { entry: HistoricalRankInventoryEntry; limit: number }) {
    switch (entry.state) {
        case 'absent':
            return <><p className="mt-2 text-sm font-bold text-ink">Collection absent</p><p className="mt-1 text-xs leading-relaxed text-ink-soft">No matching collection was observed. This is different from an existing collection with zero documents.</p></>;
        case 'unavailable':
            return <><p className="mt-2 text-sm font-bold text-ink">Check unavailable</p><p className="mt-1 text-xs leading-relaxed text-ink-soft">The read could not be established. No count or absence is asserted.</p></>;
        case 'unexpected-namespace':
            return <><p className="mt-2 text-sm font-bold text-ink">Unexpected namespace type</p><p className="mt-1 text-xs leading-relaxed text-ink-soft">Only ordinary collections are inspected. No document count was requested.</p></>;
        case 'above-limit':
            return <><p className="mt-2 text-lg font-extrabold text-navy-900">At least {fmt(entry.lowerBound)} documents</p><p className="mt-1 text-xs leading-relaxed text-ink-soft">Beyond the {fmt(limit)}-document read cap. Full count and shape tally are not asserted.</p></>;
        case 'counted':
            return <>
                <p className="mt-2 text-lg font-extrabold text-navy-900">{fmt(entry.count)} stored {entry.count === 1 ? 'document' : 'documents'}</p>
                {entry.count === 0 ? <p className="mt-1 text-xs leading-relaxed text-ink-soft">Collection exists but is empty.</p> :
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">Schema shape matches: {fmt(entry.shapeMatches)} of {fmt(entry.count)} · Outside schema: {fmt(entry.count - entry.shapeMatches)}</p>}
            </>;
    }
}

export function HistoricalRankInventoryPanel({ report }: { report: HistoricalRankInventory }) {
    return <section aria-labelledby="historical-inventory-title" className="mb-4 rounded-panel border border-line bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="historical-inventory-title" className="font-extrabold text-navy-800">Separate historical rank evidence inventory</h2>
            <Badge tone="neutral" size="lg">Read-only check</Badge>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">These namespaces hold historical allotment source cohorts and aggregated observations, independently of the configurable predictor’s cutoff datasets.</p>
        <div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-line bg-muted/35 p-3">
                <h3 className="text-sm font-bold text-navy-800">Historical source cohorts</h3>
                <InventoryStatus entry={report.cohorts} limit={HISTORICAL_RANK_INVENTORY_LIMITS.cohorts} />
            </div>
            <div className="min-w-0 rounded-xl border border-line bg-muted/35 p-3">
                <h3 className="text-sm font-bold text-navy-800">Historical rank observations</h3>
                <InventoryStatus entry={report.observations} limit={HISTORICAL_RANK_INVENTORY_LIMITS.observations} />
            </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">Counts describe observed stored documents only. Shape checks do not verify source authenticity, cohort reconciliation, completeness, database validator installation, or future predictive accuracy. No predictor is enabled by this check.</p>
    </section>;
}

export async function HistoricalRankInventorySection({ actor }: { actor: SessionActor }) {
    return <HistoricalRankInventoryPanel report={await getHistoricalRankInventory(actor)} />;
}
