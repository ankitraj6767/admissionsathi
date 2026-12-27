import Image from 'next/image';
import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import type { InstitutionMediaReference } from '@/lib/institution-media-references';
import { LicensedCampusPhotoFigure } from './licensed-campus-photo-preview';
import type { LicensedCampusPhotoOverlay } from '@/lib/licensed-campus-photo-overlays';

const types: Record<InstitutionMediaReference['media'][number]['kind'], string> = {
    'photo-gallery': 'Institution gallery',
    'photo-document': 'Institution publication',
    'photo-video-gallery': 'Institution photo and video gallery',
    'virtual-tour': 'Institution virtual tour',
    'video-tour': 'Institution video page',
    'official-video-link': 'Video linked by institution',
};

export function CollegeMediaReferences({ reference, reviewedOn, supplementalPhoto }: { reference: InstitutionMediaReference; reviewedOn: string; supplementalPhoto?: LicensedCampusPhotoOverlay | null }) {
    const extra=reference.photos.length===0?supplementalPhoto:null;
    const photoCount=reference.photos.length+(extra?1:0);
    return (
        <SectionCard title="Source-reviewed campus media" icon="Palette" description={`${photoCount} licensed photo preview${photoCount === 1 ? '' : 's'} · ${reference.media.length} official media link${reference.media.length === 1 ? '' : 's'}`}>
            <p className="mb-4 rounded-xl border border-line bg-muted/45 p-3 text-sm leading-relaxed text-ink-soft">
                Photographs are linked to their original Wikimedia Commons file and license. They may be historical, and they do not verify current facilities or availability. Official institution media opens externally; no third-party video plays automatically. Sources reviewed {reviewedOn}.
            </p>
            <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-3">
                    <h3 className="text-sm font-extrabold text-navy-900">Licensed campus photographs</h3>
                    {extra ? <LicensedCampusPhotoFigure overlay={extra} /> : reference.photos.length === 0 ? (
                        <p role="status" className="rounded-xl border border-dashed border-line bg-white p-4 text-sm text-ink-soft">{reference.missingPhotoNote}</p>
                    ) : reference.photos.map(photo => (
                        <figure key={photo.sourceUrl} className="min-w-0 overflow-hidden rounded-xl border border-line bg-white">
                            <Image src={photo.preview.path}
                                width={photo.preview.width} height={photo.preview.height}
                                alt={photo.caption} loading="lazy" decoding="async" unoptimized
                                className="block max-h-[360px] w-full bg-muted/35 object-contain" />
                            <figcaption className="space-y-1 p-3 text-xs leading-relaxed text-ink-soft">
                                <p className="text-sm font-bold text-navy-900 break-words">{photo.caption}</p>
                                <p className="break-words">Photograph: {photo.author} · {photo.licenseUrl ? (
                                    <SafeLink href={photo.licenseUrl} className="font-semibold text-navy-700 underline">{photo.license}</SafeLink>
                                ) : 'Public domain (see file declaration)'}</p>
                                {photo.sourceDateLabel ? <p>File record date: {photo.sourceDateLabel}. May be upload rather than capture date.</p> : null}
                                <p>Wikimedia Commons resized preview, stored unchanged.</p>
                                <SafeLink href={photo.sourceUrl} className="inline-flex min-h-11 font-semibold text-navy-700 underline">View original file and attribution</SafeLink>
                            </figcaption>
                        </figure>
                    ))}
                </div>
                <div className="min-w-0">
                    <h3 className="mb-3 text-sm font-extrabold text-navy-900">Official institution media and tours</h3>
                    <ul className="space-y-2">
                        {reference.media.map(media => (
                            <li key={media.sourceUrl} className="rounded-xl border border-line bg-white p-3">
                                <p className="text-[11px] font-bold uppercase tracking-wide text-navy-600">{types[media.kind]}</p>
                                <SafeLink href={media.sourceUrl} className="inline-flex min-h-11 text-sm font-bold text-navy-900 underline break-words">{media.title}</SafeLink>
                                <p className="text-xs leading-relaxed text-ink-soft">{media.sourceNote}</p>
                                {media.issuerProofUrl ? <SafeLink href={media.issuerProofUrl} className="inline-flex min-h-11 text-xs font-semibold text-navy-700 underline">Institution page linking this video</SafeLink> : null}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </SectionCard>
    );
}
