/** Exact 2026 programme-specific CUET(PG) allocation score comparison only. */
export const DU_PG_PROGRAMMES=[
    {label:'MASTER OF COMPUTER APPLICATION',paper:'SCQP09',boiPage:56},
    {label:'MASTER OF ARTS (ECONOMICS)',paper:'COQP10',boiPage:36},
    {label:'MASTER OF ARTS (ENGLISH)',paper:'LAQP01',boiPage:21},
    {label:'MASTER OF ARTS (POLITICAL SCIENCE)',paper:'HUQP18',boiPage:38},
    {label:'MASTER OF COMMERCE',paper:'COQP08',boiPage:67},
] as const;
export type DuPgProgramme=typeof DU_PG_PROGRAMMES[number]['label'];
export type DuPgScoreRow={serial:number;sourcePage:number;programme:DuPgProgramme;department:string;category:string;score:number;paper:string;boiPage:number};
export type DuPgFilters={programme:DuPgProgramme|'';category:string;department:string;page:number;invalid:boolean};

/** Decimal units avoid floating point rounding across an integer threshold.
 * Score values outside the reviewed single-paper nominal scale abstain. */
export function duPgScoreUnits(raw:string):number|null{
    if(!/^-?(?:0|[1-9]\d{0,2})(?:\.\d{1,10})?$/.test(raw))return null;
    const [whole,fraction='']=raw.replace(/^-/, '').split('.');
    const units=(Number(whole)*10_000_000_000+Number(fraction.padEnd(10,'0')))*(raw.startsWith('-')?-1:1);
    return Number.isSafeInteger(units)&&units>=-75*10_000_000_000&&units<=300*10_000_000_000?units:null;
}
export function compareDuPgScore(raw:string,row:DuPgScoreRow,scope:Pick<DuPgFilters,'programme'|'category'|'department'|'invalid'>,confirmed:boolean){
    const programme=DU_PG_PROGRAMMES.find(item=>item.label===scope.programme);
    if(!confirmed||scope.invalid||!programme||!scope.category||row.programme!==programme.label||row.paper!==programme.paper||
        row.boiPage!==programme.boiPage||row.category!==scope.category||(scope.department&&row.department!==scope.department)||
        !Number.isSafeInteger(row.score)||row.score< -75||row.score>300)return 'not-comparable' as const;
    const units=duPgScoreUnits(raw);
    if(units===null)return 'not-comparable' as const;
    return units>=row.score*10_000_000_000?'at-or-above':'below';
}
