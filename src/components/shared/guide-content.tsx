import { RichText } from '@/components/shared/content-blocks';
import { isBlankHtml } from '@/lib/html/policy';
import { cn } from '@/lib/utils';

/** Catalogue fields are not current admission promises or guaranteed costs. */
export function recordedGuideAmount(value: number | null | undefined, currency?: string): string {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 'Not recorded';
    const code = currency?.trim().toUpperCase();
    if (!code || !/^[A-Z]{3}$/.test(code)) return `${value.toLocaleString('en-IN')} (currency not recorded)`;
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: code, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);
}

/** Rich text already goes through the existing CMS sanitiser; keep legitimate media-only entries. */
export function GuideContent({ html, missing }: { html?: string; missing: string }) {
    const hasContent = !isBlankHtml(html) || /<(?:img|video|table)\b/i.test(html ?? '');
    return hasContent ? <RichText html={html} className="min-w-0 break-words" /> : (
        <p className="rounded-xl border border-dashed border-line bg-muted/35 p-3.5 text-sm leading-relaxed text-ink-soft">{missing}</p>
    );
}

export function GuideFacts({ items, className }: { items: { label: string; value: React.ReactNode }[]; className?: string }) {
    return (
        <dl className={cn('grid min-w-0 grid-cols-2 gap-2 sm:gap-3', className)}>
            {items.map((item) => (
                <div key={item.label} className="min-w-0 rounded-xl border border-line bg-muted/45 p-3">
                    <dt className="break-words text-xs font-medium text-ink-soft">{item.label}</dt>
                    <dd className="mt-1 break-words text-sm font-bold text-navy-900">{item.value ?? 'Not recorded'}</dd>
                </div>
            ))}
        </dl>
    );
}
