import {describe,it,expect} from 'vitest';
import {formatOwnerAccountExport} from '@/lib/account-export-format';
describe('owner-only structured evidence request export',()=>{
 it('exports only typed scope/topic and public programme reference; omits private or malformed fields',()=>{
  const raw={account:{name:'Owner'},sections:{savedItems:[{entityType:'college',entityName:'College',evidenceRequests:{revision:7,entries:[{scope:'college',topic:'fees',programmeId:null,programmeName:null,contact:'SECRET'},{scope:'programme',topic:'cutoff',programmeId:'a'.repeat(24),programmeName:'Programme',owner:'SECRET'},{scope:'programme',topic:'bad',programmeId:'wrong'}]}}],enquiries:[],counsellingBookings:[],predictionRuns:[],loanCalculations:[],reviews:[],comparisons:[],inAppNotificationHistory:[]}};
  const output=formatOwnerAccountExport(raw);const result=JSON.parse(output.json);
  expect(result.savedItems[0].evidenceRequests).toEqual([{scope:'college',topic:'fees'},{scope:'programme',topic:'cutoff',programmeReference:'a'.repeat(24),programmeName:'Programme'}]);
  expect(output.json).not.toContain('SECRET');expect(output.json).not.toContain('"revision"');
 });
});
