// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {render,screen} from '@testing-library/react';
vi.mock('@/actions/evidence-requests.actions',()=>({saveEvidenceRequestAction:vi.fn()}));
import {EvidenceRequestPanel} from '@/components/dashboard/evidence-request-panel';
const savedId='a'.repeat(24);
const initial={revision:1,entries:[{scope:'college' as const,programmeId:null,programmeName:null,topic:'fees' as const}]};
describe('owner published response display',()=>{
 it('shows only matching published reviewed source link and clearly avoids admission assurance',()=>{
  render(<EvidenceRequestPanel savedId={savedId} initial={initial} available responses={[{requestKey:'college::fees',response:{kind:'source_link',sourceUrl:'https://iitm.ac.in/fees.pdf',reviewedOn:'2026-12-26'}},{requestKey:'college::cutoff',response:{kind:'source_link',sourceUrl:'https://iitm.ac.in/other.pdf',reviewedOn:'2026-12-26'}}]}/>);
  expect(screen.getByRole('link',{name:/Open reviewed institutional source/})).toHaveAttribute('href','https://iitm.ac.in/fees.pdf');
  expect(screen.getByText(/not an independently verified admission/)).toBeInTheDocument();
  expect(screen.queryByText('https://iitm.ac.in/other.pdf')).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Remove request'})).toBeInTheDocument();
 });
 it('shows unresolved as no reviewed source without implying closure or ineligibility',()=>{
  render(<EvidenceRequestPanel savedId={savedId} initial={initial} available responses={[{requestKey:'college::fees',response:{kind:'unresolved',sourceUrl:null,reviewedOn:'2026-12-26'}}]}/>);
  expect(screen.getByText(/Unresolved source review/)).toBeInTheDocument();expect(screen.getByText(/does not establish/)).toBeInTheDocument();
  expect(screen.queryByRole('link',{name:/Open reviewed institutional source/})).not.toBeInTheDocument();
 });
});
