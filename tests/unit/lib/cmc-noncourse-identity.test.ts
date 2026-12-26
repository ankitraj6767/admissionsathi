import {describe,expect,it} from 'vitest';
import {getNirfPlacementFallback} from '@/lib/nirf-placement-evidence';
import {getCampusFacilityFallback} from '@/lib/campus-facility-evidence';
import {getInstitutionMediaReferences} from '@/lib/institution-media-references';
import {getInstitutionSeatEvidence} from '@/lib/institution-seat-evidence';
import {getProgrammeRecognitionEvidence} from '@/lib/programme-recognition-evidence';
import {getInstitutionContactEvidence} from '@/lib/institution-contact-evidence';
import {getInstitutionScholarshipSources} from '@/lib/institution-scholarship-sources';
import recognition from '../../../data/verified/programme-recognition-evidence-1.json';

const sourceId='IR-D-C-45654';
const rank='https://www.nirfindia.org/Rankings/2025/MedicalRanking.html';
const college=(delimiter=': ')=>({
    _id:'cmc-reviewed-profile',slug:'christian-medical-college-vellore',
    name:'Christian Medical College, Vellore',cityName:'Vellore',stateName:'Tamil Nadu',ownership:'Private',
    contact:{website:'https://www.cmch-vellore.edu/'},status:'published',isDeleted:false,facilities:[],
    dataSourceNote:'Identity and ownership reviewed; NIRF 2025 Medical #3 ('+sourceId+')'+delimiter+rank+'. Other profile metrics not verified.',
});
const row=recognition.rows.find(r=>r.sourceId===sourceId)!;
const relation={
    college:'cmc-reviewed-profile',collegeName:'Christian Medical College, Vellore',
    collegeSlug:'christian-medical-college-vellore',courseName:row.programmeName,status:'active',
    provenance:{sourceId,programmeSourceUrl:row.programmeSourceUrl,retrievedOn:row.programmeRetrievedOn},
};
function evidence(p:ReturnType<typeof college>){
    return [
        getNirfPlacementFallback(p)?.sourceId,
        getCampusFacilityFallback(p)?.sourceId,
        getInstitutionMediaReferences(p)?.sourceId,
        getInstitutionSeatEvidence(p)?.identity.sourceId,
        getProgrammeRecognitionEvidence(p,[relation])[0]?.sourceId,
        getInstitutionContactEvidence(p)[0]?.sourceId,
        getInstitutionScholarshipSources(p)[0]?.sourceId,
    ];
}
describe('exact historical CMC Vellore display alias, non-course evidence',()=>{
    it('restores all seven reviewed source panels with both genuine importer marker delimiters',()=>{
        for(const delimiter of [': ',', '])expect(evidence(college(delimiter))).toEqual(Array(7).fill(sourceId));
    });
    it('does not match arbitrary aliases, wrong campuses, ownership, websites, unreviewed marker boundaries or publication state',()=>{
        const p=college(),none=Array(7).fill(undefined);
        for(const changed of [
            {...p,name:'Christian Medical College Vellore'},
            {...p,name:'Christian Medical College, Ludhiana'},
            {...p,cityName:'Ludhiana'},
            {...p,stateName:'Punjab'},
            {...p,ownership:'Government'},
            {...p,contact:{website:'https://cmch-vellore.edu.evil.example/'}},
            {...p,contact:{website:'https://cmch-vellore.edu/'}},
            {...p,dataSourceNote:p.dataSourceNote.replace(sourceId,'IR-D-C-45654-other')},
            {...p,dataSourceNote:p.dataSourceNote.replace(rank,rank+'.evil.example')},
            {...p,dataSourceNote:p.dataSourceNote.replace(rank,rank+'?spoof=1')},
            {...p,dataSourceNote:p.dataSourceNote.replace('): ',') ')},
            {...p,dataSourceNote:p.dataSourceNote+' Demo data'},
            {...p,status:'draft'},
            {...p,isDeleted:true},
        ])expect(evidence(changed)).toEqual(none);
    });
    it('preserves stored admin placement/facility precedence and exact active programme relationship constraints',()=>{
        const p=college();
        expect(getNirfPlacementFallback({...p,placement:{medianPackage:0}})).toBeNull();
        expect(getCampusFacilityFallback({...p,facilities:['Admin facility']})).toBeNull();
        expect(getProgrammeRecognitionEvidence(p,[{...relation,status:'inactive'}])).toEqual([]);
        expect(getProgrammeRecognitionEvidence(p,[{...relation,collegeName:'Christian Medical College'}])).toEqual([]);
        expect(getProgrammeRecognitionEvidence(p,[{...relation,collegeSlug:'other-campus'}])).toEqual([]);
        expect(getProgrammeRecognitionEvidence(p,[{...relation,provenance:{...relation.provenance,sourceId:'wrong'}}])).toEqual([]);
        expect(getProgrammeRecognitionEvidence(p,[relation,relation])).toEqual([]);
    });
});
