import { describe, expect, it } from 'vitest';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { COURSE_SEEDS } from '@/db/seeds/data/course.data';
import { courseCareerEvidence, recordedCareerSalary, specializationCareerEvidence } from '@/lib/course-career-evidence';
import { slugify } from '@/lib/utils';

const source = COURSE_SEEDS.find((row) => row.slug === 'b-tech')!;
const identity = { name: source.name, slug: source.slug };
const seeded = {
    ...identity, categoryName: 'Engineering',
    averageSalary: { min: source.salaryMin, max: source.salaryMax, note: 'Illustrative demonstration range.' },
    overview: `<p>${source.name} is a ${source.durationLabel.toLowerCase()} ${source.level.toLowerCase()} programme in the Engineering stream.</p><p>The programme combines core theory, laboratory or practical work and industry exposure. ${DEMO_DATA_NOTICE}</p>`,
    careerHtml: `<p>Graduates typically work as ${source.jobRoles.join(', ')}.</p><p>Commonly reported recruiters include ${source.recruiters.join(', ')}. Salary ranges depend on institute, location and specialisation.</p>`,
    topRecruiters: source.recruiters, jobRoles: source.jobRoles,
};
const specName = source.specializations[0]!;
const seededSpec = {
    name: specName, courseName: source.name, slug: slugify(specName),
    description: `${specName} specialisation within ${source.name}, covering focused coursework, labs and projects in this area.`,
    careerScope: `Graduates of the ${specName} specialisation typically work in roles aligned to this domain.`,
    averageSalary: { min: source.salaryMin, max: source.salaryMax },
};

describe('course career evidence safeguards', () => {
    it('suppresses exact legacy career prose, demonstration salary and recruiter claim, but keeps role examples', () => {
        expect(courseCareerEvidence(seeded)).toEqual({ salary: null, careerHtml: undefined, recruiters: [], jobRoles: source.jobRoles });
    });
    it('retains exact admin customizations and labels a recorded salary note without claiming verified evidence', () => {
        const custom = {
            ...seeded,
            overview: '<p>Updated by editor</p>',
            careerHtml: '<p>Official training description</p>',
            topRecruiters: ['An actual edited organisation'],
            averageSalary: { min: source.salaryMin, max: source.salaryMax, note: 'Institute report 2025, INR per year' },
        };
        const evidence = courseCareerEvidence(custom);
        expect(evidence.careerHtml).toBe(custom.careerHtml);
        expect(evidence.recruiters).toEqual(custom.topRecruiters);
        expect(evidence.salary).toMatchObject({ min: source.salaryMin, max: source.salaryMax, note: custom.averageSalary.note });
        expect(evidence.salary?.sourceLabel).toContain('not independently verified');
    });
    it('never applies identity-specific seed suppression to a different identity', () => {
        const evidence = courseCareerEvidence({ ...seeded, slug: 'actual-new-course', averageSalary: { min: 12345 } });
        expect(evidence.careerHtml).toBe(seeded.careerHtml);
        expect(evidence.recruiters).toEqual(seeded.topRecruiters);
        expect(evidence.salary?.sourceLabel).toBe('Recorded, source not supplied');
    });
    it('does not default missing values to zero; retains contextual explicit zero and rejects malformed ranges', () => {
        expect(recordedCareerSalary()).toBeNull();
        expect(recordedCareerSalary({ min: 0 })).toBeNull();
        expect(recordedCareerSalary({ min: 0, max: 150000, note: 'Includes unpaid internships' })).toMatchObject({ min: 0, max: 150000 });
        expect(recordedCareerSalary({ max: 20000 })).toMatchObject({ min: undefined, max: 20000 });
        expect(recordedCareerSalary({ min: 20000, max: 10000 })).toBeNull();
        expect(recordedCareerSalary({ min: Infinity, max: -5 })).toBeNull();
        expect(recordedCareerSalary({ min: 30000, max: 90000, note: 'Illustrative demonstration range.' })).toBeNull();
    });
    it('specialisation requires exact identity, generated prose and both exact values before salary suppression', () => {
        expect(specializationCareerEvidence(identity, seededSpec)).toEqual({ salary: null, careerScope: undefined });
        expect(specializationCareerEvidence(identity, { ...seededSpec, averageSalary: { min: 12345, max: 67890 } }).salary).toMatchObject({ min: 12345, max: 67890 });
        expect(specializationCareerEvidence(identity, { ...seededSpec, description: 'Edited description' }).salary).toMatchObject(seededSpec.averageSalary);
        expect(specializationCareerEvidence(identity, { ...seededSpec, careerScope: 'Reviewed scope' }).careerScope).toBe('Reviewed scope');
        expect(specializationCareerEvidence(identity, { ...seededSpec, slug: 'another-specialisation' }).salary).toMatchObject(seededSpec.averageSalary);
    });
});
