// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {downloadHistoricalCsv} from '@/lib/historical-shortlist-csv';
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();vi.useRealTimers();});
it('creates only a bounded local CSV blob and transient link after explicit invocation',()=>{
    vi.useFakeTimers();
    const create=vi.fn(()=> 'blob:local-test'),revoke=vi.fn();
    const OriginalURL=URL;
    class LocalURL extends OriginalURL {static createObjectURL=create;static revokeObjectURL=revoke;}
    vi.stubGlobal('URL',LocalURL);
    const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
    const persist=vi.spyOn(Storage.prototype,'setItem');
    let clicked:{href:string;filename:string}|undefined;
    const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(function(this:HTMLAnchorElement){
        clicked={href:this.href,filename:this.download};
        expect(document.body.contains(this)).toBe(true);
    });
    expect(create).not.toHaveBeenCalled();expect(click).not.toHaveBeenCalled();
    expect(downloadHistoricalCsv('"public","historical"\r\n','admission-sathi-clat-ug-2026-round1-historical-shortlist.csv')).toBe(true);
    expect(create).toHaveBeenCalledOnce();expect(create.mock.calls[0]).toHaveLength(1);
    expect((create.mock.calls[0] as unknown as [Blob])[0]).toBeInstanceOf(Blob);
    expect(clicked).toEqual({href:'blob:local-test',filename:'admission-sathi-clat-ug-2026-round1-historical-shortlist.csv'});
    expect(document.querySelector('a[download]')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();expect(persist).not.toHaveBeenCalled();
    expect(revoke).not.toHaveBeenCalled();vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledWith('blob:local-test');
    expect(downloadHistoricalCsv('x'.repeat(65537),'admission-sathi-public.csv')).toBe(false);
    expect(downloadHistoricalCsv('safe','https://example.invalid/file.csv')).toBe(false);
    expect(downloadHistoricalCsv('','admission-sathi-public.csv')).toBe(false);
    expect(create).toHaveBeenCalledOnce();
});
