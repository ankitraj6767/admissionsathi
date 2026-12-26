import {describe,expect,it} from 'vitest';
import data from '../../../data/verified/ranked-placement-gap-evidence-7.json';
import {getRankedPlacementGapEvidence} from '@/lib/ranked-placement-gap-evidence';

const profile=(row:typeof data.rows[number],delimiter=': ')=>({name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,contact:{website:row.officialWebsite},dataSourceNote:'NIRF 2025 ('+row.sourceId+')'+delimiter+row.rankingSource+'. Other data unverified.'});
describe('ranked gap historical placement evidence',()=>{
    it('resolves every exact published identity and both official marker delimiters, preserving admin metrics',()=>{
        expect(data.rows).toHaveLength(17);
        for(const row of data.rows){
            const p=profile(row);
            expect(getRankedPlacementGapEvidence(p)).toEqual(row);
            expect(getRankedPlacementGapEvidence(profile(row,', '))).toEqual(row);
            expect(getRankedPlacementGapEvidence({...p,status:'draft'})).toBeNull();
            expect(getRankedPlacementGapEvidence({...p,isDeleted:true})).toBeNull();
            expect(getRankedPlacementGapEvidence({...p,name:p.name+' Other'})).toBeNull();
            expect(getRankedPlacementGapEvidence({...p,cityName:'Other city'})).toBeNull();
            expect(getRankedPlacementGapEvidence({...p,ownership:'Other'})).toBeNull();
            expect(getRankedPlacementGapEvidence({...p,contact:{website:'https://wrong.example/'}})).toBeNull();
            expect(getRankedPlacementGapEvidence({...p,placement:{medianPackage:0}})).toBeNull();
            expect(getRankedPlacementGapEvidence({...p,dataSourceNote:p.dataSourceNote+' demo data'})).toBeNull();
            expect(getRankedPlacementGapEvidence({...p,dataSourceNote:p.dataSourceNote.replace(row.rankingSource,row.rankingSource+'.evil.example')})).toBeNull();
            expect(getRankedPlacementGapEvidence({...p,dataSourceNote:p.dataSourceNote.replace(row.rankingSource,row.rankingSource+'?spoof=1')})).toBeNull();
        }
    });
    it('separates annual from unknown-period figures, and withholds conflicting words',()=>{
        expect(data.rows.flatMap(r=>r.cohorts)).toHaveLength(46);
        for(const r of data.rows)for(const c of r.cohorts){
            expect(c.graduationAcademicYear).toBe(r.submissionEdition===2024?'2022-23':'2023-24');
            if(r.submissionEdition===2025)expect(c.medianStatus).not.toBe('reported-annual');
            expect(c.placed+c.selectedForHigherStudies).toBeLessThanOrEqual(c.graduatingInMinimumTime);
        }
        expect(data.rows.find(r=>r.sourceId==='IR-O-U-0195')?.cohorts[0]).toMatchObject({medianSourceAmountInr:null,medianStatus:'withheld-source-discrepancy',placed:21});
    });
});
