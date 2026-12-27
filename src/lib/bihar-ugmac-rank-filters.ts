export const BIHAR_UGMAC_PATH='/bihar-ugmac-historical-ranks';
export const BIHAR_UGMAC_SOURCE='https://bceceboard.bihar.gov.in/pdf_Web/UGMAC26_OCR_R1.pdf';
export const BIHAR_UGMAC_PORTAL='https://www.bceceboard.bihar.gov.in/';
export const BIHAR_UGMAC_COURSES=['M.B.B.S.','B.D.S.'] as const;
export const BIHAR_UGMAC_SEAT_TYPES=['General','Female'] as const;
export const BIHAR_UGMAC_CATEGORIES=['UR','SC','EWS','EBC','BC','ST','RCG','DQ','NRI','MUSLIM-MINORITY','SIKH-MINORITY'] as const;
export type BiharUgmacFilter={course:typeof BIHAR_UGMAC_COURSES[number];seatType:typeof BIHAR_UGMAC_SEAT_TYPES[number];category:typeof BIHAR_UGMAC_CATEGORIES[number]};
export type BiharUgmacRow=BiharUgmacFilter&{id:string;institute:string;openingAir:number;closingAir:number;page:number;row:number};
export const BIHAR_UGMAC_DEFAULT:BiharUgmacFilter={course:'M.B.B.S.',seatType:'General',category:'UR'};
export function parseBiharUgmacFilters(input:Record<string,string|string[]|undefined>){
 const course=input.course??BIHAR_UGMAC_DEFAULT.course,seatType=input.seatType??BIHAR_UGMAC_DEFAULT.seatType,category=input.category??BIHAR_UGMAC_DEFAULT.category;
 const valid=<T extends string>(v:unknown,list:readonly T[]):v is T=>typeof v==='string'&&list.some(x=>x===v);
 if(!valid(course,BIHAR_UGMAC_COURSES)||!valid(seatType,BIHAR_UGMAC_SEAT_TYPES)||!valid(category,BIHAR_UGMAC_CATEGORIES))return null;
 return {course,seatType,category};
}
export function queryBiharUgmacRows(rows:readonly BiharUgmacRow[],filter:BiharUgmacFilter){
 return rows.filter(r=>r.course===filter.course&&r.seatType===filter.seatType&&r.category===filter.category).sort((a,b)=>a.institute.localeCompare(b.institute));
}
export function parseBiharUgmacAir(raw:string){
 if(!/^[1-9]\d{0,6}$/.test(raw))return null;
 const n=Number(raw);
 return n<=3000000?n:null;
}
export function biharUgmacRelation(rank:number,row:Pick<BiharUgmacRow,'openingAir'|'closingAir'>){
 return rank<row.openingAir?'earlier':rank>row.closingAir?'later':'within';
}
export const BIHAR_UGMAC_RELATIONS={earlier:'Numerically earlier than reported opening AIR',within:'Numerically within reported AIR range (inclusive)',later:'Numerically later than reported closing AIR'} as const;
