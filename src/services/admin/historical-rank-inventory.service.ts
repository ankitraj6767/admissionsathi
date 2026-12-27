import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { AuthorizationError, canAll, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { historicalRankCohortValidator, historicalRankObservationValidator } from '../../../scripts/historical-rank-observation-schema.mjs';

export const HISTORICAL_RANK_INVENTORY_LIMITS = { cohorts: 128, observations: 10_000 } as const;
type InventoryDb = NonNullable<Awaited<ReturnType<typeof connectToDatabase>>['connection']['db']>;
type InventoryKind = keyof typeof HISTORICAL_RANK_INVENTORY_LIMITS;
export type HistoricalRankInventoryEntry =
    | { state: 'absent' | 'unavailable' | 'unexpected-namespace' }
    | { state: 'counted'; count: number; shapeMatches: number }
    | { state: 'above-limit'; lowerBound: number };
export type HistoricalRankInventory = Record<InventoryKind, HistoricalRankInventoryEntry>;

const COLLECTIONS = {
    cohorts: { name: 'historicalrankcohorts', validator: historicalRankCohortValidator },
    observations: { name: 'historicalrankobservations', validator: historicalRankObservationValidator },
} as const;
const kinds = ['cohorts', 'observations'] as const;
const timeLimit = 2_000;
const unavailable = (): HistoricalRankInventory => ({ cohorts: { state: 'unavailable' }, observations: { state: 'unavailable' } });

/** Explicitly ask for the two actual namespaces, not a permission-filtered
 * subset. If metadata permissions or the operation fail, absence is unknown. */
async function namespaceTypes(db: InventoryDb) {
    const entries = await db.listCollections({
        name: { $in: kinds.map(kind => COLLECTIONS[kind].name) },
    }, { nameOnly: true, authorizedCollections: false, maxTimeMS: timeLimit }).toArray();
    return new Map(entries.map(entry => [entry.name, entry.type ?? 'unknown']));
}

interface CountFacet {
    total: { count: number }[];
    shapeMatches: { count: number }[];
}

/** Bound documents examined before tallying. No raw rows, labels, keys, URLs,
 * fingerprints or rank values leave the database. The shared schema is used
 * only as a read-time shape test, never installed as a validator by this code. */
async function inspectCollection(db: InventoryDb, kind: InventoryKind, type: string | undefined): Promise<HistoricalRankInventoryEntry> {
    if (type === undefined) return { state: 'absent' };
    if (type !== 'collection') return { state: 'unexpected-namespace' };
    const { name, validator } = COLLECTIONS[kind];
    const limit = HISTORICAL_RANK_INVENTORY_LIMITS[kind];
    try {
        const [result] = await db.collection(name).aggregate<CountFacet>([
            { $limit: limit + 1 },
            { $facet: {
                total: [{ $count: 'count' }],
                shapeMatches: [{ $match: validator }, { $count: 'count' }],
            } },
        ], { maxTimeMS: timeLimit, allowDiskUse: false }).toArray();
        if (!result || !Array.isArray(result.total) || !Array.isArray(result.shapeMatches)
            || result.total.length > 1 || result.shapeMatches.length > 1) return { state: 'unavailable' };
        const count = result.total.length === 0 ? 0 : result.total[0].count;
        const shapeMatches = result.shapeMatches.length === 0 ? 0 : result.shapeMatches[0].count;
        if (!Number.isSafeInteger(count) || count < 0 || count > limit + 1
            || !Number.isSafeInteger(shapeMatches) || shapeMatches < 0 || shapeMatches > count) return { state: 'unavailable' };
        if (count > limit) return { state: 'above-limit', lowerBound: count };
        return { state: 'counted', count, shapeMatches };
    } catch {
        return { state: 'unavailable' };
    }
}

/** Existing operational permissions only. This inventory is intentionally
 * disconnected from the generic predictor, cutoff datasets and publication. */
export async function getHistoricalRankInventory(actor: SessionActor): Promise<HistoricalRankInventory> {
    if (!isStaff(actor) || !canAll(actor, ['predictor.read', 'cutoff.import'])) throw new AuthorizationError();
    try {
        const { connection } = await connectToDatabase();
        const db = connection.db;
        if (!db) return unavailable();
        const before = await namespaceTypes(db);
        const [cohorts, observations] = await Promise.all(kinds.map(kind => inspectCollection(db, kind, before.get(COLLECTIONS[kind].name))));
        // A dropped namespace can look like an empty aggregate. If namespace
        // presence/type changed while counting, do not claim absent or zero.
        const after = await namespaceTypes(db);
        const stable = (kind: InventoryKind, result: HistoricalRankInventoryEntry): HistoricalRankInventoryEntry =>
            before.get(COLLECTIONS[kind].name) === after.get(COLLECTIONS[kind].name) ? result : { state: 'unavailable' };
        return { cohorts: stable('cohorts', cohorts), observations: stable('observations', observations) };
    } catch {
        return unavailable();
    }
}
