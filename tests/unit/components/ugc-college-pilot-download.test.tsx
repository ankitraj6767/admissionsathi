// @vitest-environment jsdom
import {fireEvent,render,screen,act,cleanup} from '@testing-library/react';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {UgcCollegePilotDownload} from '@/components/admin/ugc-college-pilot-download';

describe('browser-local UGC source-only download',()=>{
 afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();vi.useRealTimers();});
 it('only creates one Blob after explicit click, revokes URL, no request or storage',()=>{
  vi.useFakeTimers();
  const original=URL;
  const create=vi.fn((blob:Blob)=>{expect(blob).toBeInstanceOf(Blob);return 'blob:source-fixture';}),revoke=vi.fn();
  vi.stubGlobal('URL',Object.assign(class extends original {},{createObjectURL:create,revokeObjectURL:revoke}));
  const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
  const storage=vi.spyOn(Storage.prototype,'setItem');
  const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(function(this:HTMLAnchorElement){
   expect(this.download).toBe('ugc-university-source-review-only.json');
   expect(this.href).toBe('blob:source-fixture');
  });
  render(<UgcCollegePilotDownload sourceJson='{"kind":"SOURCE_EVIDENCE_REVIEW_ONLY_NOT_IMPORT"}'/>);
  expect(create).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Download source-only review JSON'}));
  expect(create).toHaveBeenCalledTimes(1);expect(click).toHaveBeenCalledTimes(1);
  const blob=create.mock.calls[0]?.[0] as unknown as Blob;
  expect(blob).toBeInstanceOf(Blob);expect(blob.type).toBe('application/json;charset=utf-8');
  expect(screen.getByRole('status')).toHaveTextContent('It is not an import file.');
  act(()=>vi.runAllTimers());expect(revoke).toHaveBeenCalledWith('blob:source-fixture');
  expect(fetch).not.toHaveBeenCalled();expect(storage).not.toHaveBeenCalled();
  expect(document.querySelector('a[download]')).toBeNull();
 });
 it('handles a failed local Blob creation without claiming download',()=>{
  const original=URL;
  vi.stubGlobal('URL',Object.assign(class extends original {},{createObjectURL:()=>{throw Error('unsupported');},revokeObjectURL:vi.fn()}));
  render(<UgcCollegePilotDownload sourceJson='{}'/>);
  fireEvent.click(screen.getByRole('button',{name:'Download source-only review JSON'}));
  expect(screen.getByRole('status')).toHaveTextContent('Could not prepare');
 });
});
