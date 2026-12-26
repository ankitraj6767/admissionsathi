import {describe,expect,it} from 'vitest';
import {hasReviewedSourceMarker,matchesReviewedInstitutionIdentity,rankedSourceMarker,reviewedInstitutionNames} from '@/lib/reviewed-institution-identity';
import {matchNmcPgProgrammes} from '@/lib/nmc-pg-profile-evidence';
import {matchManagementProgrammeEvidence} from '@/lib/management-programme-evidence';
const i={sourceId:'IR-D-C-45654',name:'Christian Medical College',city:'Vellore',state:'Tamil Nadu',ownership:'Private',website:'https://www.cmch-vellore.edu/'};
const url='https://www.nirfindia.org/Rankings/2025/MedicalRanking.html';
const marker=rankedSourceMarker(i.sourceId,url);
const note='Identity and website reviewed; NIRF 2025 Medical rank #3 (IR-D-C-45654), '+url+'. Ownership: reviewed.';
const c={_id:'fixture',name:'Christian Medical College, Vellore',cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:note};
describe('reviewed legacy source marker compatibility',()=>{
    it('recognizes the exact original and new NIRF markers only',()=>{
        expect(hasReviewedSourceMarker(note,i.sourceId,marker)).toBe(true);
        expect(hasReviewedSourceMarker(marker,i.sourceId,marker)).toBe(true);
        for(const spoof of [note.replace('45654','45654X'),note.replace('),',');'),note.replace('.html.','.html.evil'),note.replace('.html.','.html#fragment.'),note.replace('.html.','.html.https://evil'),note.replace(' (IR-','x(IR-'),note.replace('nirfindia.org','nirfindia.org.evil'),note+' Demo seeded content']){
            expect(hasReviewedSourceMarker(spoof,i.sourceId,marker)).toBe(false);
        }
    });
    it('allows only confirmed CMC exact display alias with all other fingerprint fields unchanged',()=>{
        expect(reviewedInstitutionNames(i)).toEqual(['Christian Medical College','Christian Medical College, Vellore']);
        expect(matchesReviewedInstitutionIdentity(c,i,marker)).toBe(true);
        expect(matchNmcPgProgrammes(c)?.rows).toHaveLength(27);
        for(const patch of [{name:'Christian Medical College Vellore'},{name:'Christian Medical College, Ludhiana'},{ownership:'Government'},{cityName:'Chennai'},{contact:{website:'https://cmch-vellore.edu/'}},{dataSourceNote:note.replace('45654','12345')}])expect(matchNmcPgProgrammes({...c,...patch})).toBeNull();
        expect(reviewedInstitutionNames({...i,sourceId:'IR-D-C-999'})).toEqual([i.name]);
    });
    it('matches the exact live IIM Calcutta original importer identity without relaxing ownership',()=>{
        const college={...c,name:'Indian Institute of Management Calcutta',cityName:'Kolkata',stateName:'West Bengal',ownership:'Autonomous',contact:{website:'https://www.iimcal.ac.in/'},dataSourceNote:'Identity and website reviewed; NIRF 2025 Management rank #7 (IR-M-S-8972), https://www.nirfindia.org/Rankings/2025/ManagementRanking.html. Ownership: reviewed.'};
        expect(matchManagementProgrammeEvidence(college)).not.toBeNull();
        expect(matchManagementProgrammeEvidence({...college,ownership:'Government'})).toBeNull();
    });
    it('keeps rank-neutral issuer and campus marker exact; no comma substitution',()=>{
        const m='Official institution identity (issuer-x): https://example.org/issuer. Campus: https://example.org/campus.';
        expect(hasReviewedSourceMarker(m,'issuer-x',m)).toBe(true);
        expect(hasReviewedSourceMarker(m.replace('):', '),'),'issuer-x',m)).toBe(false);
        expect(hasReviewedSourceMarker(m+'evil','issuer-x',m)).toBe(false);
    });
});
