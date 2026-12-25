import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { formatDate } from '@/lib/utils';
import type { ScholarshipDoc } from '@/db/models/finance.model';

const INR = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
function validAmount(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function listedScholarshipAmount(row: Pick<ScholarshipDoc,'amountMin'|'amountMax'|'amountNote'>): string {
    if (row.amountNote?.trim()) return row.amountNote.trim();
    const min = validAmount(row.amountMin) ? row.amountMin : null;
    const max = validAmount(row.amountMax) ? row.amountMax : null;
    if (min !== null && max !== null) {
        if (min > max) return 'Check provider guidelines';
        return min === max ? INR.format(min) : `${INR.format(min)} – ${INR.format(max)}`;
    }
    if (max !== null) return `Up to ${INR.format(max)}`;
    if (min !== null) return `Listed minimum ${INR.format(min)}; maximum not recorded`;
    return 'Not recorded';
}
export function recordedScholarshipDate(value: Date | string | null | undefined): string {
    if (!value) return 'Not recorded';
    const timestamp = new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return 'Not recorded';
    const day = 86_400_000, ist = 330 * 60_000;
    if (timestamp % day === 0 || (timestamp+ist) % day === 0) return formatDate(new Date(timestamp));
    return formatDate(new Date(timestamp),{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
}
export function scholarshipSource(row: Pick<ScholarshipDoc,'sourceUrl'|'sourceRetrievedAt'|'applicationUrl'>) {
    return { evidenceUrl:safeCatalogueEvidenceUrl(row.sourceUrl), applicationUrl:safeCatalogueEvidenceUrl(row.applicationUrl), checkedOn:row.sourceRetrievedAt && Number.isFinite(new Date(row.sourceRetrievedAt).getTime()) ? formatDate(row.sourceRetrievedAt) : null };
}
