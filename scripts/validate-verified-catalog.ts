/* eslint-disable no-console */
import { readFileSync } from 'node:fs';
import { verifiedRankingImportSchema, rankingImportDrafts } from '../src/schemas/verified-ranking-import.schema';

/**
 * Read-only validation / draft preview for evidence-backed ranking data.
 * This script does not import database models, load credentials, mutate data
 * or publish any college records.
 */
const input = process.argv[2];
if (!input) {
    console.error('Usage: npx tsx scripts/validate-verified-catalog.ts <ranking-batch.json>');
    process.exit(1);
}

try {
    const raw = JSON.parse(readFileSync(input, 'utf8'));
    const parsed = verifiedRankingImportSchema.safeParse(raw);
    if (!parsed.success) {
        console.error(JSON.stringify(parsed.error.issues, null, 2));
        process.exit(1);
    }
    console.log(JSON.stringify({
        notice: 'Structure validated; source facts and identity matches still require manual editorial review.',
        records: rankingImportDrafts(parsed.data),
    }, null, 2));
} catch (error) {
    console.error('Cannot validate catalogue:', error instanceof Error ? error.message : error);
    process.exit(1);
}
