'use client';
import {useState} from 'react';

const filename='ugc-university-source-review-only.json';
/** The browser receives only the already-reviewed public-source JSON. This
 * button does not ask the server for a file, call an action, or save storage. */
export function UgcCollegePilotDownload({sourceJson}:{sourceJson:string}){
 const [notice,setNotice]=useState('');
 function download(){
  let url:string|undefined;
  let anchor:HTMLAnchorElement|undefined;
  try{
   url=URL.createObjectURL(new Blob([sourceJson],{type:'application/json;charset=utf-8'}));
   anchor=document.createElement('a');
   anchor.href=url;anchor.download=filename;
   document.body.append(anchor);
   anchor.click();
   setNotice('Source review download prepared in this browser. It is not an import file.');
  }catch{
   setNotice('Could not prepare the local source review download.');
  }finally{
   anchor?.remove();
   if(url){const objectUrl=url;window.setTimeout(()=>URL.revokeObjectURL(objectUrl),0);}
  }
 }
 return <div className="mt-2">
  <button type="button" onClick={download} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600">Download source-only review JSON</button>
  {notice?<p role="status" aria-live="polite" className="mt-1 text-xs text-ink-soft">{notice}</p>:null}
 </div>;
}
