import { DEMO_DATA_NOTICE } from '@/config/constants';
import { COURSE_SEEDS } from '@/db/seeds/data/course.data';
import { slugify } from '@/lib/utils';

const DEMO_SALARY_NOTE = 'Illustrative demonstration range.';
const seeds = new Map(COURSE_SEEDS.map((row) => [row.slug, row]));
type Salary = { min?: number; max?: number; note?: string };
type CourseIdentity = { name: string; slug: string };
export type CareerInput = CourseIdentity & {
    categoryName?: string;
    overview?: string;
    careerHtml?: string;
    averageSalary?: Salary;
    jobRoles?: readonly string[];
    topRecruiters?: readonly string[];
};
type SpecializationInput = {
    name: string;
    slug?: string;
    courseName?: string;
    description?: string;
    careerScope?: string;
    averageSalary?: Salary;
};

const html = (parts: string[]) => parts.map((part) => part.startsWith('<') ? part : '<p>' + part + '</p>').join('');
const sameStrings = (a: readonly string[] | undefined, b: readonly string[]): boolean =>
    !!a && a.length === b.length && a.every((value, index) => value === b[index]);

function matchingSeed(input: CourseIdentity) {
    const seed = seeds.get(input.slug);
    return seed?.name === input.name ? seed : undefined;
}

/** Salary fields lack structured currency, pay period, cohort or verified provenance. Do not infer these. */
export function recordedCareerSalary(salary?: Salary) {
    if (!salary || salary.note === DEMO_SALARY_NOTE) return null;
    const note = salary.note?.trim() || undefined;
    // A zero without a contextual note is not evidence of an actual zero-pay outcome.
    // Preserve explicitly recorded zero when an editor supplied context; never default to zero.
    const valid = (value: number | undefined): value is number =>
        typeof value === 'number' && Number.isFinite(value) && (value > 0 || (value === 0 && !!note));
    const min = valid(salary.min) ? salary.min : undefined;
    const max = valid(salary.max) ? salary.max : undefined;
    if ((min === undefined && max === undefined) || (min !== undefined && max !== undefined && min > max)) return null;
    return { min, max, note, sourceLabel: note ? 'Recorded; editor note supplied, source not independently verified' : 'Recorded, source not supplied' };
}

export function courseCareerEvidence(course: CareerInput) {
    const seed = matchingSeed(course);
    const demoCareer = !!seed && course.careerHtml === html([
        `Graduates typically work as ${seed.jobRoles.join(', ')}.`,
        `Commonly reported recruiters include ${seed.recruiters.join(', ')}. Salary ranges depend on institute, location and specialisation.`,
    ]);
    const demoOverview = !!seed && !!course.categoryName && course.overview === html([
        `${seed.name} is a ${seed.durationLabel.toLowerCase()} ${seed.level.toLowerCase()} programme in the ${course.categoryName} stream.`,
        `The programme combines core theory, laboratory or practical work and industry exposure. ${DEMO_DATA_NOTICE}`,
    ]);
    const demoRecruiters = !!seed && sameStrings(course.topRecruiters, seed.recruiters) && (demoCareer || demoOverview);
    return {
        salary: recordedCareerSalary(course.averageSalary),
        careerHtml: demoCareer ? undefined : course.careerHtml,
        recruiters: demoRecruiters ? [] : course.topRecruiters ?? [],
        jobRoles: course.jobRoles ?? [],
    };
}

/** Specialisation fixtures have no salary note; require exact parent, slug and generated prose + amounts. */
export function specializationCareerEvidence(course: CourseIdentity, spec: SpecializationInput) {
    const seed = matchingSeed(course);
    const demoIdentity = !!seed && spec.courseName === seed.name && seed.specializations.includes(spec.name) && spec.slug === slugify(spec.name);
    const demoDescription = !!seed && spec.description === `${spec.name} specialisation within ${seed.name}, covering focused coursework, labs and projects in this area.`;
    const demoScope = spec.careerScope === `Graduates of the ${spec.name} specialisation typically work in roles aligned to this domain.`;
    const demoSalary = !!seed && demoIdentity && demoDescription && demoScope && spec.averageSalary?.min === seed.salaryMin && spec.averageSalary?.max === seed.salaryMax && !spec.averageSalary.note;
    return {
        salary: demoSalary ? null : recordedCareerSalary(spec.averageSalary),
        careerScope: demoIdentity && demoDescription && demoScope ? undefined : spec.careerScope,
    };
}
