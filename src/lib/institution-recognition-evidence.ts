import 'server-only';
import data from '../../data/verified/institution-recognition-evidence-1.json';

export type InstitutionRecognitionEvidence = typeof data.institutions[number];
type CollegeIdentity = {
    name:string;
    cityName?:string|null;
    stateName?:string|null;
    status?:string;
    isDeleted?:boolean;
    contact?:{website?:string|null}|null;
    dataSourceNote?:string|null;
};
const identityKey=(name:string,city:string,state:string)=>JSON.stringify([name,city,state]);
const byIdentity=new Map<string,InstitutionRecognitionEvidence[]>();
for(const row of data.institutions){
    const id=row.identity,key=identityKey(id.name,id.city,id.state);
    const rows=byIdentity.get(key)??[];
    rows.push(row);
    byIdentity.set(key,rows);
}

function sameWebsite(a?:string|null,b?:string|null):boolean{
    if(!a||!b)return false;
    try{
        const x=new URL(a),y=new URL(b);
        return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
            &&x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')
            &&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')
            &&x.search===y.search;
    }catch{return false;}
}

/** Source-only evidence; never joins through a similar name, slug, affiliate or shared university domain. */
export function getInstitutionRecognitionEvidence(college:CollegeIdentity):InstitutionRecognitionEvidence|null{
    const {name,cityName,stateName,dataSourceNote}=college;
    if(college.status!=='published'||college.isDeleted!==false||!cityName||!stateName||typeof dataSourceNote!=='string'
        ||/demonstration data|demo data|illustrative samples?|synthetic data/i.test(dataSourceNote))return null;
    const candidates=byIdentity.get(identityKey(name,cityName,stateName))??[];
    const matches=candidates.filter(row=>{
        const id=row.identity;
        if(!sameWebsite(college.contact?.website,id.officialWebsite))return false;
        if(id.sourceKind==='issuer')return dataSourceNote==='Official institution identity ('+id.sourceId+'): '+id.identitySourceUrl+'. Campus: '+id.locationSourceUrl+'. Rank and other metrics not verified.';
        if(id.sourceKind!=='ranked')return false;
        return [': ', ', '].some(delimiter=>{
            const marker='('+id.sourceId+')'+delimiter+id.identitySourceUrl;
            const i=dataSourceNote.indexOf(marker);
            return i>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(dataSourceNote.slice(i+marker.length));
        });
    });
    return matches.length===1?matches[0]:null;
}

export const institutionRecognitionReviewedOn=data.retrievedOn;

/** This is a point-in-time official disclosure, never an active validity badge. */
export function naacEvidenceScope(row:NonNullable<InstitutionRecognitionEvidence['naac']>):string{
    return row.kind==='parliament-list'
        ? 'Historical university accreditation listing on '+row.listedAsValidOn
        : 'Institution-hosted NAAC certificate, dated '+row.declarationDate;
}
