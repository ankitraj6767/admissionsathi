import { SectionCard } from '@/components/shared/content-blocks';
import { EXAM_EVIDENCE_REVIEWED_ON, type verifiedExamApplicationEvidence } from '@/config/exam-application-evidence-2027';

type VerifiedEvidence = NonNullable<ReturnType<typeof verifiedExamApplicationEvidence>>;

export function VerifiedExamApplicationEvidence({ evidence }: { evidence: VerifiedEvidence }) {
    return (
        <SectionCard
            title={`Official ${evidence.year} requirements and guidance`}
            icon="ShieldCheck"
            description={`${evidence.issuer} · Reviewed ${EXAM_EVIDENCE_REVIEWED_ON}`}
        >
            <div className="space-y-3">
                {evidence.blocks.map((block) => (
                    <article key={block.title} className="rounded-xl border border-line bg-white p-4">
                        <h3 className="font-bold text-navy-900">{block.title}</h3>
                        <p className="mt-1 text-xs font-semibold text-ink-soft">{block.scope}</p>
                        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink">
                            {block.points.map((point) => <li key={point}>{point}</li>)}
                        </ul>
                        <div className="mt-3 space-y-1 border-t border-line pt-3 text-xs">
                            {block.sources.map((source) => (
                                <a key={source.url} href={source.url} className="block break-words font-semibold text-navy-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                                    {source.label}
                                </a>
                            ))}
                        </div>
                    </article>
                ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                These are selected, issuer-published facts for the named cycle, not a personalised eligibility decision or assurance that registration is open. Refer to the full official documents and updates before applying.
            </p>
        </SectionCard>
    );
}
