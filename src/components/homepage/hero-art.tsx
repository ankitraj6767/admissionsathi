import { getImageProps } from 'next/image';
import { preload } from 'react-dom';
import { cn } from '@/lib/utils';

export const BUNDLED_HERO_IMAGE = '/brand/hero-students-photo.webp';
const bundledLegacy = new Set(['/brand/hero-students.svg', '/brand/hero-students-mobile.svg', '/brand/hero-students-photo.png']);
const transparentPixel = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
type HeroImage = { url: string; alt?: string };

export function resolveHeroImage<T extends HeroImage | null | undefined>(image: T): T {
    return image && bundledLegacy.has(image.url) ? { ...image, url: BUNDLED_HERO_IMAGE } as T : image;
}

/** The bundled photo is 1370×1148 and object-contained within fixed 160/208px
 * heights on mobile/tablet, so request its actual painted width there. Custom
 * editorial images may have a different aspect ratio; size those to the slot. */
export function heroImageSizes(withForm: boolean, bundled: boolean) {
    const desktop = withForm
        ? '(min-width: 1536px) 360px, (min-width: 1320px) 330px, (min-width: 1024px) 26vw'
        : '(min-width: 1536px) 490px, (min-width: 1320px) 450px, (min-width: 1024px) 35vw';
    return desktop + (bundled ? ', (min-width: 640px) 250px, 192px' : ', (min-width: 768px) calc(100vw - 50px), calc(100vw - 34px)');
}

/** Browsers with srcset use the best fit; avoid a 1920px default source for
 * older clients and speculative fallback handling. */
export function heroFallbackSrc(src: string, srcSet?: string) {
    if (!srcSet) return src;
    const widths = srcSet.split(/,\s+/).flatMap((candidate) => {
        const match = candidate.match(/^(.*) (\d+)w$/);
        return match ? [{ src: match[1], width: Number(match[2]) }] : [];
    }).sort((a, b) => a.width - b.width);
    return widths.find((candidate) => candidate.width >= 768)?.src ?? widths.at(-1)?.src ?? src;
}

function imageProps(image: HeroImage, withForm: boolean) {
    const sizes = heroImageSizes(withForm, image.url === BUNDLED_HERO_IMAGE);
    const base = { alt: image.alt ?? '', ...(image.url === BUNDLED_HERO_IMAGE ? { width: 1370, height: 1148 } : {}), className: 'absolute inset-0 h-full w-full object-contain object-bottom', decoding: 'async' as const, loading: 'eager' as const, fetchPriority: 'high' as const };
    try {
        const { props } = getImageProps({ src: image.url, alt: base.alt, fill: true, sizes, fetchPriority: 'high', loading: 'eager' });
        return { ...props, ...base, src: heroFallbackSrc(props.src, props.srcSet) };
    } catch {
        // Preserve an editor's custom safe image when it is outside the
        // optimizer's host patterns; the existing CSP still governs loading.
        return { ...base, src: image.url, sizes: undefined, srcSet: undefined };
    }
}

function GatedArt({ image, withForm, desktop }: { image: HeroImage; withForm: boolean; desktop: boolean }) {
    const props = imageProps(image, withForm);
    return <picture className={desktop ? 'hidden lg:block' : 'block lg:hidden'}>
        <source media={desktop ? '(min-width: 1024px)' : '(max-width: 1023.98px)'} srcSet={props.srcSet ?? props.src} sizes={props.sizes} />
        {/* Different CMS alt descriptions need independent img elements; the
            hidden viewport uses an inline transparent fallback, not a network request. */}
        <img {...props} alt={image.alt ?? ''} src={transparentPixel} srcSet={undefined} sizes={undefined} />
    </picture>;
}

export function HeroArtwork({ desktop, mobile, withForm }: { desktop?: HeroImage | null; mobile?: HeroImage | null; withForm: boolean }) {
    if (!desktop?.url && !mobile?.url) return null;
    const image = desktop?.url ? desktop : null;
    const small = mobile?.url ? mobile : null;
    const sameAlt = (image?.alt ?? '') === (small?.alt ?? '');
    return <div className={cn('relative h-40 min-w-0 overflow-hidden rounded-b-[24px] bg-linear-to-br from-navy-50 to-orange-50 sm:h-52 lg:m-2 lg:ml-0 lg:h-auto lg:rounded-[22px]', !image && 'lg:hidden', !small && 'hidden lg:block')}>
        {image && small && (sameAlt || image.url === small.url) ? (() => {
            const desktopProps = imageProps(image, withForm);
            const mobileProps = imageProps(small, withForm);
            // Preserve an early responsive hint for the shared photo only.
            // Distinct art-directed images use the browser's media selection
            // rather than issuing both preload requests.
            if (image.url === small.url) preload(mobileProps.src, {
                as: 'image', imageSrcSet: mobileProps.srcSet, imageSizes: mobileProps.sizes, fetchPriority: 'high',
            });
            // One semantic photo with a shared description needs one img.
            // Native media selection avoids preloading a CSS-hidden desktop source.
            return <picture>
                {image.url !== small.url && <source media="(min-width: 1024px)" srcSet={desktopProps.srcSet ?? desktopProps.src} sizes={desktopProps.sizes} />}
                <img {...mobileProps} alt={image.url === small.url ? (image.alt ?? small.alt ?? '') : (small.alt ?? '')} />
            </picture>;
        })() : <>
            {image && <GatedArt image={image} withForm={withForm} desktop />}
            {small && <GatedArt image={small} withForm={withForm} desktop={false} />}
        </>}
    </div>;
}
