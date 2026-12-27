import { cn } from '@/lib/utils';
import { sanitizeDisplayHtml } from '@/lib/html/sanitize';

// Reuse the shared view code for navigation instead of serializing every
// wrapper and icon into the RSC response. Rich text stays on the server.
export { CtaBanner, KeyValueGrid, LinkTileGrid, SectionCard } from './section-views';

/** Renders CMS rich text safely-scoped inside the `.prose-sathi` stylesheet. */
export function RichText({ html, className }: { html?: string; className?: string }) {
    const safeHtml = sanitizeDisplayHtml(html);
    if (!safeHtml) return null;
    return (
        <div
            className={cn('prose-sathi', className)}
            // Imported and pre-sanitizer CMS rows are untrusted at render time.
            dangerouslySetInnerHTML={{ __html: safeHtml }}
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
                'min-w-0 [overflow-wrap:anywhere] rounded-[10px] border border-orange-100 bg-orange-50 px-3 py-2 text-[11.5px] leading-relaxed text-orange-700',
                className,
            )}
        >
            {note}
        </p>
    );
}
