import { describe, expect, it } from 'vitest';
import { DEGREE_FAMILIES, degreeFamilyMember, degreeFamilyRoot } from '@/lib/course-degree-family';

describe('reviewed canonical degree directory families', () => {
    it('contains bounded disjoint, exact qualification membership and title evidence', () => {
        const slugs = DEGREE_FAMILIES.flatMap(f => [f.root.slug, ...f.members.map(m => m.slug)]);
        expect(new Set(slugs).size).toBe(slugs.length);
        expect(slugs.length).toBeLessThan(100);
        for (const family of DEGREE_FAMILIES) {
            expect(degreeFamilyRoot(family.root)).toBe(family);
            expect(degreeFamilyRoot({...family.root, name: family.root.name+' (Integrated)'})).toBeUndefined();
            expect(degreeFamilyRoot({...family.root, level:'Integrated'})).toBeUndefined();
            expect(degreeFamilyRoot({...family.root, categoryName:'Different category'})).toBeUndefined();
            for (const member of family.members) {
                expect(member.relationNames).toContain(member.name);
                expect(degreeFamilyMember(member, family)).toBe(member);
                expect(degreeFamilyRoot(member)).toBeUndefined();
                expect(degreeFamilyMember({...member, name:member.name+' (Dual Degree)'},family)).toBeUndefined();
            }
        }
    });
    it('never expands by slug prefix or professional equivalence', () => {
        const btech=DEGREE_FAMILIES.find(f=>f.root.slug==='b-tech')!;
        const mba=DEGREE_FAMILIES.find(f=>f.root.slug==='mba')!;
        expect(degreeFamilyMember({...btech.root, slug:'b-tech-fictional'}, btech)).toBeUndefined();
        expect(degreeFamilyMember({...btech.root, slug:'be',name:'Bachelor of Engineering'},btech)).toBeUndefined();
        expect(degreeFamilyMember({...btech.root, slug:'b-tech-m-tech',level:'Integrated'},btech)).toBeUndefined();
        expect(degreeFamilyMember({...mba.root, slug:'pgdm',name:'Post Graduate Diploma in Management'},mba)).toBeUndefined();
        expect(degreeFamilyMember({...mba.root, slug:'pgp',name:'Post Graduate Programme in Management'},mba)).toBeUndefined();
    });
});
