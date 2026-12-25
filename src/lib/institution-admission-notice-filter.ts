import type { InstitutionAdmissionNotice, InstitutionAdmissionMilestone } from './institution-admission-notices';

const normalize=(v:string)=>v.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const dateLabel=(date:string)=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00.000Z'));

export function formatInstitutionAdmissionTiming(timing:InstitutionAdmissionMilestone['timing']):string {
    if(timing.precision==='approximate')return timing.label;
    if(timing.precision==='day-range')return dateLabel(timing.startDate)+' – '+dateLabel(timing.endDate);
    if(timing.precision==='day-time')return dateLabel(timing.date)+' at '+timing.time+' (time as stated; zone not specified)';
    return dateLabel(timing.date);
}
export const INSTITUTION_NOTICE_CERTAINTY:Record<InstitutionAdmissionMilestone['certainty'],string>={
    published:'Published schedule',tentative:'Tentative only','subject-to-change':'Subject to change',approximate:'Approximate only',
};
const searchAliases:Record<string,string>={
    'IR-L-U-0111':'NLU Delhi NLUD AILET', 'IR-L-U-0238':'NLSIU NLS Bangalore Bengaluru CLAT',
    'IR-M-S-8890':'IIM Ahmedabad IIMA', 'IR-M-S-8909':'IIM Kozhikode IIMK',
    'IR-M-S-8959':'IIM Lucknow IIML', 'IR-M-S-8918':'IIM Indore IIMI',
    'IR-P-U-0391':'BITS Pilani BITSAT BPharm', 'IR-E-U-0013':'IIT Hyderabad IITH BDes UCEED',
};
export function filterInstitutionAdmissionNotices(rows:readonly InstitutionAdmissionNotice[], filters:{query?:string;field?:string;kind?:string}) {
    const tokens=normalize((filters.query??'').slice(0,160)).split(' ').filter(Boolean);
    return rows.filter(row=>{
        if(filters.field&&row.field!==filters.field)return false;
        if(filters.kind&&row.kind!==filters.kind)return false;
        const search=normalize([row.institutionName,searchAliases[row.sourceId]??'',row.city,row.state,row.cycle,row.kind,row.field,...row.programmes,row.summary,row.limitation,
            ...row.milestones.flatMap(m=>[m.label,formatInstitutionAdmissionTiming(m.timing)])].join(' '));
        return tokens.every(t=>search.includes(t));
    });
}
