// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {downloadDecisionCsv} from '@/lib/college-decision-export';
import {createDecisionCandidate,emptyDecisionWorksheet} from '@/lib/college-decision';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});

function blobText(blob:Blob):Promise<string>{
    return new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=()=>reject(reader.error);
        reader.readAsText(blob);
    });
}
it('prepares distinct local Blob files and omits private notes from the actual default download',async()=>{
    const blobs:Blob[]=[];
    const filenames:string[]=[];
    const revoke=vi.fn();
    const create=vi.fn((blob:Blob)=>{blobs.push(blob);return 'blob:worksheet-'+blobs.length;});
    const BaseUrl=URL;
    vi.stubGlobal('URL',class extends BaseUrl {
        static createObjectURL=create;
        static revokeObjectURL=revoke;
    });
    vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(function(this:HTMLAnchorElement){filenames.push(this.download);});
    const candidate=createDecisionCandidate('Private candidate','candidate');
    candidate.notes.career='PRIVATE NOTE CANARY';
    const state={...emptyDecisionWorksheet(),candidates:[candidate]};
    downloadDecisionCsv(state);
    downloadDecisionCsv(state,{includeNotes:true});
    expect(filenames).toEqual(['admission-sathi-private-choice-worksheet-without-notes.csv','admission-sathi-private-choice-worksheet-with-notes.csv']);
    const [without,withNotes]=await Promise.all(blobs.map(blobText));
    expect(without).toContain('Private candidate');
    expect(without).not.toContain('PRIVATE NOTE CANARY');
    expect(without).not.toContain('My evidence or question');
    expect(withNotes).toContain('PRIVATE NOTE CANARY');
    expect(document.querySelectorAll('a[download]')).toHaveLength(0);
});
