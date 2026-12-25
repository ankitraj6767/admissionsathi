import { expect, it } from 'vitest';
import { normalizeScholarshipQuery, scholarshipDeadlineConditions } from '@/lib/scholarship-directory-query';
import { excludedScholarshipDemos, isExcludedScholarshipDemo, sourceOnlyScholarshipIdentities } from '@/lib/scholarship-catalogue';
import { SCHOLARSHIP_SEEDS } from '@/db/seeds/data/finance.data';
import { listedScholarshipAmount, recordedScholarshipDate, scholarshipSource } from '@/lib/scholarship-presentation';
it('normalizes bounded multi-benefit values and preserves state and date bounds',()=>{
    const query=normalizeScholarshipQuery({benefit:['Partial Tuition','Fixed Amount,Partial Tuition'] as unknown as string,state:'delhi',deadlineFrom:'2026-12-01',deadlineTo:'2026-12-31',page:'99999',q:'x'.repeat(200)});
    expect(query.benefits).toEqual(['Partial Tuition','Fixed Amount']);
    expect(query.params.benefit).toBe('Partial Tuition,Fixed Amount');
    expect(query.page).toBe(1000);
    expect(query.params.q).toHaveLength(120);
    expect(query.invalid).toEqual([]);
    expect(scholarshipDeadlineConditions(query.params,new Date('2026-12-25'))).toEqual([{applicationDeadline:{$type:'date',$gte:new Date('2026-11-30T18:30:00Z'),$lt:new Date('2026-12-31T18:30:00Z')}}]);
});
it('rejects invalid/inverted dates and unrecognized selectors rather than broadening',()=>{
    expect(normalizeScholarshipQuery({deadlineFrom:'2026-02-30',state:'../delhi',benefit:'Fake',category:'unknown'}).invalid).toEqual(expect.arrayContaining(['deadlineFrom','state','benefit','category']));
    expect(normalizeScholarshipQuery({deadlineFrom:'2027-01-01',deadlineTo:'2026-12-31'}).invalid).toContain('deadline range');
    expect(scholarshipDeadlineConditions({deadline:'today-or-later'},new Date('2026-12-31T18:30:00Z'))).toEqual([{applicationDeadline:{$type:'date',$gte:new Date('2026-12-31T18:30:00Z')}}]);
});
it('only excludes exact unsupported demo identity, preserving corrected editor records and official fallback',()=>{
    const demo=SCHOLARSHIP_SEEDS[0];
    expect(isExcludedScholarshipDemo(demo)).toBe(true);
    expect(isExcludedScholarshipDemo({...demo,provider:'Ministry of Education'})).toBe(false);
    expect(isExcludedScholarshipDemo({...demo,name:'New corrected title'})).toBe(false);
    expect(excludedScholarshipDemos).toHaveLength(18);
    expect(sourceOnlyScholarshipIdentities).toHaveLength(4);
    expect(isExcludedScholarshipDemo(SCHOLARSHIP_SEEDS.find(s=>s.slug==='pragati-scholarship-girls')!)).toBe(false);
});
it('preserves exact money, zero, missing, invalid range and source/date precision',()=>{
    expect(listedScholarshipAmount({amountMin:0,amountMax:0})).toBe('₹0.00');
    expect(listedScholarshipAmount({amountMax:123456})).toBe('Up to ₹1,23,456.00');
    expect(listedScholarshipAmount({amountMin:1000})).toContain('maximum not recorded');
    expect(listedScholarshipAmount({amountMin:100,amountMax:99})).toBe('Check provider guidelines');
    expect(listedScholarshipAmount({})).toBe('Not recorded');
    expect(listedScholarshipAmount({amountMax:50000,amountNote:'Tuition only'})).toBe('Tuition only');
    expect(recordedScholarshipDate('2026-12-30T18:30:00Z')).not.toMatch(/:/);
    expect(recordedScholarshipDate('2026-12-31T06:30:00Z')).toMatch(/12:00/);
    expect(recordedScholarshipDate(undefined)).toBe('Not recorded');
    expect(scholarshipSource({sourceUrl:'javascript:alert(1)',applicationUrl:'https://example.org/fake'})).toEqual({evidenceUrl:undefined,applicationUrl:undefined,checkedOn:null});
});
