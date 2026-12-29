import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CounsellingForm } from '@/components/forms/counselling-form';
import { truncate } from '@/lib/utils';
import { publicDestination, publicWhatsappContact } from '@/lib/public-settings';
import { replaceLegacyHomepageCopy, replaceLegacyHomepageFaq } from '@/config/homepage-sources';
import { HeroSection } from '@/components/homepage/hero-section';
import { TopCoursesSection } from '@/components/homepage/top-courses-section';
import { CompareCollegesWidget } from '@/components/homepage/compare-colleges-widget';
import { PredictorStrip } from '@/components/homepage/predictor-strip';
import { GuidanceToolsSection } from '@/components/homepage/guidance-tools-section';
import { TrendingPanel } from '@/components/homepage/trending-panel';
import { AiAssistantPanel } from '@/components/homepage/ai-assistant-panel';
import { WhatsappPanel } from '@/components/homepage/whatsapp-panel';
import { PlatformStatsStrip } from '@/components/homepage/platform-stats-strip';
import { StickyCta } from '@/components/homepage/sticky-cta';
import { LoanPromoCard } from '@/components/homepage/loan-promo-card';
import { FeaturedCollegesSection } from '@/components/homepage/featured-colleges-section';
import { UpcomingDatesSection } from '@/components/homepage/upcoming-dates-section';
import { ScholarshipsSection } from '@/components/homepage/scholarships-section';
import { StudentReviewsSection } from '@/components/homepage/student-reviews-section';
import { LatestArticlesSection } from '@/components/homepage/latest-articles-section';
import { CounsellorsSection } from '@/components/homepage/counsellors-section';
import { WhyChooseUsSection } from '@/components/homepage/why-choose-us-section';
import { ExploreDirectorySection } from '@/components/homepage/explore-directory-section';
import { HomeFaqSection } from '@/components/homepage/home-faq-section';
import { AppDownloadSection } from '@/components/homepage/app-download-section';
import { getHomepageSections, getSection } from '@/services/homepage.service';
import { getLayoutSettings } from '@/services/public-layout.service';
import { readBool, readString } from '@/services/settings.service';
import { getHomeCatalog, getHomeFeed, getHomeDirectoryGeo } from '@/services/home-data.service';
import { getLeadFormOptions } from '@/services/course-options.service';
import { getHomepageMiniColleges } from '@/services/mini-college.service';
import { buildFaqJsonLd, buildWebsiteJsonLd, buildOrganizationJsonLd, JsonLd } from '@/lib/seo/json-ld';
import { buildMetadata } from '@/lib/seo/metadata';
import type {
    AiAssistantConfig,
    AppDownloadConfig,
    CollegePredictorConfig,
    CompareCollegesConfig,
    CounsellorsConfig,
    ExploreDirectoryConfig,
    FaqSectionConfig,
    FeaturedCollegesConfig,
    GuidanceToolsConfig,
    HeroConfig,
    LatestArticlesConfig,
    LoanPromoConfig,
    PlatformStatsConfig,
    QuickActionsConfig,
    ScholarshipsConfig,
    StickyCtaConfig,
    StudentReviewsConfig,
    TopCoursesConfig,
    TrendingConfig,
    UpcomingDatesConfig,
    WhatsappConfig,
    WhyChooseUsConfig,
} from '@/schemas/homepage.schema';

export async function generateMetadata(): Promise<Metadata> {
    const settings = await getLayoutSettings();
    return buildMetadata({
        title: readString(settings, 'seo.defaultTitle', 'Admission Sathi'),
        description: readString(settings, 'seo.defaultDescription', ''),
        path: '/',
        ogImage: readString(settings, 'seo.defaultOgImage', ''),
    });
}

function resolveHomeSections(sections: Awaited<ReturnType<typeof getHomepageSections>>) {
    const hero = getSection<HeroConfig>(sections, 'hero');
    const quickActions = getSection<QuickActionsConfig>(sections, 'quick_actions');
    const topCourses = getSection<TopCoursesConfig>(sections, 'top_courses');
    const compare = getSection<CompareCollegesConfig>(sections, 'compare_colleges');
    const predictorSection = getSection<CollegePredictorConfig>(sections, 'college_predictor');
    const guidance = getSection<GuidanceToolsConfig>(sections, 'guidance_tools');
    const trending = getSection<TrendingConfig>(sections, 'trending');
    const aiSection = getSection<AiAssistantConfig>(sections, 'ai_assistant');
    const loanPromo = getSection<LoanPromoConfig>(sections, 'loan_promo');
    const whatsappSection = getSection<WhatsappConfig>(sections, 'whatsapp_community');
    const featuredColleges = getSection<FeaturedCollegesConfig>(sections, 'featured_colleges');
    const upcomingDates = getSection<UpcomingDatesConfig>(sections, 'upcoming_dates');
    const scholarshipSection = getSection<ScholarshipsConfig>(sections, 'scholarships');
    const reviewSection = getSection<StudentReviewsConfig>(sections, 'student_reviews');
    const articleSection = getSection<LatestArticlesConfig>(sections, 'latest_articles');
    const counsellorSection = getSection<CounsellorsConfig>(sections, 'counsellors');
    const whyChooseUs = getSection<WhyChooseUsConfig>(sections, 'why_choose_us');
    const directorySection = getSection<ExploreDirectoryConfig>(sections, 'explore_directory');
    const faqSection = getSection<FaqSectionConfig>(sections, 'faq');
    const appSection = getSection<AppDownloadConfig>(sections, 'app_download');
    const statsSection = getSection<PlatformStatsConfig>(sections, 'platform_stats');
    const stickySection = getSection<StickyCtaConfig>(sections, 'sticky_cta');

    return { hero, quickActions, topCourses, compare, predictorSection, guidance, trending, aiSection, loanPromo, whatsappSection, featuredColleges, upcomingDates, scholarshipSection, reviewSection, articleSection, counsellorSection, whyChooseUs, directorySection, faqSection, appSection, statsSection, stickySection };
}

export default async function HomePage() {
    const [sections, settings] = await Promise.all([getHomepageSections(), getLayoutSettings()]);

    const config = resolveHomeSections(sections);
    const { hero, quickActions, topCourses, compare, predictorSection, trending, featuredColleges, upcomingDates, scholarshipSection, reviewSection, articleSection, counsellorSection, directorySection, faqSection, stickySection } = config;

    // Start independent readers together but never hold the critical hero and
    // search UI behind the below-the-fold catalogue/feed data.
    const data = {
        catalog: getHomeCatalog({
            categories: topCourses.isEnabled ? {
                featuredOnly: topCourses.config.categorySlugs.length === 0,
                slugs: topCourses.config.categorySlugs.length ? topCourses.config.categorySlugs : undefined,
                limit: topCourses.config.limit,
            } : null,
            predictors: predictorSection.isEnabled ? {
                homepageOnly: predictorSection.config.predictorSlugs.length === 0,
                slugs: predictorSection.config.predictorSlugs.length ? predictorSection.config.predictorSlugs : undefined,
                limit: predictorSection.config.limit,
            } : null,
            colleges: featuredColleges.isEnabled ? {
                limit: featuredColleges.config.limit,
                slugs: featuredColleges.config.collegeSlugs.length ? featuredColleges.config.collegeSlugs : undefined,
            } : null,
            scholarships: scholarshipSection.isEnabled ? {
                limit: scholarshipSection.config.limit,
                slugs: scholarshipSection.config.scholarshipSlugs.length ? scholarshipSection.config.scholarshipSlugs : undefined,
            } : null,
            counsellors: counsellorSection.isEnabled ? {
                limit: counsellorSection.config.limit,
                slugs: counsellorSection.config.counsellorSlugs.length ? counsellorSection.config.counsellorSlugs : undefined,
            } : null,
            faqs: faqSection.isEnabled ? { limit: faqSection.config.limit, scope: faqSection.config.scope } : null,
        }),
        feed: getHomeFeed({
            trending: trending.isEnabled ? { limit: trending.config.limit, categories: trending.config.categories } : null,
            dates: upcomingDates.isEnabled ? {
                limit: upcomingDates.config.limit,
                keyDatesOnly: upcomingDates.config.keyDatesOnly,
            } : null,
            reviews: reviewSection.isEnabled ? {
                limit: reviewSection.config.limit,
                minRating: reviewSection.config.minRating,
                showAggregate: reviewSection.config.showAggregate,
            } : null,
            articles: articleSection.isEnabled ? {
                limit: articleSection.config.limit,
                category: articleSection.config.category,
                featuredOnly: articleSection.config.featuredOnly,
            } : null,
        }),
        directory: directorySection.isEnabled
            ? getHomeDirectoryGeo({
                stateLimit: directorySection.config.stateLimit,
                cityLimit: directorySection.config.cityLimit,
            })
            : Promise.resolve({ states: [], cities: [] }),
        mini: compare.isEnabled
            ? getHomepageMiniColleges(compare.config.defaultCollegeSlugs)
            : Promise.resolve([]),
    };
    const form = hero.isEnabled ? hero.config.form : undefined;
    const formOptions = form ? getLeadFormOptions({ includeStates: form.showState }) : null;

    // A real-database static build must still fail rather than embed a streamed
    // outage fallback. On-demand renders can release the critical shell first.
    if (process.env.NEXT_PHASE === 'phase-production-build' && process.env.MONGODB_URI) {
        await Promise.all([data.catalog, data.feed, data.directory, data.mini, formOptions]);
    }

    const consentText = readString(settings, 'legal.consentText', 'I agree to be contacted.');
    const supportPhone = readString(settings, 'contact.phone', '');
    const whatsappContact=publicWhatsappContact(readString(settings,'contact.whatsappNumber',''));
    const whatsappChatUrl=whatsappContact
        ? `${whatsappContact.href}?text=${encodeURIComponent('Hi Admission Sathi, I need admission guidance.')}`
        : undefined;

    return (
        <>
            <JsonLd data={[buildOrganizationJsonLd(settings), buildWebsiteJsonLd(settings)]} />
            {hero.isEnabled ? (
                <HeroSection
                    hero={hero}
                    quickActions={quickActions}
                    showQuickActions={quickActions.isEnabled}
                    formContent={form && formOptions ? (
                        <Suspense fallback={<HeroFormFallback form={form} />}>
                            <HomeHeroForm form={form} options={formOptions} consentText={consentText} />
                        </Suspense>
                    ) : null}
                />
            ) : null}
            <Suspense fallback={<HomeSectionsFallback />}>
                <HomeSections config={config} settings={settings} data={data} />
            </Suspense>
            {stickySection.isEnabled && readBool(settings, 'features.stickyCtaEnabled', true) ? (
                <StickyCta
                    heading={stickySection.heading ?? 'Still Confused? Talk to our expert counsellors'}
                    description={stickySection.description}
                    ctaLabel={stickySection.ctaLabel ?? 'Book Free Counselling Now'}
                    ctaUrl={stickySection.ctaUrl ?? '/book-counselling'}
                    phone={supportPhone}
                    whatsappUrl={whatsappChatUrl}
                    showCall={stickySection.config.showCall}
                    showWhatsapp={stickySection.config.showWhatsapp}
                    callLabel={stickySection.config.callLabel}
                    whatsappLabel={stickySection.config.whatsappLabel}
                    whatsappSubLabel={stickySection.config.whatsappSubLabel}
                />
            ) : null}
        </>
    );
}


async function HomeHeroForm({ form, options, consentText }: {
    form: NonNullable<HeroConfig['form']>;
    options: ReturnType<typeof getLeadFormOptions>;
    consentText: string;
}) {
    const { courses, states } = await options;
    return <CounsellingForm title={form.title} subtitle={form.subtitle} submitLabel={form.submitLabel}
        badges={form.badges} courses={courses} states={states} showEmail={form.showEmail} showState={form.showState}
        consentText={consentText} source="homepage_counselling_form" sourceDetail="hero" variant="light"
        className="rounded-[24px] border-navy-100 shadow-card lg:rounded-[28px]" />;
}

function HeroFormFallback({ form }: { form: NonNullable<HeroConfig['form']> }) {
    const fields = 4 + Number(form.showEmail) + Number(form.showState);
    return <div role="status" className="min-h-[30rem] rounded-[24px] border border-navy-100 bg-white p-5 text-navy-900 shadow-card lg:rounded-[28px]">
        <p className="text-sm font-semibold">Loading counselling request form…</p>
        <div aria-hidden className="mt-5 space-y-4">
            {Array.from({ length: fields }, (_, index) => <div key={index} className="h-11 rounded-xl bg-muted" />)}
        </div>
    </div>;
}

function HomeSectionsFallback() {
    return <div role="status" className="shell space-y-3 pb-10">
        <p className="text-sm text-ink-soft">Loading more admission resources…</p>
        <div aria-hidden className="grid gap-3 sm:grid-cols-2">
            {[0, 1].map((index) => <div key={index} className="h-52 rounded-panel border border-line bg-white" />)}
        </div>
    </div>;
}

async function HomeSections({ config, settings, data }: {
    config: ReturnType<typeof resolveHomeSections>;
    settings: Awaited<ReturnType<typeof getLayoutSettings>>;
    data: {
        catalog: ReturnType<typeof getHomeCatalog>;
        feed: ReturnType<typeof getHomeFeed>;
        directory: ReturnType<typeof getHomeDirectoryGeo>;
        mini: ReturnType<typeof getHomepageMiniColleges>;
    };
}) {
    const { topCourses, compare, predictorSection, guidance, trending, aiSection, loanPromo, whatsappSection, featuredColleges, upcomingDates, scholarshipSection, reviewSection, articleSection, counsellorSection, whyChooseUs, directorySection, faqSection, appSection, statsSection } = config;
    const [
        { categories, predictors, collegeRows, scholarshipRows, counsellorRows, faqRows },
        { updates, dateRows, reviewData, articleRows },
        directoryGeo,
        miniColleges,
    ] = await Promise.all([data.catalog, data.feed, data.directory, data.mini]);
    const showGuidance = guidance.isEnabled && guidance.config.groups.length > 0;
    const showAi = aiSection.isEnabled && readBool(settings, 'ai.enabled', true);
    const whatsappGroupUrl = publicDestination(readString(settings, 'whatsapp.groupUrl', ''));
    const showWhatsapp = whatsappSection.isEnabled && readBool(settings, 'whatsapp.enabled', true) && Boolean(whatsappGroupUrl);
    const hasLeftTools = topCourses.isEnabled || predictorSection.isEnabled;
    const hasRightTools = compare.isEnabled || trending.isEnabled;
    const showSupport = showAi || showWhatsapp || loanPromo.isEnabled;
    const reviewedFaqRows = faqRows.map(faq => ({ ...faq, answerHtml: replaceLegacyHomepageFaq(faq.answerHtml) }));
    const faqJsonLd =
        faqSection.isEnabled && faqSection.config.emitStructuredData
            ? buildFaqJsonLd(reviewedFaqRows.map((faq) => ({ question: faq.question, answer: faq.answerHtml })))
            : null;


    return (
        <>
            {faqJsonLd ? <JsonLd data={faqJsonLd} /> : null}
            <div className="shell space-y-5 pb-10 sm:space-y-6 lg:space-y-8">
                {/* Independent stacks avoid stretching a short section to its neighbouring card's height. */}
                {(hasLeftTools || hasRightTools) ? <div className={hasLeftTools && hasRightTools
                    ? "grid items-start gap-5 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.48fr)]"
                    : "grid min-w-0 gap-5"}>
                    {hasLeftTools ? <div className="min-w-0 space-y-5 lg:space-y-6">
                        {topCourses.isEnabled ? (
                            <TopCoursesSection
                                section={{ heading: topCourses.heading, ctaLabel: topCourses.ctaLabel, ctaUrl: topCourses.ctaUrl }}
                                categories={categories.map(({ slug, name, subtitle, themeColor, icon }) => ({
                                    slug, name, subtitle, themeColor, icon,
                                }))}
                            />
                        ) : null}
                        {predictorSection.isEnabled ? (
                            <PredictorStrip
                                section={predictorSection}
                                predictors={predictors.map(({ slug, name, examShortName, icon, themeColor, ctaLabel }) => ({
                                    slug, name, examShortName, icon, themeColor, ctaLabel,
                                }))}
                            />
                        ) : null}
                    </div> : null}
                    {hasRightTools ? <div className="min-w-0 space-y-5 lg:space-y-6">
                        {compare.isEnabled ? (
                            <CompareCollegesWidget
                                heading={compare.heading ?? 'Compare Colleges'}
                                description={compare.description}
                                ctaLabel={compare.ctaLabel}
                                ctaUrl={compare.ctaUrl}
                                maxColleges={compare.config.maxColleges}
                                suggestionLimit={compare.config.suggestionLimit}
                                defaultSlugs={compare.config.defaultCollegeSlugs}
                                defaultColleges={miniColleges}
                            />
                        ) : null}
                        {trending.isEnabled ? (
                            <TrendingPanel
                                section={{ heading: trending.heading, ctaLabel: trending.ctaLabel, ctaUrl: trending.ctaUrl }}
                                updates={updates.map(({ slug, title, category, badge, publishDate, internalUrl, externalUrl }) => ({
                                    slug, title, category, badge, publishDate, internalUrl, externalUrl,
                                }))}
                            />
                        ) : null}
                    </div> : null}
                </div> : null}

                {/* ---------- Discovery: colleges, dates, money ---------- */}
                {featuredColleges.isEnabled ? (
                    <FeaturedCollegesSection
                        heading={replaceLegacyHomepageCopy(featuredColleges.heading) ?? 'Featured colleges'}
                        description={featuredColleges.description}
                        ctaLabel={featuredColleges.ctaLabel}
                        ctaUrl={featuredColleges.ctaUrl}
                        colleges={collegeRows.map((row) => ({
                            slug: row.slug,
                            name: row.name,
                            cityName: row.cityName,
                            stateName: row.stateName,
                            ownership: row.ownership,
                            logoUrl: row.logo?.url,
                            logoAlt: row.logo?.alt,
                            nirfRank: row.ranking?.nirfOverall,
                            nirfYear: row.ranking?.year,
                            rating: featuredColleges.config.showRating ? row.rating?.overall : undefined,
                            ratingCount: featuredColleges.config.showRating ? row.rating?.count : undefined,
                            feeMin: featuredColleges.config.showFees ? row.feeRange?.min : undefined,
                            feeCurrency: featuredColleges.config.showFees ? row.feeRange?.currency : undefined,
                            averagePackage: featuredColleges.config.showPlacement ? row.placement?.averagePackage : undefined,
                            placementYear: featuredColleges.config.showPlacement ? row.placement?.year : undefined,
                        }))}
                        config={featuredColleges.config}
                    />
                ) : null}

                {upcomingDates.isEnabled ? (
                    <UpcomingDatesSection
                        heading={upcomingDates.heading ?? 'Upcoming dates'}
                        description={upcomingDates.description}
                        ctaLabel={upcomingDates.ctaLabel}
                        ctaUrl={upcomingDates.ctaLabel === 'Full Exam Calendar' && upcomingDates.ctaUrl === '/exams' ? '/admission-calendar' : upcomingDates.ctaUrl}
                        dates={dateRows}
                        config={upcomingDates.config}
                    />
                ) : null}

                {scholarshipSection.isEnabled ? (
                    <ScholarshipsSection
                        heading={replaceLegacyHomepageCopy(scholarshipSection.heading) ?? 'Scholarships'}
                        description={scholarshipSection.description}
                        ctaLabel={scholarshipSection.ctaLabel}
                        ctaUrl={scholarshipSection.ctaUrl}
                        scholarships={scholarshipRows}
                    />
                ) : null}

                {/* ---------- Planning and support tools ---------- */}
                {(showGuidance || showSupport) ? <div className={showGuidance && showSupport
                    ? "grid items-start gap-5 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.48fr)]"
                    : "grid min-w-0 gap-5"}>
                    {showGuidance ? <GuidanceToolsSection section={guidance} /> : null}
                    {showSupport ? <div className="space-y-4">
                        {showAi ? (
                            <AiAssistantPanel
                                title={readString(settings, 'ai.title', aiSection.heading ?? 'Ask Admission Sathi AI')}
                                description={replaceLegacyHomepageCopy(readString(settings, 'ai.greeting', aiSection.description ?? ''))}
                                placeholder={readString(settings, 'ai.placeholder', 'Type your question…')}
                                suggestions={aiSection.config.suggestions}
                            />
                        ) : null}

                        {showWhatsapp ? (
                            <WhatsappPanel
                                title={readString(settings, 'whatsapp.title', whatsappSection.heading ?? '')}
                                description={readString(settings, 'whatsapp.description', whatsappSection.description ?? '')}
                                ctaLabel={whatsappSection.ctaLabel ?? 'Join Now'}
                                groupUrl={whatsappGroupUrl}
                                qrImageUrl={readString(settings, 'whatsapp.qrImageUrl', '')}
                                campaign={readString(settings, 'whatsapp.campaign', 'homepage_community')}
                                showQr={whatsappSection.config.showQr}
                            />
                        ) : null}

                        {loanPromo.isEnabled ? (
                            <LoanPromoCard
                                heading={loanPromo.heading ?? 'Loan Calculator'}
                                description={loanPromo.description}
                                ctaLabel={loanPromo.ctaLabel ?? 'Calculate Now'}
                                ctaUrl={loanPromo.ctaUrl ?? '/education-loans/calculator'}
                                config={loanPromo.config}
                            />
                        ) : null}
                    </div> : null}
                </div> : null}

                {/* ---------- Trust: reviews, guides, counsellors ---------- */}
                {reviewSection.isEnabled ? (
                    <StudentReviewsSection
                        heading={reviewSection.heading ?? 'Student reviews'}
                        description={replaceLegacyHomepageCopy(reviewSection.description)}
                        ctaLabel={reviewSection.ctaLabel}
                        ctaUrl={reviewSection.ctaUrl}
                        reviews={reviewData.reviews.map((review) => ({
                            title: review.title,
                            author: review.isAnonymous ? 'Anonymous student' : (review.authorName ?? 'Student'),
                            reviewText: truncate(review.reviewText, 220),
                            overall: review.ratings?.overall ?? 0,
                            verificationStatus: review.verificationStatus,
                            collegeSlug: review.collegeSlug,
                            collegeName: review.collegeName,
                            passingYear: review.passingYear,
                            createdAt: review.createdAt,
                        }))}
                        aggregate={reviewData.aggregate}
                        config={{ showAggregate: reviewSection.config.showAggregate }}
                    />
                ) : null}

                {articleSection.isEnabled ? (
                    <LatestArticlesSection
                        heading={articleSection.heading ?? 'Latest guides'}
                        description={articleSection.description}
                        ctaLabel={articleSection.ctaLabel}
                        ctaUrl={articleSection.ctaUrl}
                        articles={articleRows.map(({ slug, title, excerpt, category, authorName, publishedAt, readingTimeMinutes, featuredImage }) => ({
                            slug, title, excerpt, category, authorName, publishedAt, readingTimeMinutes,
                            featuredImage: featuredImage?.url ? { url: featuredImage.url, alt: featuredImage.alt } : undefined,
                        }))}
                    />
                ) : null}

                {counsellorSection.isEnabled ? (
                    <CounsellorsSection
                        heading={counsellorSection.heading ?? 'Our counsellors'}
                        description={counsellorSection.description}
                        ctaLabel={counsellorSection.ctaLabel}
                        ctaUrl={counsellorSection.ctaUrl}
                        counsellors={counsellorRows.map(({ slug, name, designation, experienceYears, specializations, photo, rating, status, isDeleted, isAcceptingLeads, sessionModes, freeSessionMinutes }) => ({
                            slug, name, designation, experienceYears, specializations: specializations?.slice(0, 2),
                            status, isDeleted, isAcceptingLeads, sessionModes, freeSessionMinutes,
                            photo: photo?.url ? { url: photo.url, alt: photo.alt } : undefined,
                            rating: rating ? { average: rating.average, count: rating.count } : undefined,
                        }))}
                        config={{ showRating: counsellorSection.config.showRating }}
                    />
                ) : null}

                {whyChooseUs.isEnabled ? (
                    <WhyChooseUsSection
                        heading={whyChooseUs.heading ?? 'Why Admission Sathi'}
                        description={whyChooseUs.description}
                        config={whyChooseUs.config}
                    />
                ) : null}

                {/* ---------- Directory, FAQ, app ---------- */}
                {directorySection.isEnabled ? (
                    <ExploreDirectorySection
                        heading={directorySection.heading ?? 'Explore colleges'}
                        description={directorySection.description}
                        config={directorySection.config}
                        geo={directoryGeo}
                    />
                ) : null}

                {faqSection.isEnabled ? (
                    <HomeFaqSection
                        heading={faqSection.heading ?? 'Frequently asked questions'}
                        description={faqSection.description}
                        ctaLabel={faqSection.ctaLabel}
                        ctaUrl={faqSection.ctaUrl}
                        faqs={reviewedFaqRows}
                    />
                ) : null}

                {appSection.isEnabled ? (
                    <AppDownloadSection
                        heading={appSection.heading ?? 'Get the app'}
                        description={appSection.description}
                        config={appSection.config}
                        androidUrl={readString(settings, 'app.androidUrl', '')}
                        iosUrl={readString(settings, 'app.iosUrl', '')}
                    />
                ) : null}

                {/* ---------- Platform stats ---------- */}
                {statsSection.isEnabled ? (
                    <PlatformStatsStrip
                        stats={statsSection.config.stats}
                        animateCounters={statsSection.config.animateCounters}
                    />
                ) : null}
            </div>
        </>
    );
}
