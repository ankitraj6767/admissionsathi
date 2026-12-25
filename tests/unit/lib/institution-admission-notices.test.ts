import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/institution-admission-notices-2027.json';
import { institutionAdmissionNotices, validateInstitutionAdmissionNotices } from '@/lib/institution-admission-notices';
import { filterInstitutionAdmissionNotices, formatInstitutionAdmissionTiming } from '@/lib/institution-admission-notice-filter';

describe('reviewed 2027 institutional admission notices',()=>{
    it('validates 12 exact notice records across eight reviewed college identities',()=>{
        const data=validateInstitutionAdmissionNotices(manifest);
        expect(institutionAdmissionNotices).toEqual(data.rows);
        expect(data.rows.length).toBe(12);
        expect(new Set(data.rows.map(r=>r.sourceId)).size).toBe(8);
        expect(data.rows.every(r=>r.sourceUrl.startsWith('https://'))).toBe(true);
    });
    it('preserves exact clock times, tentative dates, approximate weeks and pending or conditional dates',()=>{
        const rows=institutionAdmissionNotices;
        const nlu=rows.find(r=>r.id==='nlud-llm-counselling')!;
        expect(formatInstitutionAdmissionTiming(nlu.milestones[0]!.timing)).toBe('28 Dec 2026 at 11:00 (time as stated; zone not specified)');
        expect(nlu.milestones).toHaveLength(2);
        expect(nlu.limitation).toContain('inconsistent dates');
        const bits=rows.find(r=>r.id==='bits-bpharm-first-degree')!;
        expect(bits.milestones[0]!.certainty).toBe('tentative');
        expect(bits.sourceAccess).toBe('issuer-indexed');
        const finance=rows.find(r=>r.id==='iimk-pgp-finance')!;
        expect(formatInstitutionAdmissionTiming(finance.milestones[1]!.timing)).toBe('By the second week of January 2027');
        expect(rows.find(r=>r.id==='iith-bdes-calendar')!.milestones).toEqual([]);
        expect(rows.find(r=>r.id==='nlsiu-ba-llb-documents')!.milestones).toEqual([]);
        expect(rows.find(r=>r.id==='iimi-pgp-policy')!.milestones[0]!.label).toContain('certificate');
    });
    it('filters notices without changing factual scope or inferring open status',()=>{
        const rows=institutionAdmissionNotices;
        expect(filterInstitutionAdmissionNotices(rows,{query:'IIM Kozhikode',field:'Management'})).toHaveLength(2);
        expect(filterInstitutionAdmissionNotices(rows,{field:'Law',kind:'Counselling schedule'})).toHaveLength(3);
        expect(filterInstitutionAdmissionNotices(rows,{query:'pharmacy',kind:'Tentative timing notice'}).map(r=>r.id)).toEqual(['bits-bpharm-first-degree']);
        expect(filterInstitutionAdmissionNotices(rows,{query:'unreviewed college'})).toEqual([]);
    });
    it('rejects fake entities, links, invented time precision, impossible dates, duplicate rows and inferred open state',()=>{
        for(const mutate of [
            (x:typeof manifest)=>{x.rows[0]!.institutionName='Wrong university';},
            (x:typeof manifest)=>{x.rows[0]!.sourceUrl='https://nationallawuniversitydelhi.in.example.com';},
            (x:typeof manifest)=>{x.rows[1]=structuredClone(x.rows[0]!);},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!,{admissionOpen:true});},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!.milestones[0]!.timing,{date:'2027-02-30'});},
            (x:typeof manifest)=>{Object.assign(x.rows[5]!.milestones[1]!.timing,{date:'2027-01-10'});},
            (x:typeof manifest)=>{x.rows[10]!.milestones[0]!.certainty='published';},
        ]) {const x=structuredClone(manifest);mutate(x);expect(()=>validateInstitutionAdmissionNotices(x)).toThrow();}
    });
});
