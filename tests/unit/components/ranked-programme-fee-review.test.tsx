// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {render,screen} from '@testing-library/react';
import raw from '../../../data/verified/ranked-programme-fee-references-r61.json';
import {RankedProgrammeFeeReview} from '@/components/colleges/ranked-programme-fee-review';
const profile=(id:string)=>{const i=raw.institutions.find(g=>g.identity.sourceId===id)!.identity;return {_id:'profile',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:`Reviewed identity (${i.sourceId}): ${i.rankingSource}.`};};
describe('programme fee reference panel separation',()=>{
 it('shows 2027–29 GIM academic rows and visibly overlapping aggregates (no application fee)',()=>{
  render(<RankedProgrammeFeeReview college={profile('IR-M-S-87')} activeProgrammeCount={0} view="fees"/>);
  expect(screen.getAllByText(/2027–29 · Announced academic schedule/)).toHaveLength(4);
  expect(screen.getAllByText(/Printed subtotal\/total — already includes listed charges/)).toHaveLength(4);
  expect(screen.queryByText(/Application\/registration fee only/)).toBeNull();
 });
 it('Rohtak current admissions show application fee only, not prior tuition',()=>{
  render(<RankedProgrammeFeeReview college={profile('IR-M-S-8895')} activeProgrammeCount={0} view="admissions"/>);
  expect(screen.getByText(/Admission cycle: 2027–29/)).toBeVisible();expect(screen.getByText(/Application\/registration fee only/)).toBeVisible();
  expect(screen.getByText('₹3,095')).toBeVisible();expect(screen.queryByText(/Total charges/)).toBeNull();
 });
 it('Shillong withheld source link without currency amount; missing read abstains',()=>{
  const c=profile('IR-M-S-8937'),{rerender}=render(<RankedProgrammeFeeReview college={c} activeProgrammeCount={0} view="fees"/>);
  expect(screen.getByText(/Currency not explicitly shown/)).toBeVisible();expect(screen.getByRole('link',{name:/Official historical fee reference/})).toHaveAttribute('href','https://www.iimshillong.ac.in/finances/');
  expect(screen.queryByText(/₹/)).toBeNull();rerender(<RankedProgrammeFeeReview college={c} activeProgrammeCount={null} view="fees"/>);expect(screen.queryByText(/Official programme fee references/)).toBeNull();
 });
});
