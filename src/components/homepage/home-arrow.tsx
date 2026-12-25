import { cn } from '@/lib/utils';

/** Decorative repeated directional affordance; text glyph avoids repeating
 * a full identical inline SVG on every homepage link. The link text remains
 * the accessible name. */
export function HomeArrow({className}: {className?: string}) {
    return <span aria-hidden="true" className={cn('inline-flex shrink-0 items-center justify-center text-[1em] leading-none', className)}>→</span>;
}
