/** Shared browser-local CSV safety for source-only historical shortlist tools.
 * Schema-specific builders must validate exact public scope and whitelist cells. */
const MAX_BYTES=64*1024;
const unsafeControls=/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u;
export function historicalSourceText(value:unknown,maxLength=220):value is string{
    return typeof value==='string'&&value.trim().length>0&&value.length<=maxLength&&!unsafeControls.test(value);
}
/** Neutralize formula prefixes including compatibility Unicode; preserve the
 * printed source spelling and quote delimiter characters. */
export function historicalCsvCell(value:string|number):string{
    const raw=String(value);
    const prefix=raw.normalize('NFKC').replace(/^[\s\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]+/u,'');
    const safe=typeof value==='string'&&/^[=+\-@\u2212]/u.test(prefix)?"'"+raw:raw;
    return '"'+safe.replace(/"/g,'""')+'"';
}
export function boundedHistoricalCsv(matrix:readonly (readonly (string|number)[])[]):string|null{
    const csv=matrix.map(row=>row.map(historicalCsvCell).join(',')).join('\r\n')+'\r\n';
    return new TextEncoder().encode(csv).length<=MAX_BYTES?csv:null;
}
/** Explicit user click only. No network, tracking, query or storage. */
export function downloadHistoricalCsv(csv:string,filename:string):boolean{
    if(!csv||new TextEncoder().encode(csv).length>MAX_BYTES||!/^admission-sathi-[a-z0-9-]+\.csv$/.test(filename))return false;
    const blob=new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');
    try{
        anchor.href=url;
        anchor.download=filename;
        document.body.append(anchor);
        anchor.click();
        return true;
    }finally{
        anchor.remove();
        window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
}
