import Image from 'next/image';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { ArrowRight, Award, Building2, CalendarDays, CalendarCheck, Download, Globe, Info, MapPin, Users } from 'lucide-react';
import { Badge, RatingStars } from '@/components/ui/primitives';
import { Breadcrumbs } from '@/components/shared/page-header';
import { SafeLink } from '@/components/shared/safe-link';
import { safeCollegeWebsite } from '@/lib/college-contact-safety';
import { collegeProfileImage } from '@/lib/media/college-gallery-source';
import { gallerySourceLabel, publicImageMode } from '@/lib/media/public-gallery-media';
import { CollegeCardActions } from './college-card-actions';
import { recordedGuideAmount } from '@/components/shared/guide-content';
import { formatCompactINR } from '@/lib/utils';
import { PageBannerImage } from '@/components/shared/page-banner-image';
import type { CollegeDoc } from '@/db/models/college.model';

const metric = (value?: number) => typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? formatCompactINR(value) : 'Not recorded';

export function CollegeHero({ college }: { college: CollegeDoc }) {
    const base = `/colleges/${college.slug}`;
    const websiteHref = safeCollegeWebsite(college.contact?.website);
    const banner = collegeProfileImage(college, 'banner');
    const logo = collegeProfileImage(college, 'logo');
    const bannerMode = banner ? publicImageMode(banner) : 'source-only';
    const logoMode = logo ? publicImageMode(logo) : 'source-only';
    const location = [college.cityName, college.stateName].filter(Boolean).join(', ');
    const ranking = college.ranking;

    return (
        <section className="min-w-0 border-b border-navy-100 bg-linear-to-br from-white via-navy-50/60 to-orange-50/40">
            <div className="shell pt-4 sm:pt-6">
                <Breadcrumbs className="mb-4 break-words" items={[
                    { label: 'Home', href: '/' },
                    { label: 'Colleges', href: '/colleges' },
                    { label: college.shortName || college.name },
                ]} />

                <div className="grid min-w-0 items-start gap-4 pb-4 lg:grid-cols-[minmax(0,1fr)_350px] lg:gap-5">
                    <div className="relative min-w-0 overflow-hidden rounded-[24px] border border-line bg-white p-4 shadow-card sm:p-6">
                        <div className="mb-4 flex flex-wrap items-center gap-2">
                            <span className="rounded-pill bg-navy-50 px-2.5 py-1 text-xs font-bold uppercase tracking-[0.09em] text-navy-700">College profile</span>
                            {college.isSponsored ? <Badge tone="neutral">Sponsored listing</Badge> : null}
                        </div>
                        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                            <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-white sm:h-20 sm:w-20">
                                <Image src={logo && logoMode !== 'source-only' ? logo : '/brand/college-placeholder.svg'} alt="" width={80} height={80} unoptimized={logoMode === 'direct'} className="h-full w-full object-contain p-1.5" />
                            </span>
                            <div className="min-w-0">
                                <h1 className="break-words font-display text-xl font-extrabold leading-[1.2] tracking-tight text-navy-900 sm:text-3xl lg:text-[32px]">{college.name}</h1>
                                {logo && logoMode === 'source-only' ? <SafeLink href={logo} className="mt-1 text-xs text-navy-700 underline">Supplied logo source</SafeLink> : null}
                                {college.shortName && college.shortName !== college.name ? <p className="mt-1 text-sm font-semibold text-navy-700">{college.shortName}</p> : null}
                                <Link href="#college-sections" className="mt-1 inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline underline-offset-2">Jump to college sections <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden /></Link>
                            </div>
                        </div>

                        <ul className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-ink-soft">
                            {location ? <li className="flex min-w-0 items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0 text-navy-600" aria-hidden />{location}</li> : null}
                            {college.ownership ? <li className="flex min-w-0 items-center gap-1.5"><Building2 className="h-4 w-4 shrink-0 text-navy-600" aria-hidden />{college.ownership}</li> : null}
                            {college.establishedYear ? <li className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-navy-600" aria-hidden />Est. {college.establishedYear}</li> : null}
                            {college.totalStudents ? <li className="flex items-center gap-1.5"><Users className="h-4 w-4 text-navy-600" aria-hidden />{college.totalStudents.toLocaleString('en-IN')} students</li> : null}
                        </ul>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            <Link href={`${base}/reviews`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-semibold text-navy-700 hover:bg-navy-50 lg:min-h-9">
                                {college.rating?.count ? <RatingStars value={college.rating.overall ?? 0} count={college.rating.count} /> : 'No published reviews yet'}
                            </Link>
                            {ranking?.nirfOverall && ranking.year ? (
                                <Badge tone="orange">NIRF Overall #{ranking.nirfOverall} · {ranking.year}</Badge>
                            ) : ranking?.nirfCategory && ranking.nirfCategoryName && ranking.year ? (
                                <Badge tone="orange">NIRF {ranking.nirfCategoryName} #{ranking.nirfCategory} · {ranking.year}</Badge>
                            ) : null}
                            {college.accreditation?.slice(0, 2).map((item) => (
                                <span key={item} className="inline-flex items-center gap-1 rounded-pill border border-line px-2.5 py-1 text-xs font-semibold text-ink"><Award className="h-3.5 w-3.5 text-green" aria-hidden />{item}</span>
                            ))}
                            {college.approvals?.slice(0, 3).map((item) => <Badge key={item} tone="neutral">{item}</Badge>)}
                        </div>

                        {banner ? (
                            <div className="mt-4">
                                {bannerMode !== 'source-only' ? (
                                    <div aria-hidden="true" className="relative h-28 overflow-hidden rounded-2xl border border-line sm:h-36">
                                        {bannerMode === 'optimized' ? <PageBannerImage src={banner} priority sizes="(max-width: 1024px) 100vw, 850px" className="object-center" />
                                            : <Image src={banner} alt="" fill unoptimized className="object-cover" />}
                                    </div>
                                ) : null}
                                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-soft">
                                    Profile image supplied for this listing; campus identity not independently verified.
                                    <SafeLink href={banner} className="font-medium underline">{gallerySourceLabel(banner)}</SafeLink>
                                </p>
                            </div>
                        ) : null}
                        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4 sm:gap-3">
                            <div className="min-w-0 rounded-2xl bg-navy-50/70 p-3">
                                <p className="text-xs font-medium text-ink-soft">Recorded annual fee (from)</p>
                                <p className="mt-1 break-words text-base font-extrabold text-navy-900 sm:text-lg">{recordedGuideAmount(college.feeRange?.min, college.feeRange?.currency)}</p>
                                <Link href={`${base}/fees`} className="mt-2 inline-flex min-h-11 max-w-full items-center gap-1 text-xs font-semibold text-navy-700 hover:underline lg:min-h-0"><span className="min-w-0 break-words">See fees</span> <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden /></Link>
                            </div>
                            <div className="min-w-0 rounded-2xl bg-navy-50/70 p-3">
                                <p className="text-xs font-medium text-ink-soft">Recorded average package{college.placement?.year ? ` · ${college.placement.year}` : ' · year not recorded'}</p>
                                <p className="mt-1 break-words text-base font-extrabold text-navy-900 sm:text-lg">{metric(college.placement?.averagePackage)}</p>
                                <Link href={`${base}/placements`} className="mt-2 inline-flex min-h-11 max-w-full items-center gap-1 text-xs font-semibold text-navy-700 hover:underline lg:min-h-0"><span className="min-w-0 break-words">See placements</span> <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden /></Link>
                            </div>
                        </div>
                        <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-ink-soft"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-navy-600" aria-hidden />Recorded figures may be incomplete or out of date. Fee basis and salary period/cohort are not established by these figures; confirm programme costs, intake and eligibility with the institution.</p>
                    </div>

                    <aside aria-label="Your admission options" className="flex min-w-0 flex-col justify-between gap-4 rounded-[24px] border border-navy-100 bg-white p-4 shadow-card sm:p-5">
                        <div>
                            <div className="inline-flex items-center gap-2 rounded-full bg-navy-50 px-3 py-1.5 text-xs font-bold text-navy-700"><CalendarCheck className="h-4 w-4" aria-hidden /> YOUR NEXT STEP</div>
                            <h2 className="mt-3 font-display text-lg font-extrabold text-navy-900">Make an informed choice</h2>
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">Review admission requirements, organise deadlines and compare your shortlist.</p>
                            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                                <Link href={`${base}/admissions`} className="col-span-full flex min-h-11 items-center justify-between gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-800">View admission details <ArrowRight className="h-4 w-4 shrink-0" aria-hidden /></Link>
                                <Link href="/admission-planner" className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-navy-700 hover:border-navy-200 hover:bg-navy-50">Open admission planner <ArrowRight className="h-4 w-4 shrink-0" aria-hidden /></Link>
                                <Link href={`/book-counselling?college=${college.slug}`} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-navy-700 hover:border-navy-200 hover:bg-navy-50">Get free counselling <ArrowRight className="h-4 w-4 shrink-0" aria-hidden /></Link>
                            </div>
                        </div>

                        <div className="space-y-3 border-t border-line pt-3">
                            <CollegeCardActions slug={college.slug} name={college.name} id={String(college._id)} className="[&_button]:min-h-11 [&_button]:focus-visible:outline-navy-500" />
                            <div className="flex flex-wrap gap-x-4 gap-y-2">
                                <SafeLink href={college.brochureUrl} className="min-h-11 text-xs font-semibold text-navy-700 hover:underline lg:min-h-9" data-analytics="brochure_download"><Download className="h-4 w-4" aria-hidden />Brochure</SafeLink>
                                <SafeLink href={websiteHref} className="min-h-11 text-xs font-semibold text-navy-700 hover:underline lg:min-h-9"><Globe className="h-4 w-4" aria-hidden />Institution website (recorded)</SafeLink>
                            </div>
                            {!websiteHref ? <p className="text-xs text-ink-soft">Institution website not recorded.</p> : null}
                            <Link href="/college-match" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 hover:underline lg:min-h-9">Explore matching colleges <ArrowRight className="ml-1 h-4 w-4" aria-hidden /></Link>
                        </div>
                    </aside>
                </div>

            </div>
        </section>
    );
}
