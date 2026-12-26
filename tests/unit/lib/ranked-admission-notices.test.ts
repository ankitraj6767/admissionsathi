import {describe,expect,it} from 'vitest';
import data from '../../../data/verified/ranked-admission-notices-2.json';
import {getRankedAdmissionNotices} from '@/lib/ranked-admission-notices';
const college=(row:typeof data.rows[number])=>({name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,contact:{website:row.officialWebsite},dataSourceNote:'NIRF 2025 ('+row.sourceId+'): '+row.rankingSource+'.'});
describe('ranked programme admission notices',()=>{
    it('resolves all exact published fingerprints and denies cross campus/ownership or unreviewed identities',()=>{
        expect(data.rows).toHaveLength(25);
        for(const row of data.rows){
            const input=college(row);
            expect(getRankedAdmissionNotices(input)).toEqual([row]);
            const comma={...input,dataSourceNote:'NIRF 2025 ('+row.sourceId+'), '+row.rankingSource+'. Ownership reviewed.'};
            expect(getRankedAdmissionNotices(comma)).toEqual([row]);
            expect(getRankedAdmissionNotices({...input,dataSourceNote:input.dataSourceNote.replace(row.rankingSource,row.rankingSource+'.evil.example')})).toEqual([]);
            expect(getRankedAdmissionNotices({...input,dataSourceNote:input.dataSourceNote.replace(row.rankingSource,row.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getRankedAdmissionNotices({...input,dataSourceNote:input.dataSourceNote.replace('): ',') ')})).toEqual([]);
            expect(getRankedAdmissionNotices({...input,name:row.institutionName+' University'})).toEqual([]);
            expect(getRankedAdmissionNotices({...input,cityName:'Other city'})).toEqual([]);
            expect(getRankedAdmissionNotices({...input,ownership:'Other'})).toEqual([]);
            expect(getRankedAdmissionNotices({...input,status:'draft'})).toEqual([]);
            expect(getRankedAdmissionNotices({...input,isDeleted:true})).toEqual([]);
            expect(getRankedAdmissionNotices({...input,dataSourceNote:'No marker'})).toEqual([]);
            expect(getRankedAdmissionNotices({...input,dataSourceNote:input.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedAdmissionNotices({...input,contact:{website:'https://wrong.example/'}})).toEqual([]);
        }
    });
    it('retains corrections, selected-only reporting, conditional windows and honest unknown dates',()=>{
        const nitt=data.rows.find(r=>r.sourceId==='IR-E-U-0467')!;
        expect(nitt.events.find(e=>e.qualifier==='revised')?.date).toBe('2026-11-20');
        expect(nitt.events.some(e=>e.date==='2026-11-13')).toBe(false);
        expect(data.rows.find(r=>r.sourceId==='IR-E-U-0237')?.events[0]).toMatchObject({date:'2026-12-31',endDate:'2027-01-01',qualifier:'revised'});
        expect(data.rows.find(r=>r.sourceId==='IR-E-U-0355')?.events[0]?.qualifier).toBe('conditional');
        expect(data.rows.find(r=>r.sourceId==='IR-A-U-0127')?.events).toEqual([]);
        expect(data.rows.find(r=>r.sourceId==='IR-L-N-18')?.sourceScope).toContain('NOT application deadline');
    });
});
