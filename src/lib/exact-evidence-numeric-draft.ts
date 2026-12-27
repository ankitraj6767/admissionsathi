/** Store small, complete input drafts only. Oversized paste is explicitly invalid,
 * never a truncated prefix that could become another valid score or rank. */
export function exactEvidenceNumericDraft(raw: string): string {
    return raw.length <= 64 ? raw : '[Input too long]';
}
