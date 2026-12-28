import 'server-only';
import source from '../../data/verified/nlu-delhi-historical-admission-context.json';
export const NLU_DELHI_CONTEXT_PATH='/nlu-delhi-historical-admission-context';
export const nluDelhiContextIndex=source.sourceIndex;
export const nluDelhiHistoricalContext=source.sources.map((report,index)=>({
    ...report,records:source.records.filter(r=>r.source===index).map(r=>({...r,sourceHref:report.url+'#page='+r.page}))
}));
