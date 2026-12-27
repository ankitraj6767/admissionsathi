import { expect,it } from 'vitest';
import { mccHistoricalPageSummary as summarize } from '@/lib/mcc-historical-page-summary';

it('partitions every displayed status, with completeness only for the entire authoritative filter result',()=>{
 expect(summarize(['at-or-better','beyond','invalid'],{total:3,page:1,pageCount:1,search:''})).toEqual({displayed:3,atOrBetter:1,beyond:1,notComparable:1,complete:true});
 expect(summarize(['at-or-better'],{total:25,page:2,pageCount:2,search:''})).toEqual({displayed:1,atOrBetter:1,beyond:0,notComparable:0,complete:false});
});
it('fails closed when metadata/length is incomplete or contradictory',()=>{
 for(const info of [{total:24,page:1,pageCount:1},{total:1,page:1,pageCount:2},{total:25,page:1,pageCount:2},{total:25,page:3,pageCount:2},{total:1.1,page:1,pageCount:1},{total:0,page:1,pageCount:1}])
    expect(summarize(['at-or-better'],{...info,search:''})).toBeNull();
});
