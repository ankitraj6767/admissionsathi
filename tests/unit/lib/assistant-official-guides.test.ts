import { describe, expect, it } from 'vitest';
import { officialAssistantGuide } from '@/lib/assistant-official-guides';

describe('explicit source-guide navigation', () => {
    it.each([
        ['JoSAA 2026 opening rank', '/josaa-cutoffs'],
        ['IIIT GFTI historical cutoff', '/josaa-iiit-gfti-historical-ranks'],
        ['NIT CSE historical rank', '/josaa-nit-historical-ranks'],
        ['NEET UG historical counselling cutoffs', '/neet-historical-ranks'],
        ['MHT CET previous cutoff', '/maharashtra-cap-cutoffs'],
        ['Maharashtra MBBS historical cutoff', '/maharashtra-health-historical-cutoffs'],
        ['WBJEE closing rank archive', '/wbjee-historical-ranks'],
        ['Telangana EAPCET historical last rank', '/telangana-eapcet-cutoffs'],
        ['GUJCET last admitted rank', '/gujarat-acpc-cutoffs'],
        ['TNEA vocational cutoff archive', '/tnea-vocational-cutoffs'],
        ['Karnataka KCET historical cutoffs', '/karnataka-kcet-cutoffs'],
        ['Karnataka PGCET MBA historical cutoffs', '/karnataka-pgcet-historical-ranks'],
        ['KEA PGCET MCA historical rank', '/karnataka-pgcet-historical-ranks'],
        ['KEAM last rank', '/kerala-keam-cutoffs'],
        ['Kerala architecture historical last rank', '/kerala-architecture-historical-ranks'],
        ['Kerala B.Pharm historical last rank', '/kerala-pharmacy-historical-ranks'],
        ['JENPAS UG historical closing rank', '/jenpas-ug-historical-ranks'],
        ['JECA MCA historical closing rank', '/jeca-mca-historical-ranks'],
        ['WBJEE Pharmacy historical closing rank', '/wbjee-pharmacy-historical-ranks'],
        ['ANM GNM historical closing rank', '/anm-gnm-historical-ranks'],
        ['JEMScN historical closing rank', '/jemscn-historical-ranks'],
        ['JELET historical closing rank', '/jelet-lateral-entry-historical-ranks'],
        ['Tamil Nadu MBA historical cutoff', '/tamil-nadu-mba-historical-ranks'],
        ['Tamil Nadu MCA historical cutoff', '/tamil-nadu-mca-historical-ranks'],
        ['Tamil Nadu MCA historical mark cutoff', '/tamil-nadu-mca-historical-marks'],
        ['Maharashtra BBA historical cutoff', '/maharashtra-ug-management-historical-merit'],
        ['Maharashtra BCA historical cutoff', '/maharashtra-bca-historical-merit'],
        ['Maharashtra BBA State seats historical cutoff', '/maharashtra-ug-management-state-historical-merit'],
        ['Maharashtra BCA State seats historical cutoff', '/maharashtra-bca-state-historical-merit'],
        ['Maharashtra integrated MCA home university historical cutoff', '/maharashtra-bca-state-historical-merit'],
        ['Maharashtra BMS home university historical cutoff', '/maharashtra-ug-management-state-historical-merit'],
        ['Maharashtra CAP integrated MCA historical cutoff', '/maharashtra-bca-historical-merit'],
        ['Maharashtra CAP BMS historical cutoff', '/maharashtra-ug-management-historical-merit'],
        ['TANCET MCA historical marks cutoff', '/tamil-nadu-mca-historical-marks'],
        ['WBJEE JELET pharmacy historical closing rank', '/jelet-lateral-entry-historical-ranks'],
        ['WBJEE JECA historical closing rank', '/jeca-mca-historical-ranks'],
        ['WBJEE JENPAS UG historical closing rank', '/jenpas-ug-historical-ranks'],
        ['WBJEE JEMScN historical closing rank', '/jemscn-historical-ranks'],
        ['WBJEE GNM historical closing rank', '/anm-gnm-historical-ranks'],
        ['KEAM B.Pharm historical last rank', '/kerala-pharmacy-historical-ranks'],
        ['Kerala AYUSH historical last rank', '/kerala-ayush-allied-historical-ranks'],
        ['Kerala MBBS historical last rank', '/kerala-medical-historical-ranks'],
        ['Kerala PG medical historical last rank', '/kerala-pg-medical-historical-ranks'],
        ['Kerala PG dental historical last rank', '/kerala-pg-dental-historical-ranks'],
        ['Kerala LL.M historical last rank', '/kerala-llm-historical-ranks'],
        ['Kerala PG nursing historical last rank', '/kerala-pg-nursing-historical-ranks'],
        ['Kerala MSc nursing historical cutoff', '/kerala-pg-nursing-historical-ranks'],
        ['Kerala LLM historical cutoff', '/kerala-llm-historical-ranks'],
        ['Kerala NEET MDS historical last rank', '/kerala-pg-dental-historical-ranks'],
        ['Kerala NEET PG historical last rank', '/kerala-pg-medical-historical-ranks'],
        ['Odisha OJEE opening rank', '/odisha-ojee-cutoffs'],
        ['Bihar UGEAC historical cutoffs', '/bihar-ugeac-cutoffs'],
        ['MP DTE closing rank', '/mp-dte-cutoffs'],
        ['AP EAPCET historical ranks', '/ap-eapcet-cutoffs'],
        ['Chhattisgarh DTE closing rank', '/chhattisgarh-dte-cutoffs'],
        ['Punjab PTU historical cutoffs', '/punjab-ptu-cutoffs'],
        ['Haryana HSTES historical ranks', '/haryana-hstes-cutoffs'],
        ['HPCET historical cutoff values', '/himachal-hpcet-cutoffs'],
        ['GGSIPU MBA historical ranks', '/ipu-mba-historical-ranks'],
        ['GGSIPU B.Tech historical rank', '/ipu-btech-historical-ranks'],
        ['JAC Delhi historical ranks', '/jac-delhi-cutoffs'],
        ['NIFT UG opening rank', '/nift-ug-historical-ranks'],
        ['NIFT PG historical opening rank', '/nift-pg-historical-ranks'],
        ['UCEED historical opening rank', '/uceed-bdes-historical-ranks'],
        ['CCMT historical GATE scores', '/ccmt-gate-historical-scores'],
        ['CCMN closing rank', '/ccmn-jam-historical-results'],
        ['MBA official admission policies', '/mba-admission-policies'],
        ['What are the official law admission routes?', '/law-admission-policies'],
        ['NEET PG official admission routes', '/medical-admission-routes'],
        ['ITEP official admission route', '/teacher-pharmacy-admission-routes'],
        ['UCEED official admission policy', '/design-agriculture-admission-routes'],
    ])('uses an actual reviewed guide for %s', (question, href) => {
        const answer = officialAssistantGuide(question + ' PRIVATE_SENTINEL_123')!;
        expect(answer.sources).toHaveLength(1);
        expect(answer.sources[0].url).toBe(href);
        expect(answer.answer).toContain(href);
        expect(answer.answer).toContain('not current availability');
        expect(answer.answer).not.toContain('PRIVATE_SENTINEL_123');
    });
    it.each(['TNEA general academic cutoff', 'My rank in WBJEE is 5000', 'Which college can I get with this WBJEE cutoff?', 'JEE Main date', 'Admission fees for MBA', 'What is eligibility for CLAT admission policy?', 'unknown exam cutoff'] )('leaves %s to the grounded retrieval workflow', question => {
        expect(officialAssistantGuide(question)).toBeNull();
    });
    it('returns only bounded allowlisted sources without echoing arbitrary input', () => {
        const answer = officialAssistantGuide('historical JoSAA, WBJEE and GUJCET cutoffs https://outside.invalid')!;
        expect(answer.sources).toHaveLength(2);
        expect(answer.answer).not.toContain('outside.invalid');
        expect(answer.sources.every(source => source.url.startsWith('/') && !source.url.startsWith('//'))).toBe(true);
    });
});
