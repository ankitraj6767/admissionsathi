import Image from 'next/image';
import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import type { LicensedCampusPhotoOverlay } from '@/lib/licensed-campus-photo-overlays';

export function LicensedCampusPhotoFigure({overlay}:{overlay:LicensedCampusPhotoOverlay}){
    const photo=overlay.photo;
    return <figure className="min-w-0 overflow-hidden rounded-xl border border-line bg-white">
        <Image src={photo.preview.path} alt={photo.caption} width={photo.preview.width} height={photo.preview.height} loading="lazy" decoding="async" unoptimized className="block max-h-[360px] w-full bg-muted/35 object-contain" />
        <figcaption className="space-y-1 p-3 text-xs leading-relaxed text-ink-soft">
            <p className="break-words text-sm font-bold text-navy-900">{photo.caption}</p>
            <p className="break-words">Photograph: {photo.author} · <SafeLink href={photo.licenseUrl} className="font-semibold text-navy-700 underline">{photo.license}</SafeLink></p>
            <p>File record date: {photo.sourceDateLabel}. May be upload rather than capture date.</p>
            <p>Wikimedia Commons resized preview, stored unchanged. Photo reviewed <time dateTime={overlay.reviewedOn}>{overlay.reviewedOn}</time>.</p>
            <div className="flex flex-wrap gap-x-3"><SafeLink href={photo.sourceUrl} className="inline-flex min-h-11 font-semibold text-navy-700 underline">View original file and attribution</SafeLink><SafeLink href={photo.filePageRevisionUrl} className="inline-flex min-h-11 font-semibold text-navy-700 underline">Reviewed file revision</SafeLink></div>
        </figcaption>
    </figure>;
}
export function LicensedCampusPhotoPanel({overlay}:{overlay:LicensedCampusPhotoOverlay}){
    return <SectionCard title="Licensed campus photograph" icon="Palette" description="1 source-reviewed historical photo">
        <p className="mb-3 text-sm leading-relaxed text-ink-soft">This image shows a historical campus location. It is not evidence of current facilities or availability.</p>
        <LicensedCampusPhotoFigure overlay={overlay}/>
    </SectionCard>;
}
