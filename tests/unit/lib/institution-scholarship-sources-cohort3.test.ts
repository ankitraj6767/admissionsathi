import {describe,it,expect} from 'vitest';
import rows from '../../../data/verified/institution-scholarship-sources-3.json';
import {getInstitutionScholarshipSourcesCohort3,institutionScholarshipSourcesCohort3ReviewedOn} from '@/lib/institution-scholarship-sources-cohort3';
const fixture=(r:typeof rows.rows[number])=>({name:r.institutionName,cityName:r.city,stateName:r.state,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'Reviewed source ('+r.sourceId+'): '+r.rankingSource+'.'});
describe('third official institution financial aid reference cohort',()=>{
 it('resolves only exact published campus and source-note fingerprints',()=>{
    expect(institutionScholarshipSourcesCohort3ReviewedOn).toBe('2026-12-27');expect(rows.rows).toHaveLength(34);
    for(const row of rows.rows)expect(getInstitutionScholarshipSourcesCohort3(fixture(row))).toEqual([row]);
    const row=rows.rows[0],base=fixture(row);
    for(const changed of [{...base,name:base.name+' alias'},{...base,cityName:'Wrong campus'},{...base,stateName:'Wrong state'},{...base,status:'draft'},{...base,isDeleted:true},{...base,contact:{website:'https://example.org/'}},{...base,dataSourceNote:'Demo data. '+base.dataSourceNote},{...base,dataSourceNote:base.dataSourceNote.replace(row.rankingSource,row.rankingSource+'/suffix')}])expect(getInstitutionScholarshipSourcesCohort3(changed)).toEqual([]);
 });
 it('retains historical notice dates, funding limitations and the indexed-source transparency note',()=>{
    const andc=rows.rows.find(r=>r.sourceId==='IR-C-C-6380')!;
    expect(andc.cycleLabel).toContain('30 Oct 2026');expect(andc.reviewNote).toContain('deadline has passed');
    const jodhpur=rows.rows.find(r=>r.sourceId==='IR-E-U-0395')!;
    expect(jodhpur.reviewNote).toContain('not provided');
    const iimb=rows.rows.find(r=>r.sourceId==='IR-M-S-8903')!;
    expect(iimb.sourceCheck).toBe('official-indexed');expect(iimb.reviewNote).toContain('Direct automated retrieval was blocked');
 });
});
