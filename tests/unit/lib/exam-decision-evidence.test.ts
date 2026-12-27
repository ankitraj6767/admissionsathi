import {describe,expect,it} from 'vitest';
import {getExamDecisionEvidence} from '@/lib/exam-decision-evidence';

describe('exact exam identity to reviewed evidence routes',()=>{
    const cases=[
        ['jee-main','JEE Main',['/jee-main-historical-rank-match','/josaa-nit-historical-ranks','/josaa-iiit-gfti-historical-ranks','/josaa-final-stage-backtest']],
        ['jee-advanced','JEE Advanced',['/josaa-cutoffs','/rank-evidence','/jee-advanced-category-rank-evidence']],
        ['neet-ug','NEET UG',['/neet-ug-mcc-historical-ranks','/neet-ug-score-evidence','/neet-ug-2025-rank-anchors','/neet-historical-ranks','/neet-ug-mcc-second-special-stray-ranks']],
        ['neet-pg','NEET PG',['/neet-pg-mcc-historical-ranks','/official-medical-pg-programmes','/neet-pg-mcc-round2-historical-ranks','/neet-pg-historical-qualification']],
        ['cuet-ug','CUET UG',['/du-cuet-historical-scores','/du-cuet-economics-yearly-evidence']],
        ['cuet-pg','CUET PG',['/du-cuet-pg-historical-scores']],
        ['cat','CAT',['/cat-minimum-percentile-criteria','/iim-guwahati-profile-score']],
        ['clat','CLAT',['/clat-historical-ranks','/clat-pg-historical-ranks']],
        ['wbjee','WBJEE',['/wbjee-historical-ranks']],
        ['gate','GATE',['/ccmt-gate-historical-scores','/ccmt-gate-round-movement']],
        ['bitsat','BITSAT',['/bitsat-historical-cutoffs']],
        ['mht-cet','MHT CET',['/maharashtra-cap-cutoffs']],
    ] as const;
    it.each(cases)('preserves exact reviewed destinations for %s', (slug,shortName,hrefs)=>{
        const {links}=getExamDecisionEvidence(slug,shortName);
        expect(links.map(link=>link.href)).toEqual(hrefs);
        expect(new Set(links.map(l=>l.href)).size).toBe(links.length);
        expect(links.every(l=>l.href.startsWith('/')&&!l.href.startsWith('//')&&l.detail.length>0)).toBe(true);
    });
    it('does not match case variants, fuzzy names, cross-level exam identities or prototype keys',()=>{
        for(const [slug,shortName] of [['neet-pg','NEET UG'],['cuet-ug','CUET PG'],['cuet-pg','CUET UG'],['cat','CAT 2026'],['jee-advanced','jee advanced'],['clat','CLAT UG'],['WBJEE','WBJEE'],['constructor','constructor'],['clat-pg','CLAT PG']]){
            expect(getExamDecisionEvidence(slug,shortName)).toEqual({links:[],policy:null});
        }
        expect(getExamDecisionEvidence('neet-ug',undefined)).toEqual({links:[],policy:null});
    });
    it('keeps admission policy context independent and source limitations explicit',()=>{
        expect(getExamDecisionEvidence('clat','CLAT').policy?.href).toBe('/law-admission-policies');
        expect(getExamDecisionEvidence('ailet','AILET').policy?.href).toBe('/law-admission-policies');
        expect(getExamDecisionEvidence('cat','CAT').policy?.href).toBe('/mba-admission-policies');
        expect(getExamDecisionEvidence('xat','XAT').policy?.href).toBe('/mba-admission-policies');
        expect(getExamDecisionEvidence('neet-ug','NEET UG').policy?.href).toBe('/medical-admission-routes');
        expect(getExamDecisionEvidence('neet-pg','NEET PG').links[1].detail).toContain('not counselling vacancies');
        expect(getExamDecisionEvidence('cuet-ug','CUET UG').links[0].detail).toContain('Delhi University only');
        expect(getExamDecisionEvidence('cat','CAT').links[0].detail).toContain('does not establish shortlist');
        expect(getExamDecisionEvidence('jee-advanced','JEE Advanced').links[1].detail).toContain('conditional on CRL eligibility');
    });
});
