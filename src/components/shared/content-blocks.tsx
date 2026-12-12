import { cn } from '@/lib/utils';

// Reuse the shared view code for navigation instead of serializing every
// wrapper and icon into the RSC response. Rich text stays on the server.
export { CtaBanner, KeyValueGrid, LinkTileGrid, SectionCard } from './section-views';

/** Renders CMS rich text safely-scoped inside the `.prose-sathi` stylesheet. */
export function RichText({ html, className }: { html?: string; className?: string }) {
    if (!html) return null;
    return (
        <div
            className={cn('prose-sathi', className)}
            /**
             * Safe because every write path runs `sanitizeRichText`
             * (`src/lib/html/sanitize.ts`) inside the Zod schema, so the stored
             * value is already reduced to the allow-list this stylesheet covers.
             * Never pass visitor-submitted HTML here — only CMS fields.
             */
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
}

export function FaqAccordion({
    faqs,
    className,
}: {
    faqs: { question: string; answer: string }[];
    className?: string;
}) {
    if (faqs.length === 0) return null;
    return (
        <div className={cn('divide-y divide-line', className)}>
            {faqs.map((faq, index) => (
                <details key={index} className="group py-3" open={index === 0}>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-bold text-ink marker:hidden">
                        {faq.question}
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line text-ink-soft transition-transform group-open:rotate-45">
                            +
                        </span>
                    </summary>
                    <div className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
                        <RichText html={faq.answer} />
                    </div>
                </details>
            ))}
        </div>
    );
}

export function DataNotice({ note, className }: { note?: string; className?: string }) {
    if (!note) return null;
    return (
        <p
            className={cn(
                'rounded-[10px] border border-orange-100 bg-orange-50 px-3 py-2 text-[11.5px] leading-relaxed text-orange-700',
                className,
            )}
        >
            {note}
        </p>
    );
}
