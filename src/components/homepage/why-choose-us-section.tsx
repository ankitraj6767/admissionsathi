'use client';

import { Card, IconTile } from '@/components/ui/primitives';
import { replaceLegacyHomepageCopy } from '@/config/homepage-sources';
import type { WhyChooseUsConfig } from '@/schemas/homepage.schema';

/** Concrete ways to use the platform, with editorially controlled copy. */
export function WhyChooseUsSection({
    heading,
    description,
    config,
}: {
    heading: string;
    description?: string;
    config: WhyChooseUsConfig;
}) {
    if (config.items.length === 0) return null;

    return (
        <Card as="section" aria-labelledby="why-choose-us-heading" className="p-5 sm:p-6">
            <div className="mb-5">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-navy-600">Make an informed choice</p>
                <h2 id="why-choose-us-heading" className="mt-1 text-xl font-extrabold text-navy-900 sm:text-2xl">{heading}</h2>
                {description ? (
                    <p className="mt-2 text-sm text-ink-soft">{replaceLegacyHomepageCopy(description)}</p>
                ) : null}
            </div>

            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {config.items.map((item) => (
                    <li key={item.title} className="rounded-2xl border border-line bg-muted/40 p-4">
                        <IconTile icon={item.icon} tone={item.tone ?? 'navy'} />
                        <h3 className="mt-3 text-base font-extrabold leading-snug text-ink">{replaceLegacyHomepageCopy(item.title)}</h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{replaceLegacyHomepageCopy(item.description)}</p>
                    </li>
                ))}
            </ul>
        </Card>
    );
}
