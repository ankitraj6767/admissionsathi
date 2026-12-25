import type { HomepageSource } from '@/config/homepage-sources';

export function HomepageSourceAttribution({
    sourceUrl,
    asOf,
    className,
}: Required<HomepageSource> & { className?: string }) {
    return (
        <span className={className ?? 'mt-1 block text-xs leading-relaxed text-ink-soft'}>
            <time dateTime={asOf}>{asOf}</time>
            {' · '}
            <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline underline-offset-2"
            >
                Source <span className="sr-only">(opens in a new tab)</span>
            </a>
        </span>
    );
}
