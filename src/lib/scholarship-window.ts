const DAY=86_400_000, IST=330*60_000;
function parse(v:Date|string|null|undefined):number|null{
    if(!v)return null;const timestamp=new Date(v).getTime();return Number.isFinite(timestamp)?timestamp:null;
}
export function scholarshipWindowStatus(opening:Date|string|null|undefined,deadline:Date|string|null|undefined,now:Date):'unknown'|'upcoming'|'within'|'closed'{
    const close=parse(deadline),start=parse(opening);
    if(close===null||!Number.isFinite(now.getTime()))return 'unknown';
    const indiaDay=(t:number)=>Math.floor((t+IST)/DAY);
    // DB date fields originating from date pickers or date-only issuer calendars
    // may be represented as midnight UTC or midnight IST. Treat either as a date,
    // not a claimed cutoff time; a non-midnight explicit instant stays exact.
    const isDate=(t:number)=>t%DAY===0||(t+IST)%DAY===0;
    if(start!==null && (isDate(start)||isDate(close) ? indiaDay(start)>indiaDay(close) : start>close))return 'unknown';
    if(isDate(close)?indiaDay(now.getTime())>indiaDay(close):now.getTime()>close)return 'closed';
    if(start!==null&&(isDate(start)?indiaDay(now.getTime())<indiaDay(start):now.getTime()<start))return 'upcoming';
    return start===null ? 'unknown' : 'within';
}
