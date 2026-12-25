import 'server-only';
import manifest from '../../data/verified/scholarships-2026-27-official.json';
import { parseAdmissionDate } from '@/lib/admission-calendar';
import { FINDER_LEVELS, reviewedScholarshipGuidelineUrl, type FinderFocus, type FinderLevel, type ReviewedScholarship, type ScholarshipFinderData } from '@/lib/scholarship-finder';

const PORTAL = 'https://scholarships.gov.in/Students';
const CALENDAR = 'https://scholarships.gov.in/All-Scholarships';

type ManifestScheme = (typeof manifest.schemes)[number];

/** Structured category labels only; the two unstructured labels have explicit
 * reviewed text requirements in the manifest. No inferred applicant details. */
function schemeFoci(scheme: ManifestScheme): FinderFocus[] {
    const categories = 'targetCategories' in scheme && Array.isArray(scheme.targetCategories) ? scheme.targetCategories : [];
    const foci: FinderFocus[] = [];
    if ('genderRestriction' in scheme && scheme.genderRestriction === 'Female') foci.push('girls');
    if (categories.includes('PwD')) foci.push('pwd');
    if (categories.some(category => ['OBC', 'EBC', 'DNT'].includes(category))) foci.push('obc-ebc-dnt');
    if (categories.includes('SC')) foci.push('sc');
    if (categories.includes('ST')) foci.push('st');
    if (scheme.slug === 'aicte-swanath-scholarship' && scheme.eligibility.some(text => text.includes('qualifying situation'))) foci.push('special-circumstances');
    return foci;
}

export function loadScholarshipFinderData(): ScholarshipFinderData {
    const schemes: ReviewedScholarship[] = [];
    const reviewedOn = parseAdmissionDate(manifest.retrievedOn)?.precision === 'date' ? manifest.retrievedOn : '';
    if (manifest.academicYear !== '2026-27' || manifest.applicationPortal !== PORTAL || !reviewedOn) {
        return { academicYear: '2026-27', reviewedOn: '', applicationPortal: PORTAL, schemes };
    }

    const seen = new Set<string>();
    for (const scheme of manifest.schemes) {
        if (!/^[a-z0-9-]{1,140}$/.test(scheme.slug) || seen.has(scheme.slug) || scheme.calendarSource !== CALENDAR
            || !scheme.name.trim() || !scheme.provider.trim() || !scheme.eligibility.length || !scheme.benefits.length) continue;
        const sources = scheme.sources.map(reviewedScholarshipGuidelineUrl);
        if (!sources.length || sources.some(source => !source)) continue;
        const opening = parseAdmissionDate(scheme.opening);
        const deadline = parseAdmissionDate(scheme.deadline);
        if (opening?.precision !== 'date' || deadline?.precision !== 'date'
            || opening.day > deadline.day || opening.day < '2026-01-01' || deadline.day > '2027-12-31') continue;
        const targetLevels = scheme.targetLevels.filter((level): level is FinderLevel => FINDER_LEVELS.includes(level as FinderLevel));
        if (!targetLevels.length || targetLevels.length !== scheme.targetLevels.length) continue;
        const tracks = 'tracks' in scheme && Array.isArray(scheme.tracks) ? scheme.tracks : [];
        const region = scheme.slug === 'ugc-ishan-uday' && scheme.eligibility.some(text => text.includes('North Eastern Region')) ? 'north-east' as const : undefined;
        const guidelineGap = scheme.slug === 'top-class-education-sc'
            ? 'The current AY 2026–27 full guideline was not independently reviewed. Confirm the current income, institution and programme requirements directly.'
            : scheme.slug === 'top-class-education-st'
                ? 'The linked guideline covers 2021–22 to 2025–26. Review the latest AY 2026–27 terms and notified institution/course list directly.' : undefined;
        seen.add(scheme.slug);
        schemes.push({
            slug: scheme.slug, name: scheme.name, provider: scheme.provider, targetLevels,
            foci: schemeFoci(scheme), ...(region ? { region } : {}), tracks,
            eligibility: [...scheme.eligibility], benefits: [...scheme.benefits], amountNote: scheme.amountNote,
            opening: scheme.opening, deadline: scheme.deadline, sources: sources as string[],
            calendarSource: CALENDAR, ...(guidelineGap ? { guidelineGap } : {}),
            ...('deadlineContext' in scheme && typeof scheme.deadlineContext === 'string' ? { deadlineContext: scheme.deadlineContext } : {}),
        });
    }
    return { academicYear: '2026-27', reviewedOn, applicationPortal: PORTAL, schemes };
}
