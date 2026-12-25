'use client';

import { getImageProps } from 'next/image';
import { useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { DEFAULT_BRANDING, type BrandingConfig } from '@/lib/branding';
import { cn } from '@/lib/utils';

/** Use the existing Next optimizer for supported hosts at emblem size.
 * Unsupported CMS hosts still use the prior native-image fallback. */
export function brandEmblemImage(url: string, width: number): { src: string; srcSet?: string } {
    const plain = { src: url };
    try {
        const hosted = url.startsWith('/') && !url.startsWith('//') || (() => {
            const parsed = new URL(url);
            return parsed.protocol === 'https:' && !parsed.username && !parsed.password &&
                (parsed.hostname === 'res.cloudinary.com' || parsed.hostname === 'images.unsplash.com' ||
                    parsed.hostname.endsWith('.s3.amazonaws.com'));
        })();
        if (!hosted) return plain;
        const { props } = getImageProps({ src: url, alt: '', width, height: width });
        return { src: props.src, srcSet: props.srcSet };
    } catch { return plain; }
}

/**
 * Shared dynamic site wordmark. The configured asset fills the emblem slot,
 * while the site name and tagline remain live text sourced from settings.
 * The inline emblem is used for the bundled wordmark and failed assets.
 */
export function BrandLogo({
    className,
    variant = 'light',
    showTagline = true,
    compact = false,
    href = '/',
    branding = DEFAULT_BRANDING,
    onNavigate,
}: {
    className?: string;
    variant?: 'light' | 'dark';
    showTagline?: boolean;
    compact?: boolean;
    href?: string | null;
    branding?: BrandingConfig;
    onNavigate?: React.MouseEventHandler<HTMLAnchorElement>;
}) {
    const assetUrl = variant === 'dark' ? branding.logoDarkUrl : branding.logoUrl;
    // The bundled SVGs are complete wordmarks, not square emblems. Render
    // the inline mark with live CMS text instead of cropping/duplicating them.
    const usesBundledWordmark = assetUrl === DEFAULT_BRANDING.logoUrl || assetUrl === DEFAULT_BRANDING.logoDarkUrl;
    const [failedAsset, setFailedAsset] = useState<string | null>(null);
    const navy = variant === 'light' ? '#073174' : '#FFFFFF';
    const soft = variant === 'light' ? '#667085' : 'rgba(255,255,255,0.72)';
    const words = branding.name.trim().split(/\s+/);
    const accent = words.length > 1 ? words.pop() : '';
    const primary = words.join(' ') || branding.name;

    const emblemSize = compact ? 44 : 48;
    const deferred = variant === 'dark' && !compact;
    const content = (
        <span className={cn('inline-flex min-w-0 items-center gap-2.5', compact && 'gap-1.5 sm:gap-2.5', className)}>
            {assetUrl && !usesBundledWordmark && failedAsset !== assetUrl ? (
                // Branding URLs are administrator-controlled and may point to
                // any HTTPS media host allowed by the deployment CSP.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    {...brandEmblemImage(assetUrl, emblemSize)}
                    width={emblemSize}
                    height={emblemSize}
                    loading={deferred ? 'lazy' : 'eager'}
                    fetchPriority={deferred ? 'low' : undefined}
                    alt=""
                    aria-hidden="true"
                    className={cn('h-12 w-12 shrink-0 rounded-full bg-white object-contain', compact && 'h-9 w-9 sm:h-11 sm:w-11')}
                    decoding="async"
                    onError={() => setFailedAsset(assetUrl)}
                />
            ) : (
                <span className={cn('relative inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full', compact && 'h-9 w-9 sm:h-11 sm:w-11')}>
                    <svg viewBox="0 0 44 44" className='h-full w-full' aria-hidden="true">
                        <circle cx="22" cy="22" r="20.5" fill={variant === 'light' ? '#EEF4FF' : 'rgba(255,255,255,0.12)'} />
                        <path d="M22 9.5 34 15l-12 5.5L10 15l12-5.5Z" fill={variant === 'light' ? '#073174' : '#FFFFFF'} />
                        <path d="M22 22.6 31 18.5v5.4c0 3.6-3.9 6.6-9 6.6s-9-3-9-6.6v-5.4l9 4.1Z" fill="#FF6B17" />
                        <circle cx="33.4" cy="20.4" r="2" fill="#0AA39A" />
                        <path d="M33.4 22.4v5.2" stroke="#0AA39A" strokeWidth="1.6" strokeLinecap="round" />
                        <path d="M14 33.5h16" stroke={variant === 'light' ? '#073174' : '#FFFFFF'} strokeWidth="2.2" strokeLinecap="round" />
                    </svg>
                </span>
            )}

            <span className="flex min-w-0 flex-col leading-none">
                <span className={cn('flex min-w-0 flex-wrap items-baseline gap-x-1 gap-y-0.5 font-display text-[17px] font-extrabold tracking-tight', compact && 'text-sm sm:text-[17px]')}>
                    <span data-brand-name className="min-w-0 break-words uppercase [overflow-wrap:anywhere]" style={{ color: navy }}>{primary}</span>
                    {accent ? <span data-brand-name className="min-w-0 break-words uppercase text-orange [overflow-wrap:anywhere]">{accent}</span> : null}
                </span>
                {showTagline ? (
                    <span className={cn('mt-1 truncate text-[10px] font-medium tracking-wide', compact && 'hidden sm:block')} style={{ color: soft }}>
                        {branding.tagline}
                    </span>
                ) : null}
            </span>
        </span>
    );

    if (!href) return content;

    return (
        <Link href={href} onClick={onNavigate} className={cn('inline-flex min-w-0 max-w-full items-center')} aria-label={`${branding.name} home`}>
            {content}
        </Link>
    );
}
