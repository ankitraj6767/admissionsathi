// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {render,screen} from '@testing-library/react';
import raw from '../../../data/verified/ranked-programme-fee-references-r61.json';
import additional from '../../../data/verified/ranked-programme-fee-references-r64.json';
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

const additionalProfile=(id:string)=>{const i=additional.institutions.find(g=>g.identity.sourceId===id)!.identity;return {_id:'profile',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:`Reviewed identity (${i.sourceId}): ${i.rankingSource}.`};};
describe('additional references display exact fee basis and abstentions',()=>{
 it('CU Punjab B.E. semester fees and source cycle without a guessed scholarship',()=>{
  render(<RankedProgrammeFeeReview college={additionalProfile('IR-E-U-0747')} activeProgrammeCount={0} view="fees"/>);
  expect(screen.getByText('₹1,65,000')).toBeVisible();expect(screen.getByText('₹1,25,000')).toBeVisible();expect(screen.getAllByText(/2027–28 · Announced academic schedule/)).toHaveLength(2);expect(screen.queryByText('₹1,53,000')).toBeNull();
 });
 it('M.Des distinguishes category exemption, tentative mess and separate prior application fees',()=>{
  const college=additionalProfile('IR-E-U-0207');const {rerender}=render(<RankedProgrammeFeeReview college={college} activeProgrammeCount={0} view="fees"/>);
  expect(screen.getByText('₹0')).toBeVisible();expect(screen.getByText(/Per semester · SC\/ST/)).toBeVisible();expect(screen.getByText('Mess fee (tentative)')).toBeVisible();expect(screen.queryByText(/application processing fee:/)).toBeNull();
  rerender(<RankedProgrammeFeeReview college={college} activeProgrammeCount={0} view="admissions"/>);expect(screen.getByText(/INR 1,000.*INR 500/)).toBeVisible();expect(screen.getByText(/Historical reference/)).toBeVisible();expect(screen.queryByText('₹35,000')).toBeNull();
 });
 it('AIIMS Raipur one-time reporting total is historical and never a living cost',()=>{
  render(<RankedProgrammeFeeReview college={additionalProfile('IR-D-U-0690')} activeProgrammeCount={0} view="fees"/>);
  expect(screen.getByText('₹5,856')).toBeVisible();expect(screen.getAllByText(/Printed subtotal\/total — already includes listed charges/)).toHaveLength(3);expect(screen.getAllByText(/Refundable as stated/)).toHaveLength(2);expect(screen.queryByText('₹4,000')).toBeNull();expect(screen.getByText(/2026 MBBS Round 2 · Prior intake/)).toBeVisible();
 });
 it('Osmania evening programme-specific historical fee stays separate from 2026 almanac',()=>{
  const college=additionalProfile('IR-O-U-0027');const {rerender}=render(<RankedProgrammeFeeReview college={college} activeProgrammeCount={0} view="fees"/>);
  expect(screen.getByText('₹63,000')).toBeVisible();expect(screen.getByText('₹73,000')).toBeVisible();expect(screen.getByText('₹38,000')).toBeVisible();expect(screen.getAllByText(/2025–26 · Prior intake/)).toHaveLength(2);rerender(<RankedProgrammeFeeReview college={college} activeProgrammeCount={null} view="fees"/>);expect(screen.queryByText('₹73,000')).toBeNull();
 });
});
