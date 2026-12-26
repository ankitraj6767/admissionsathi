import 'server-only';
import data from '../../data/verified/nirf-2025-student-strength-evidence-1.json';
import additional from '../../data/verified/nirf-2025-student-strength-evidence-2.json';

export type NirfStudentStrengthEvidence = typeof data.institutions[number] | typeof additional.institutions[number];
const reviewedRows: NirfStudentStrengthEvidence[] = [...data.institutions, ...additional.institutions];
type CollegeIdentity = {
    name:string;
    cityName?:string|null;
    stateName?:string|null;
    status?:string;
    isDeleted?:boolean;
    contact?:{website?:string|null}|null;
    dataSourceNote?:string|null;
};

function exactWebsite(a?:string|null,b?:string|null):boolean{
    if(!a||!b)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            && x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')
            && x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')
            && x.search===y.search;
    }catch{return false;}
}

/** Programme-group submission evidence only; never use as current DB enrolment or scheme eligibility. */
export function getNirfStudentStrengthEvidence(college:CollegeIdentity):NirfStudentStrengthEvidence|null{
    if(college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string'||/demonstration data|demo data|illustrative samples?|synthetic data/i.test(college.dataSourceNote))return null;
    const note=college.dataSourceNote;
    const matches=reviewedRows.filter(row=>{
        if(college.name!==row.institutionName||college.cityName!==row.city||college.stateName!==row.state||!exactWebsite(college.contact?.website,row.officialWebsite))return false;
        return [': ', ', '].some(delimiter=>{
            const marker='('+row.sourceId+')'+delimiter+row.rankingSource;
            const index=note.indexOf(marker);
            return index>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(note.slice(index+marker.length));
        });
    });
    return matches.length===1?matches[0]:null;
}
export const nirfStudentStrengthReviewedOn=data.retrievedOn;
