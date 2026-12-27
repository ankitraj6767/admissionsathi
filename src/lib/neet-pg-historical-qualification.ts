/** NBEMS historical qualifying score thresholds only. Never an AIR model or
 * a statement of current eligibility/admission. 2025-26 edition only. */
export const NEET_PG_2025_INITIAL_SOURCE='https://natboard.edu.in/viewNotice.php?NBE=WnNqeCtjTjRvM0kwODBNTXYwN1AvQT09#page=3';
export const NEET_PG_2025_REVISED_SOURCE='https://www.natboard.edu.in/viewNotice.php?NBE=NlZON01lQnErVzZvRXJoM2s1dHBXZz09#page=1';
export const NEET_PG_2025_MARKING_SOURCE='https://nbe.edu.in/IB/IB%20NEET-PG%202025.pdf#page=73';
export const NEET_PG_2026_INDEX='https://webdisk.natboard.edu.in/deptnotice';
export const NEET_PG_2026_NOTICE='https://www.natboard.edu.in/viewNotice.php?NBE=RVN5QUxxUG1OY1lVdlZtK2V4emg0Zz09';
export const MCC_PG_2026_ADVISORY='https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/12/202612031818184912.pdf';
export const NEET_PG_2025_SCORE_LIMITS={min:-200,max:800} as const;

export const NEET_PG_2025_CATEGORIES=[
    {id:'general-ews',label:'General/EWS'},
    {id:'general-pwbd',label:'General PwBD'},
    {id:'sc-st-obc',label:'SC/ST/OBC (including PwBD of SC/ST/OBC)'},
] as const;
export type NeetPg2025Category=typeof NEET_PG_2025_CATEGORIES[number]['id'];
export const NEET_PG_2025_POLICIES=[
    {id:'initial',label:'Initial result qualifying criteria · 19 Aug 2025',stage:'Initial result · 2025-26 admission session',date:'2025-08-19',
        source:NEET_PG_2025_INITIAL_SOURCE,thresholds:{
            'general-ews':{percentile:50,score:276},
            'general-pwbd':{percentile:45,score:255},
            'sc-st-obc':{percentile:40,score:235},
        }},
    {id:'revised-third-round',label:'Revised third-round qualifying criteria · 13 Jan 2026',stage:'Revised third-round criteria · 2025-26 admission session',date:'2026-01-13',
        source:NEET_PG_2025_REVISED_SOURCE,thresholds:{
            'general-ews':{percentile:7,score:103},
            'general-pwbd':{percentile:5,score:90},
            'sc-st-obc':{percentile:0,score:-40},
        }},
] as const;
export type NeetPg2025Policy=typeof NEET_PG_2025_POLICIES[number]['id'];

/** Whole, unmodified 2025 score entry, including negatives. Bounds derive
 * from 200 questions with +4/-1/0; they do not assert every integer was
 * attainable or awarded. No prefixing, scientific notation or rescaling. */
export function parseNeetPg2025Score(raw:string):number|null{
    if(typeof raw!=='string'||raw.length>64||!/^-?\d{1,3}$/.test(raw.trim()))return null;
    const score=Number(raw.trim());
    return Number.isInteger(score)&&score>=NEET_PG_2025_SCORE_LIMITS.min&&score<=NEET_PG_2025_SCORE_LIMITS.max?score===0?0:score:null;
}

export function compareNeetPg2025Qualification(raw:string,policyId:string,categoryId:string){
    const score=parseNeetPg2025Score(raw);
    const policy=NEET_PG_2025_POLICIES.find(item=>item.id===policyId);
    const category=NEET_PG_2025_CATEGORIES.find(item=>item.id===categoryId);
    if(score===null||!policy||!category)return null;
    const threshold=policy.thresholds[category.id];
    return {score,category:category.label,policy:policy.label,stage:policy.stage,threshold:threshold.score,
        percentile:threshold.percentile,meets:score>=threshold.score,difference:score-threshold.score,source:policy.source};
}
