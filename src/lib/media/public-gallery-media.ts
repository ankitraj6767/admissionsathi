import { parseVideoUrl, type ParsedVideo } from './video';

/** View-time safeguards for historical CMS data. No remote validation or fetch. */
const LOCAL_ORIGIN = 'https://gallery.invalid';
const VIDEO_EXTENSION = /\.(?:mp4|webm|ogg|mov|m4v)$/i;
const LOCAL_IMAGE_EXTENSION = /\.(?:jpe?g|png|webp|avif|gif|svg|bmp)$/i;

export type GalleryTile = {
    kind: 'image' | 'video';
    url: string;
    alt?: string;
    caption?: string;
    width?: number;
    height?: number;
    blurDataUrl?: string;
    embedUrl?: string;
    thumbnailUrl?: string;
    videoProvider?: 'youtube' | 'vimeo' | 'file';
    isTour?: boolean;
};

/** Absolute local paths or real HTTPS origins only. Block protocol-relative,
 * control/backslash, credentials, custom ports, traversal and executable paths.
 */
export function publicMediaUrl(input: unknown): string | null {
    if (typeof input !== 'string') return null;
    const value = input.trim();
    if (!value || value.length > 2000 || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
    try {
        if (value.startsWith('/')) {
            if (value.startsWith('//') || value.includes('#')) return null;
            const rawPath = value.split('?')[0]!;
            const segments = rawPath.slice(1).split('/').map(decodeURIComponent);
            if (segments.some((segment) => !segment || segment === '.' || segment === '..' || /[/\\\u0000-\u001f]/.test(segment))) return null;
            const url = new URL(value, LOCAL_ORIGIN);
            return url.origin === LOCAL_ORIGIN ? url.pathname + url.search : null;
        }
        const url = new URL(value);
        if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return null;
        if (/\.(?:html?|js|mjs|xml)(?:\/|$)/i.test(decodeURIComponent(url.pathname))) return null;
        return url.href;
    } catch {
        return null;
    }
}

/** Match actual Next image optimizer and direct-image CSP hosts, not a generic URL guess. */
export function publicImageMode(url: string): 'optimized' | 'direct' | 'source-only' {
    if (url.startsWith('/')) return LOCAL_IMAGE_EXTENSION.test(url.split('?')[0]!) ? 'optimized' : 'source-only';
    try {
        const host = new URL(url).hostname.toLowerCase();
        if (host === 'res.cloudinary.com' || host === 'images.unsplash.com' || /^[a-z0-9.-]+\.s3\.amazonaws\.com$/i.test(host)) return 'optimized';
        if (host === 'i.ytimg.com' || host === 'i.vimeocdn.com') return 'direct';
    } catch { /* no image */ }
    return 'source-only';
}

/** Derive the player from the supplied canonical source, never from an unchecked stored iframe URL. */
export function publicVideo(input: unknown): ParsedVideo | null {
    const safe = publicMediaUrl(input);
    if (!safe) return null;
    if (safe.startsWith('/')) {
        if (!VIDEO_EXTENSION.test(safe.split('?')[0]!)) return null;
        return { provider: 'file', embedUrl: safe, sourceUrl: safe };
    }
    const url = new URL(safe);
    // The admin parser's generated privacy-enhanced URL can itself be a legacy source.
    const noCookieId = url.hostname === 'www.youtube-nocookie.com' || url.hostname === 'youtube-nocookie.com'
        ? /^\/embed\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1] : undefined;
    if (noCookieId) return {
        provider: 'youtube', videoId: noCookieId,
        embedUrl: `https://www.youtube-nocookie.com/embed/${noCookieId}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${noCookieId}/hqdefault.jpg`,
        sourceUrl: safe,
    };
    const parsed = parseVideoUrl(safe);
    return parsed && publicMediaUrl(parsed.embedUrl) ? parsed : null;
}

export function publicGalleryTile(item: GalleryTile): GalleryTile | null {
    const source = publicMediaUrl(item.url);
    if (!source) return null;
    if (item.kind === 'video') {
        const video = publicVideo(source);
        if (!video) return null;
        return {
            kind: 'video', url: video.sourceUrl, embedUrl: video.embedUrl, videoProvider: video.provider,
            thumbnailUrl: publicMediaUrl(item.thumbnailUrl) ?? video.thumbnailUrl,
            alt: item.alt, caption: item.caption, isTour: item.isTour,
        };
    }
    if (source.startsWith('/') && !LOCAL_IMAGE_EXTENSION.test(source.split('?')[0]!)) return null;
    return {
        kind: 'image', url: source, alt: item.alt, caption: item.caption,
        width: item.width, height: item.height,
        // No arbitrary stored data/blob URL enters a CSS image placeholder.
    };
}

export function publicGalleryTour(input: unknown): GalleryTile | null {
    const video = publicVideo(input);
    return video ? {
        kind: 'video', url: video.sourceUrl, embedUrl: video.embedUrl, videoProvider: video.provider,
        thumbnailUrl: video.thumbnailUrl, caption: 'Campus tour supplied for this listing', isTour: true,
    } : null;
}

export function gallerySourceLabel(url: string): string {
    if (url.startsWith('/')) return 'Website media library';
    try { return new URL(url).hostname; } catch { return 'Source not recorded'; }
}
