import { describe,expect,it } from 'vitest';
import first from '../../../data/verified/programme-fee-evidence-1.json';
import second from '../../../data/verified/programme-fee-evidence-2.json';
import third from '../../../data/verified/programme-fee-evidence-3.json';
import c1 from '../../../data/verified/nirf-2025-cohort.json';
import c2 from '../../../data/verified/nirf-2025-cohort-2.json';
import c3 from '../../../data/verified/nirf-2025-cohort-3.json';
import c4 from '../../../data/verified/nirf-2025-cohort-4.json';
import c5 from '../../../data/verified/nirf-2025-cohort-5.json';
import p1 from '../../../data/verified/programmes-1.json';
import p2 from '../../../data/verified/programmes-2.json';
import p3 from '../../../data/verified/programmes-3.json';
import { resolveProgrammeFeeSchedules,isReviewedProgrammeFeeEvidence,storedProgrammeFeeEvidence,validStoredProgrammeFeeIntegrity } from '@/lib/programme-fee-fallback';
import type { ProgrammeFeeSchedule } from '@/lib/programme-fee-evidence';
const source=first.rows[0] as ProgrammeFeeSchedule;
const college={name:source.institutionName,slug:'exact-college',cityName:source.city,stateName:source.state,status:'published',isDeleted:false,contact:{website:'https://www.iitm.ac.in/'},dataSourceNote:'NIRF reviewed ('+source.sourceId+'): https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html.'};
const relation={courseName:source.programmeName,collegeName:college.name,collegeSlug:college.slug,status:'active',provenance:{sourceId:source.sourceId,programmeSourceUrl:source.programmeSourceUrl}};
const persisted=storedProgrammeFeeEvidence(source);
const hidden={schedules:[],snapshot:false};
describe('persisted ranked programme fee evidence integrity',()=>{
    it('accepts all unchanged canonical importer content and retains exact source and reviewed cycle without requiring public fallback',()=>{
        for(const batch of [first,second,third])for(const row of batch.rows as ProgrammeFeeSchedule[]){
            const schedule=storedProgrammeFeeEvidence(row);
            expect(validStoredProgrammeFeeIntegrity(schedule),row.sourceId+' '+row.programmeName).toBe(true);
            expect(isReviewedProgrammeFeeEvidence(schedule)).toBe(true);
        }
        expect(resolveProgrammeFeeSchedules(college,{...relation,feeEvidence:[persisted]})).toEqual({schedules:[persisted],snapshot:false});
    });
    it('keeps every reviewed fee row renderable for its exact current college/relation in both stored and fallback modes',()=>{
        const catalogue=[...c1.institutions,...c2.institutions,...c3.institutions,...c4.institutions,...c5.institutions];
        const programmes=[...p1.institutions,...p2.institutions,...p3.institutions];
        for(const batch of [first,second,third])for(const row of batch.rows as ProgrammeFeeSchedule[]){
            const i=catalogue.find(i=>i.sourceId===row.sourceId)!;
            const p=programmes.find(i=>i.sourceId===row.sourceId)!.programmes.find(p=>p.programmeName===row.programmeName&&p.programmeSourceUrl===row.programmeSourceUrl)!;
            const profile={name:i.name,ownership:i.ownership,slug:'exact-profile',cityName:i.city,stateName:i.state,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:'NIRF ('+i.sourceId+'): '+i.rankingSource+'.'};
            const linked={courseName:row.programmeName,collegeName:profile.name,collegeSlug:profile.slug,status:'active',provenance:{sourceId:row.sourceId,programmeSourceUrl:row.programmeSourceUrl,admissionsUrl:p.admissionsUrl}};
            const schedule=storedProgrammeFeeEvidence(row);
            expect(resolveProgrammeFeeSchedules(profile,linked).schedules,row.sourceId+' '+row.programmeName).toContainEqual(schedule);
            expect(resolveProgrammeFeeSchedules(profile,{...linked,feeEvidence:[schedule]})).toEqual({schedules:[schedule],snapshot:false});
        }
    });
    it('withholds copied or stale persisted amount when the current publication, campus, website, marker or relation identity differs',()=>{
        for(const profile of [
            {...college,name:'Different institution'},{...college,cityName:'Different campus'},{...college,stateName:'Different state'},
            {...college,contact:{website:'https://iitm.ac.in/other-campus'}},{...college,contact:{website:'https://other.edu.in/'}},
            {...college,dataSourceNote:college.dataSourceNote.replace('EngineeringRanking','OverallRanking')},
            {...college,status:'draft'},{...college,isDeleted:true},
        ])expect(resolveProgrammeFeeSchedules(profile,{...relation,feeEvidence:[persisted]})).toEqual(hidden);
        for(const row of [{...relation,collegeSlug:'wrong'},{...relation,collegeName:'Wrong'},{...relation,status:'inactive'},{...relation,status:undefined},{...relation,courseName:'Wrong'},{...relation,provenance:{...relation.provenance,programmeSourceUrl:'https://iitm.ac.in/other'}}])
            expect(resolveProgrammeFeeSchedules(college,{...row,feeEvidence:[persisted]})).toEqual(hidden);
    });
    it('preserves an exact explicitly reviewed official website migration without permitting a different campus path',()=>{
        const niper=second.rows.find(row=>row.sourceId==='IR-P-U-0380') as ProgrammeFeeSchedule;
        const record=storedProgrammeFeeEvidence(niper);
        const profile={name:niper.institutionName,slug:'niper',cityName:niper.city,stateName:niper.state,status:'published',isDeleted:false,
            dataSourceNote:'Reviewed ('+niper.sourceId+'): https://www.nirfindia.org/Rankings/2025/PharmacyRanking.html.',contact:{website:'https://niper.gov.in/'}};
        const linked={courseName:niper.programmeName,collegeName:profile.name,collegeSlug:profile.slug,status:'active',provenance:{sourceId:niper.sourceId,programmeSourceUrl:niper.programmeSourceUrl},feeEvidence:[record]};
        expect(resolveProgrammeFeeSchedules(profile,linked)).toEqual({schedules:[record],snapshot:false});
        expect(resolveProgrammeFeeSchedules({...profile,contact:{website:'https://niper.gov.in/other-campus'}},linked)).toEqual(hidden);
    });
    it('checks actual content hash and scope ID; conflicting recomputed canonical historical scope remains withheld, never resurrected by fallback',()=>{
        const tampered={...persisted,fees:persisted.fees.map((fee,index)=>index===0?{...fee,amount:1}:fee)};
        const {evidenceId:discardId,evidenceHash:discardHash,...changed}=tampered;
        expect(discardId).toBeTruthy();expect(discardHash).toBeTruthy();
        for(const feeEvidence of [[tampered],[{...persisted,evidenceId:'a'.repeat(64)}],[{...persisted,evidenceHash:'b'.repeat(64)}],[storedProgrammeFeeEvidence(changed)],[],null])
            expect(resolveProgrammeFeeSchedules(college,{...relation,feeEvidence})).toEqual(hidden);
    });
    it('allows a genuinely distinct valid independently recorded cycle as recorded evidence, not reviewed, without inferring a different campus or making live current fee claims',()=>{
        const {campus:priorCampus,...withoutCampus}=source;
        expect(priorCampus===undefined||typeof priorCampus==='string').toBe(true);
        const later=storedProgrammeFeeEvidence({...withoutCampus,academicCycle:'2027-28',sourceUrl:'https://iitm.ac.in/new-cycle.pdf',retrievedOn:'2026-12-26'});
        expect(validStoredProgrammeFeeIntegrity(later)).toBe(true);
        expect(isReviewedProgrammeFeeEvidence(later)).toBe(false);
        expect(resolveProgrammeFeeSchedules(college,{...relation,feeEvidence:[later]})).toEqual({schedules:[later],snapshot:false});
        const incompatible=storedProgrammeFeeEvidence({...withoutCampus,academicCycle:'2027-28',campus:'Unrelated campus'});
        expect(resolveProgrammeFeeSchedules(college,{...relation,feeEvidence:[incompatible]})).toEqual(hidden);
    });
});
