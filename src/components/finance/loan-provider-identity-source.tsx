import { loanProviderIdentityEvidence } from '@/lib/finance/loan-provider-evidence';

type Evidence = NonNullable<ReturnType<typeof loanProviderIdentityEvidence>>;

export function LoanProviderIdentitySource({ evidence, compact = false }: { evidence: Evidence; compact?: boolean }) {
    return (
        <div className={compact ? 'mt-2 space-y-1 text-xs text-ink-soft' : 'rounded-xl border border-line bg-muted/30 p-4 text-sm leading-relaxed text-ink-soft'}>
            <p className="font-bold text-ink">Recorded identity evidence only</p>
            <p>Reviewed <time dateTime={evidence.date}>{evidence.date}</time>. Loan terms not verified by this review.</p>
            {!compact ? <p className="mt-2 break-words">{evidence.note}</p> : null}
            <a href={evidence.url} className="mt-1 inline-block break-words font-semibold text-navy-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                Open recorded lender information source
            </a>
        </div>
    );
}
