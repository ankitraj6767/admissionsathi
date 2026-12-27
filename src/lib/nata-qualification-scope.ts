export const NATA_EVIDENCE_PATH='/nata-qualification-evidence';
export type Nata2025Thresholds={partAMax:number,partBMax:number,totalMax:number,partAMin:number,partBMin:number,totalMin:number};
export function parseNataMark(raw:string,max:number):number|null{
 const m=/^(0|[1-9][0-9]{0,2})(?:\.([0-9]{1,6}))?$/.exec(raw);
 if(!m)return null;
 const scaled=Number(m[1])*1000000+Number((m[2]??'').padEnd(6,'0'));
 return scaled<=max*1000000?scaled:null;
}
export function compareNata2025(thresholds:Nata2025Thresholds,a:string,b:string,confirmed:boolean){
 if(!confirmed)return null;
 const av=parseNataMark(a,thresholds.partAMax),bv=parseNataMark(b,thresholds.partBMax);
 if(av===null||bv===null||av+bv>thresholds.totalMax*1000000)return null;
 return {partA:av>=thresholds.partAMin*1000000,partB:bv>=thresholds.partBMin*1000000,total:av+bv>=thresholds.totalMin*1000000};
}
