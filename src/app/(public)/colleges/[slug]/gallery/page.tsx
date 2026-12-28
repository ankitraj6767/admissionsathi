import { getNonrankedCampusMediaReferencesCohort7, nonrankedCampusMediaCohort7ReviewedOn } from '@/lib/nonranked-campus-media-cohort7';
import { getNonrankedCampusMediaReferencesCohort6, nonrankedCampusMediaCohort6ReviewedOn } from '@/lib/nonranked-campus-media-cohort6';
import { getNonrankedCampusMediaReferencesCohort5, nonrankedCampusMediaCohort5ReviewedOn } from '@/lib/nonranked-campus-media-cohort5';
import { getNonrankedCampusMediaReferencesCohort4, nonrankedCampusMediaCohort4ReviewedOn } from '@/lib/nonranked-campus-media-cohort4';
import { getNonrankedCampusMediaReferencesCohort3, nonrankedCampusMediaCohort3ReviewedOn } from '@/lib/nonranked-campus-media-cohort3';
import { getNonrankedCampusMediaReferencesCohort2, nonrankedCampusMediaCohort2ReviewedOn } from '@/lib/nonranked-campus-media-cohort2';
import { NonrankedCampusMediaPanel } from '@/components/colleges/nonranked-campus-media';
import { getNonrankedCampusMediaReferences } from '@/lib/nonranked-campus-references';
import { RankedCampusMediaPanel } from '@/components/colleges/ranked-campus-media';
import { getRankedCampusMedia } from '@/lib/ranked-campus-media';
import { notFound } from 'next/navigation';
import { SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { GalleryView } from '@/components/colleges/gallery-view';
import { CollegeMediaReferences } from '@/components/colleges/college-media-references';
import { getInstitutionMediaReferences, institutionMediaReviewedOn } from '@/lib/institution-media-references';
import { getInstitutionMediaReferencesCohort2, institutionMediaCohort2ReviewedOn } from '@/lib/institution-media-references-cohort2';
import { getInstitutionMediaReferencesCohort3, institutionMediaCohort3ReviewedOn } from '@/lib/institution-media-references-cohort3';
import { getCollegeDetail } from '@/services/college.service';
import { collegeGalleryMedia } from '@/lib/media/college-gallery-source';
import { safeCollegeWebsite } from '@/lib/college-contact-safety';
import { getLicensedCampusPhotoOverlay, withoutDuplicateLicensedPhoto } from '@/lib/licensed-campus-photo-overlays';
import { LicensedCampusPhotoPanel } from '@/components/colleges/licensed-campus-photo-preview';

export default async function CollegeGalleryPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();
    const { college } = detail;
    const { items: editorItems, withheld } = collegeGalleryMedia(college);
    const originalReferences = getInstitutionMediaReferences(college);
    const secondReferences = originalReferences ? null : getInstitutionMediaReferencesCohort2(college);
    const references = originalReferences ?? secondReferences ?? getInstitutionMediaReferencesCohort3(college);
    const reviewedOn = originalReferences ? institutionMediaReviewedOn : secondReferences ? institutionMediaCohort2ReviewedOn : institutionMediaCohort3ReviewedOn;
    const supplementalPhoto = references?.photos.length ? null : getLicensedCampusPhotoOverlay(college);
    const items = withoutDuplicateLicensedPhoto(editorItems, supplementalPhoto);
    const photoCount = items.filter((item) => item.kind === 'image').length;
    const videoCount = items.length - photoCount;
    const summary = [
        photoCount ? `${photoCount} photo${photoCount === 1 ? '' : 's'}` : null,
        videoCount ? `${videoCount} video${videoCount === 1 ? '' : 's'}` : null,
    ].filter(Boolean).join(' • ');
    const website = safeCollegeWebsite(college.contact?.website);
    const rankedMedia = references ? [] : getRankedCampusMedia(college);
    const firstNonrankedMedia = references || rankedMedia.length ? [] : getNonrankedCampusMediaReferences(college);
    const secondNonrankedMedia = references || rankedMedia.length ? [] : getNonrankedCampusMediaReferencesCohort2(college);
    const thirdNonrankedMedia = references || rankedMedia.length || firstNonrankedMedia.length || secondNonrankedMedia.length ? [] : getNonrankedCampusMediaReferencesCohort3(college);
    const fourthNonrankedMedia = references || rankedMedia.length || firstNonrankedMedia.length || secondNonrankedMedia.length || thirdNonrankedMedia.length ? [] : getNonrankedCampusMediaReferencesCohort4(college);
    const fifthNonrankedMedia = references || rankedMedia.length || firstNonrankedMedia.length || secondNonrankedMedia.length || thirdNonrankedMedia.length || fourthNonrankedMedia.length ? [] : getNonrankedCampusMediaReferencesCohort5(college);
    const sixthNonrankedMedia = references || rankedMedia.length || firstNonrankedMedia.length || secondNonrankedMedia.length || thirdNonrankedMedia.length || fourthNonrankedMedia.length || fifthNonrankedMedia.length ? [] : getNonrankedCampusMediaReferencesCohort6(college);
    const seventhNonrankedMedia = references || rankedMedia.length || firstNonrankedMedia.length || secondNonrankedMedia.length || thirdNonrankedMedia.length || fourthNonrankedMedia.length || fifthNonrankedMedia.length || sixthNonrankedMedia.length ? [] : getNonrankedCampusMediaReferencesCohort7(college);
    const nonrankedMedia = [...firstNonrankedMedia, ...secondNonrankedMedia, ...thirdNonrankedMedia, ...fourthNonrankedMedia, ...fifthNonrankedMedia, ...sixthNonrankedMedia, ...seventhNonrankedMedia];
    const hasOfficialReferences=Boolean(references||rankedMedia.length||nonrankedMedia.length);
    const hasReviewedPhoto=Boolean(references?.photos.length||supplementalPhoto);

    return (
        <div className="min-w-0 space-y-4">
            <SectionCard title="Gallery" icon="Palette" description={summary || undefined}>
                <p className="mb-4 rounded-xl border border-navy-100 bg-navy-50 p-3 text-sm leading-relaxed text-navy-800">
                    Media is supplied for this listing. It is not independent proof of the campus, facilities or capture date.
                    {website ? <> Check the <SafeLink href={website} className="font-bold underline">institution website</SafeLink> for current campus information.</> : ' Confirm current campus information directly with the institution.'}
                </p>
                {withheld > 0 && <p className="mb-3 text-xs text-ink-soft">Some older or unsupported media is withheld rather than presented as a campus photograph.</p>}
                {items.length === 0 ? (
                    <EmptyState icon="Palette" title={hasOfficialReferences || hasReviewedPhoto ? "No editor-uploaded gallery media" : "No published campus media available"}
                        description={hasReviewedPhoto ? hasOfficialReferences ? "Reviewed photographs and official media references are available below." : "A reviewed historical campus photograph is available below." : hasOfficialReferences ? "Reviewed official institution media links are available below. No independently licensed campus photograph is available for display." : "We do not have suitable gallery photos or videos to display for this listing."}
                        action={website ? <SafeLink href={website} className="inline-flex min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white">Visit institution website</SafeLink> : undefined} />
                ) : <GalleryView items={items} collegeName={college.name} />}
            </SectionCard>
            {references && reviewedOn ? <CollegeMediaReferences reference={references} reviewedOn={reviewedOn} supplementalPhoto={supplementalPhoto} /> : null}
            {supplementalPhoto && (!references || !reviewedOn) ? <LicensedCampusPhotoPanel overlay={supplementalPhoto} /> : null}
            <RankedCampusMediaPanel rows={rankedMedia} licensedPreviewAvailable={Boolean(supplementalPhoto)} />
            <NonrankedCampusMediaPanel rows={firstNonrankedMedia} />
            <NonrankedCampusMediaPanel rows={secondNonrankedMedia} reviewedOn={nonrankedCampusMediaCohort2ReviewedOn} />
            <NonrankedCampusMediaPanel rows={thirdNonrankedMedia} reviewedOn={nonrankedCampusMediaCohort3ReviewedOn} />
            <NonrankedCampusMediaPanel rows={fourthNonrankedMedia} reviewedOn={nonrankedCampusMediaCohort4ReviewedOn} />
            <NonrankedCampusMediaPanel rows={fifthNonrankedMedia} reviewedOn={nonrankedCampusMediaCohort5ReviewedOn} />
            <NonrankedCampusMediaPanel rows={sixthNonrankedMedia} reviewedOn={nonrankedCampusMediaCohort6ReviewedOn} />
            <NonrankedCampusMediaPanel rows={seventhNonrankedMedia} reviewedOn={nonrankedCampusMediaCohort7ReviewedOn} />
        </div>
    );
}
