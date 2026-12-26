import 'server-only';
import { connectToDatabase } from '@/db/connect';
import {
    requireUgcDebCoverage, summarizeUgcDebStoredRegistry, UGC_DEB_REGISTRY_COLLECTION,
    UGC_DEB_REGISTRY_IDS, type RegistryProjection, type UgcDebCoverageReport,
} from '@/lib/admin/ugc-deb-programme-coverage';

const MAX_TIME_MS = 4000;
const MAX_ROW_BYTES = 8192;
export function ugcDebRegistryProjection() {
    return [
        // Fixed reviewed IDs, with the inherent _id index. No collection-wide
        // scan or dynamic query from user input; oversized rows are flagged.
        { $match: { _id:{$in:UGC_DEB_REGISTRY_IDS} } },
        { $limit: UGC_DEB_REGISTRY_IDS.length + 1 },
        { $project: { _id:1,row:{ $cond:[{$lte:[{$bsonSize:'$$ROOT'},MAX_ROW_BYTES]},'$$ROOT',null] } } },
    ];
}

export async function getUgcDebProgrammeCoverage(actor: Parameters<typeof requireUgcDebCoverage>[0]): Promise<UgcDebCoverageReport|null> {
    requireUgcDebCoverage(actor);
    try {
        const conn=await connectToDatabase();
        const db=conn.connection.db;
        if(!db) return null;
        const rows=await db.collection(UGC_DEB_REGISTRY_COLLECTION)
            .aggregate<RegistryProjection>(ugcDebRegistryProjection(),{maxTimeMS:MAX_TIME_MS})
            .toArray();
        if(rows.length>UGC_DEB_REGISTRY_IDS.length) return null;
        return summarizeUgcDebStoredRegistry(rows);
    } catch { return null; }
}
