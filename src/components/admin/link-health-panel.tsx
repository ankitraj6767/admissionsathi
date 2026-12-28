'use client';

import { useState, useTransition } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/primitives';
import { rescanLinkHealthAction } from '@/actions/admin/seo.actions';
import { formatRelativeTime } from '@/lib/utils';
import type { LinkHealthReport } from '@/services/link-health.service';

const SOURCE_LABELS: Record<string, string> = {
    article: 'Article',
    news: 'News',
    navigation: 'Navigation',
    redirect: 'Redirect',
    page: 'Page',
};

/** Broken internal links, with a link straight to the record that holds each one. */
export function LinkHealthPanel({ report }: { report: LinkHealthReport }) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

    const rescan = () => {
        if (pending) return;
        setNotice(null);
        startTransition(async () => {
            try {
                const result = await rescanLinkHealthAction();
                setNotice(result.ok ? { ok: true, text: result.message ?? 'Scan complete.' } : { ok: false, text: result.error });
                if (result.ok) router.refresh();
            } catch {
                setNotice({ ok: false, text: 'The rescan could not be confirmed.' });
            }
        });
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <Badge tone={report.brokenCount > 0 ? 'amber' : report.truncated || !report.internalChecked ? 'neutral' : 'green'} size="lg">
                    {report.brokenCount} broken
                </Badge>
                <Badge tone="neutral" size="lg">
                    {report.internalChecked} internal checked
                </Badge>
                <Badge tone="neutral" size="lg">
                    {report.externalSkipped} external skipped
                </Badge>
                <button
                    type="button"
                    onClick={rescan}
                    disabled={pending}
                    className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-line px-3 text-[12px] font-bold text-ink hover:border-navy-200 disabled:opacity-60"
                >
                    <RefreshCw className={`h-3.5 w-3.5 ${pending ? 'animate-spin' : ''}`} aria-hidden />
                    Rescan
                </button>
            </div>

            <p className="text-[11.5px] text-ink-soft">
                Displayed scan {formatRelativeTime(report.scannedAt)}. This advisory check uses stored slugs and supported routes, not live HTTP responses. External links are counted but not verified.
                {report.truncated ? ' Scan coverage was limited by the per-collection record cap; some stored links may not have been checked.' : ''}
            </p>

            <div aria-live="polite">
                {notice ? (
                    <p role={notice.ok ? 'status' : 'alert'} className={`rounded-[10px] border px-3 py-2 text-[12px] font-semibold ${notice.ok ? 'border-line bg-muted text-ink' : 'border-red-100 bg-red-50 text-red-alert'}`}>
                        {notice.text}{notice.ok ? '' : ' The displayed report is the previous scan; retry to refresh it.'}
                    </p>
                ) : null}
            </div>

            {report.brokenCount === 0 ? (
                <p className={`rounded-[10px] border px-3 py-2 text-[12px] font-semibold ${report.truncated || !report.internalChecked ? 'border-amber-100 bg-amber-50 text-ink' : 'border-green-50 bg-green-50 text-green'}`}>
                    {report.internalChecked === 0 ? 'No internal links were checked in this scan.' : 'No link issues were flagged in the checked records.'}
                    {report.truncated ? ' Unchecked records remain outside this result.' : ''} This does not verify live page availability.
                </p>
            ) : (
                <>
                    {report.broken.length < report.brokenCount ? <p className="text-xs text-ink-soft">Showing the first {report.broken.length} of {report.brokenCount} flagged links.</p> : null}
                    <ul className="divide-y divide-line">
                        {report.broken.map((link, index) => (
                            <li key={`${link.href}-${index}`} className="flex flex-wrap items-center gap-2 py-2 text-[12px]">
                                <Badge tone="neutral">{SOURCE_LABELS[link.sourceType] ?? link.sourceType}</Badge>
                                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-red-alert">
                                    {link.href}
                                </code>
                                <span className="min-w-0 flex-1 truncate text-ink-soft">{link.sourceLabel}</span>
                                <Link href={link.editHref} className="shrink-0 font-bold text-navy-600 hover:text-orange">
                                    Fix →
                                </Link>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}
