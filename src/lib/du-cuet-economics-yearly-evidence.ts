import 'server-only';
import prior from '../../data/verified/du-cuet-2025-round1-economics-ur.json';
import current from '../../data/verified/du-cuet-2026-round1-scores.json';

export const DU_ECONOMICS_PROGRAMME='B.A. (Hons.) Economics';
export const DU_ECONOMICS_CATEGORY='UR';
export const DU_ECONOMICS_PRIOR_SOURCE='https://admission.uod.ac.in/2025/userfiles/downloads/2025/19072025_CutOff_UG_Round_One.pdf';
export const DU_ECONOMICS_CURRENT_SOURCE='https://admission.uod.ac.in/userfiles/17072026-CutOff_UG_Round_One_compressed.pdf';
export const CUET_2025_BULLETIN='https://cdnbbsr.s3waas.gov.in/s3d1a21da7bca4abff8b0b61b87597de73/uploads/2025/03/2025030146.pdf';
export const CUET_2026_BULLETIN='https://cdnbbsr.s3waas.gov.in/s3d1a21da7bca4abff8b0b61b87597de73/uploads/2026/01/202601031633478370.pdf';

type Observation={serial:number;sourcePage:number;college:string;programme:string;category:string;score:string|null};
type Pair={college:string;prior:Observation|null;current:Observation|null};
const literalScore=(value:unknown):value is string|null=>value===null||typeof value==='string'&&/^-?\d{1,4}(?:\.\d{1,10})?$/.test(value);

function validateRows(rows:Observation[],pageLimit:number):Map<string,Observation>{
    const byCollege=new Map<string,Observation>(),serials=new Set<number>();
    for(const row of rows){
        if(row.programme!==DU_ECONOMICS_PROGRAMME||row.category!==DU_ECONOMICS_CATEGORY||!row.college||
            !Number.isSafeInteger(row.serial)||row.serial<=0||serials.has(row.serial)||
            !Number.isSafeInteger(row.sourcePage)||row.sourcePage<1||row.sourcePage>pageLimit||
            !literalScore(row.score)||byCollege.has(row.college))throw new Error('Unreviewed/duplicate exact DU economics UR observation');
        serials.add(row.serial);byCollege.set(row.college,row);
    }
    return byCollege;
}

/** Compare source identities only. No cross-cycle score equating or error metric
 * is asserted because NTA normalises within the individual examination cycles. */
export function pairDuEconomicsObservations(earlier:Observation[],later:Observation[]){
    const before=validateRows(earlier,89),after=validateRows(later,58);
    const colleges=[...new Set([...before.keys(),...after.keys()])].sort((a,b)=>a.localeCompare(b,'en-IN'));
    const rows:Pair[]=colleges.map(college=>({college,prior:before.get(college)??null,current:after.get(college)??null}));
    return {
        rows,
        counts:{
            prior:earlier.length,current:later.length,
            paired:rows.filter(row=>row.prior!==null&&row.current!==null).length,
            pairedNumeric:rows.filter(row=>row.prior?.score!=null&&row.current?.score!=null).length,
            priorOnly:rows.filter(row=>row.prior!==null&&row.current===null).length,
            currentOnly:rows.filter(row=>row.prior===null&&row.current!==null).length,
        },
    };
}
export function getDuEconomicsYearlyEvidence(){
    if(prior.academicCycle!=='2025-26'||prior.round!=='Round I'||prior.sourceUrl!==DU_ECONOMICS_PRIOR_SOURCE||
        prior.sourceSha256!=='3383b283333648d0456b96ee48312782dafca3a0cdda4a32ff4197eaa1cf3249'||prior.sourcePages!==89||
        prior.scope.programme!==DU_ECONOMICS_PROGRAMME||prior.scope.category!==DU_ECONOMICS_CATEGORY||
        prior.rows.length!==40||current.academicCycle!=='2026-27'||current.round!=='Round I'||current.sourceUrl!==DU_ECONOMICS_CURRENT_SOURCE||
        current.sourceSha256!=='72cda4997ed60c5ae1cfa58ceefaddd47084db6cf0b147e011994a6f414c8f5f'||current.categories[0]!==DU_ECONOMICS_CATEGORY){
        throw new Error('Unexpected reviewed DU source revision');
    }
    const later:Observation[]=current.rows.filter(raw=>raw[3]===DU_ECONOMICS_PROGRAMME).map(raw=>{
        const [serial,sourcePage,college,programme,score]=raw;
        if(typeof serial!=='number'||typeof sourcePage!=='number'||typeof college!=='string'||programme!==DU_ECONOMICS_PROGRAMME||!literalScore(score)){
            throw new Error('Invalid current DU economics UR source row');
        }
        return {serial,sourcePage,college,programme,category:DU_ECONOMICS_CATEGORY,score};
    });
    if(later.length!==40)throw new Error('Unexpected current DU economics source coverage');
    return pairDuEconomicsObservations(prior.rows,later);
}
