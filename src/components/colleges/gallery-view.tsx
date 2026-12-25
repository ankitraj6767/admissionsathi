'use client';

import * as React from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Expand, ImageOff, Play } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { cn } from '@/lib/utils';
import {
    gallerySourceLabel, publicGalleryTile, publicGalleryTour, publicImageMode,
    type GalleryTile,
} from '@/lib/media/public-gallery-media';

export type { GalleryTile } from '@/lib/media/public-gallery-media';

export interface GalleryViewProps {
    items: GalleryTile[];
    collegeName: string;
    /** Historical single video, validated and loaded only on request. */
    tourEmbedUrl?: string | null;
}
type Filter = 'all' | 'image' | 'video';

/** Render only supported image destinations. Unknown legitimate HTTPS sources
 * stay accessible through the source link, without a broken CSP-blocked image. */
function GalleryPicture({ src, alt, thumbnail = false }: { src?: string; alt: string; thumbnail?: boolean }) {
    const [failedSource, setFailedSource] = React.useState<string | null>(null);
    const mode = src ? publicImageMode(src) : 'source-only';
    if (!src || failedSource === src || mode === 'source-only') {
        return (
            <span className={cn('flex min-h-24 w-full flex-col items-center justify-center gap-2 bg-navy-900 p-3 text-center text-xs font-medium text-white/90', thumbnail ? 'h-full' : 'min-h-40 rounded-xl')}>
                <ImageOff className="h-6 w-6" aria-hidden />
                {src && mode === 'source-only' ? 'Image hosted externally' : 'Image preview unavailable'}
            </span>
        );
    }
    const imageClass = thumbnail ? 'h-full w-full object-cover' : 'max-h-[min(58dvh,36rem)] w-full rounded-xl object-contain';
    if (mode === 'optimized' && thumbnail) {
        return <Image src={src} alt={alt} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover" onError={() => setFailedSource(src)} />;
    }
    if (mode === 'optimized') {
        // Fixed aspect container prevents layout shift while loading the selected image.
        return <div className="relative h-[min(58dvh,36rem)] w-full">
            <Image src={src} alt={alt} fill sizes="(max-width: 768px) 95vw, 1100px" className="rounded-xl object-contain"
                onError={() => setFailedSource(src)} />
        </div>;
    }
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer"
            className={imageClass} onError={() => setFailedSource(src)} />
    );
}

function MediaSource({ item, dark = false }: { item: GalleryTile; dark?: boolean }) {
    const external = item.url.startsWith('https://');
    return <div className={cn('flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs', dark ? 'text-white/75' : 'text-ink-soft')}>
        <span className="break-all">Source: {gallerySourceLabel(item.url)}</span>
        <a href={item.url} target="_blank" rel="noopener noreferrer" className={cn('inline-flex min-h-11 items-center font-bold underline underline-offset-2', dark ? 'text-white' : 'text-navy-700')}>
            {external ? 'Open original source' : 'Open media file'} <span className="sr-only">(new tab)</span>
        </a>
    </div>;
}

/** Responsive gallery and modal. Photos preserve supplied captions; no caption
 * or URL is treated as independent verification of a campus or facility. */
export function GalleryView({ items, collegeName, tourEmbedUrl }: GalleryViewProps) {
    const [filter, setFilter] = React.useState<Filter>('all');
    const [openKey, setOpenKey] = React.useState<string | null>(null);
    const [playbackKey, setPlaybackKey] = React.useState<string | null>(null);
    const all = React.useMemo(() => {
        const safe = items.map(publicGalleryTile).filter((item): item is GalleryTile => item !== null);
        const tour = publicGalleryTour(tourEmbedUrl);
        if (tour && !safe.some((item) => item.kind === 'video' && item.embedUrl === tour.embedUrl)) safe.unshift(tour);
        return safe.map((item, index) => ({ item, key: `${item.kind}:${item.url}:${index}` }));
    }, [items, tourEmbedUrl]);
    const imageCount = all.filter(({ item }) => item.kind === 'image').length;
    const videoCount = all.length - imageCount;
    // If props change and a filter no longer has any items, use all without
    // leaving a filtered blank panel or a lightbox pointing at another item.
    const activeFilter = (filter === 'image' && !imageCount) || (filter === 'video' && !videoCount) ? 'all' : filter;
    const visible = activeFilter === 'all' ? all : all.filter(({ item }) => item.kind === activeFilter);
    const openIndex = visible.findIndex(({ key }) => key === openKey);
    const current = openIndex >= 0 ? visible[openIndex] : undefined;
    const close = () => { setOpenKey(null); setPlaybackKey(null); };
    const step = (direction: -1 | 1) => {
        if (!current || visible.length < 2) return;
        const next = visible[(openIndex + direction + visible.length) % visible.length]!;
        setOpenKey(next.key);
        setPlaybackKey(null);
    };
    const open = (entry: typeof all[number]) => {
        setOpenKey(entry.key);
        setPlaybackKey(null);
    };
    const filters: { key: Filter; label: string; count: number }[] = [
        { key: 'all', label: 'All', count: all.length },
        { key: 'image', label: 'Photos', count: imageCount },
        { key: 'video', label: 'Videos', count: videoCount },
    ];

    if (all.length === 0) return <p role="status" className="rounded-xl border border-dashed border-line p-5 text-sm text-ink-soft">No suitable published media is available for this listing.</p>;

    return (
        <div className="min-w-0 space-y-4">
            {imageCount > 0 && videoCount > 0 ? (
                <div role="group" aria-label="Filter gallery" className="flex flex-wrap gap-2">
                    {filters.map((option) => (
                        <button key={option.key} type="button" aria-pressed={activeFilter === option.key}
                            onClick={() => { close(); setFilter(option.key); }}
                            className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange',
                                activeFilter === option.key ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink hover:bg-navy-50')}>
                            {option.label} <span className={activeFilter === option.key ? 'text-white/80' : 'text-ink-soft'}>{option.count}</span>
                        </button>
                    ))}
                </div>
            ) : null}

            <ul className="grid min-w-0 grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                {visible.map((entry, index) => {
                    const { item, key } = entry;
                    const caption = item.caption || item.alt || (item.kind === 'video' ? 'Supplied video' : 'Supplied image');
                    return (
                        <li key={key} className="min-w-0">
                            <button type="button" onClick={() => open(entry)}
                                className="group block h-full w-full min-w-0 overflow-hidden rounded-xl border border-line bg-white text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange">
                                <span className="relative block aspect-[4/3] overflow-hidden bg-navy-900">
                                    <GalleryPicture src={item.kind === 'video' ? item.thumbnailUrl : item.url} alt="" thumbnail />
                                    <span className={cn('absolute flex items-center justify-center bg-black/45 text-white',
                                        item.kind === 'video' ? 'inset-0' : 'right-2 top-2 h-9 w-9 rounded-full')}>
                                        {item.kind === 'video'
                                            ? <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-navy-900"><Play className="ml-0.5 h-6 w-6" aria-hidden /></span>
                                            : <Expand className="h-4 w-4" aria-hidden />}
                                    </span>
                                </span>
                                <span className="block p-3">
                                    <span className="block break-words text-sm font-bold text-navy-900">{caption}</span>
                                    <span className="mt-1 block break-all text-[11px] text-ink-soft">{gallerySourceLabel(item.url)}</span>
                                    <span className="sr-only">{item.kind === 'video'
                                        ? `Play video ${index + 1} of ${visible.length}`
                                        : `Open photo ${index + 1} of ${visible.length} full screen`}</span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>

            <Modal open={Boolean(current)} onClose={close} tone="dark" size="full" hideTitle
                title={current?.item.caption || current?.item.alt || `${collegeName} gallery item ${openIndex + 1} of ${visible.length}`}
                onKeyDown={(event) => {
                    // Native controls and embedded player own their arrow keys.
                    if (event.target instanceof HTMLElement && event.target.closest('video, audio, iframe, input, select, textarea, [contenteditable="true"]')) return;
                    if (visible.length > 1 && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
                        event.preventDefault();
                        step(event.key === 'ArrowRight' ? 1 : -1);
                    }
                }}>
                {current ? (
                    <div className="flex min-w-0 flex-col gap-3">
                        <div className="min-w-0">
                            {current.item.kind === 'video' && current.item.embedUrl ? (
                                <div className="space-y-3 rounded-xl bg-navy-900 p-3 text-center text-white">
                                    {playbackKey === current.key ? (
                                        <div className="mx-auto aspect-video w-full max-w-5xl overflow-hidden rounded-xl bg-black">
                                            {current.item.videoProvider === 'file' ? (
                                                <video key={current.key} src={current.item.embedUrl} controls playsInline preload="metadata"
                                                    className="h-full w-full" aria-label={current.item.caption || 'Supplied video'} />
                                            ) : (
                                                <iframe key={current.key} src={current.item.embedUrl} title={current.item.caption || 'Supplied video'}
                                                    referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-presentation"
                                                    allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen
                                                    className="h-full w-full" />
                                            )}
                                        </div>
                                    ) : <p className="p-3 text-sm">Video is hosted by {gallerySourceLabel(current.item.url)}. It loads only when you choose to play.</p>}
                                    <button type="button" onClick={() => setPlaybackKey(playbackKey === current.key ? null : current.key)}
                                        aria-expanded={playbackKey === current.key} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-navy-900">
                                        <Play className="h-4 w-4" aria-hidden /> {playbackKey === current.key ? 'Hide video player' : 'Load video player'}
                                    </button>
                                </div>
                            ) : <GalleryPicture src={current.item.url} alt={current.item.alt || current.item.caption || 'Image supplied for this listing'} />}
                        </div>
                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                            {visible.length > 1 && <button type="button" onClick={() => step(-1)} aria-label="Previous item"
                                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl bg-white/15 px-3 text-white focus-visible:outline-2 focus-visible:outline-white">
                                <ChevronLeft className="h-5 w-5" aria-hidden /><span className="hidden sm:inline text-sm">Previous</span>
                            </button>}
                            <p aria-live="polite" className="text-sm font-semibold text-white/80">{openIndex + 1} of {visible.length}</p>
                            {visible.length > 1 && <button type="button" onClick={() => step(1)} aria-label="Next item"
                                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl bg-white/15 px-3 text-white focus-visible:outline-2 focus-visible:outline-white">
                                <span className="hidden sm:inline text-sm">Next</span><ChevronRight className="h-5 w-5" aria-hidden />
                            </button>}
                        </div>
                        <div className="min-w-0 text-center">
                            {current.item.caption || current.item.alt ? <p className="break-words text-sm font-semibold text-white">{current.item.caption || current.item.alt}</p> : null}
                            <MediaSource item={current.item} dark />
                            {current.item.kind === 'video' && <p className="text-xs text-white/70">Captions may not be supplied. Use the player’s caption controls or open the original source if available.{current.item.videoProvider !== 'file' && playbackKey === current.key ? ' Tab back to the gallery controls to use Escape; the embedded provider handles keys within its own player.' : ''}</p>}
                        </div>
                    </div>
                ) : null}
            </Modal>
        </div>
    );
}
