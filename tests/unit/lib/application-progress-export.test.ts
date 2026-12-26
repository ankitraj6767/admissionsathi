import {describe,it,expect} from 'vitest';
import {formatOwnerAccountExport} from '@/lib/account-export-format';
describe('owner export includes bounded progress without private IDs or arbitrary injected fields',()=>{
 it('projects only exact structured user-reported fields',()=>{
  const raw={account:{name:'Owner'},sections:{savedItems:[{entityType:'college',entityName:'College',applicationProgress:{revision:10,entries:[{programmeId:'a'.repeat(24),programmeName:'Programme',status:'applied',submittedOn:'2026-12-25',followUpOn:'2027-01-01',externalId:'SECRET'}]}}],enquiries:[],counsellingBookings:[],predictionRuns:[],loanCalculations:[],reviews:[],comparisons:[],inAppNotificationHistory:[]}};
  const result=formatOwnerAccountExport(raw);const data=JSON.parse(result.json);
  expect(data.savedItems[0].applicationProgress).toEqual([{programmeReference:'a'.repeat(24),programmeName:'Programme',userReportedStatus:'applied',reportedSubmittedOn:'2026-12-25',personalFollowUpOn:'2027-01-01'}]);
  expect(result.json).not.toContain('SECRET');expect(result.json).not.toContain('"revision"');
 });
});
