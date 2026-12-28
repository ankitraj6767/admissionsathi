/** Compact navigation metadata only. Exact labels/counts are checked against
 * the independently reconciled source manifests in the archive regression test.
 * Do not import the large score tables into this route. */
export const BHU_CUET_ARCHIVE_PATH='/bhu-cuet-source-archive';
export const BHU_CUET_PORTAL='https://admission.bhu.ac.in/en/cutoff/UG/2026';
const artsPath='/bhu-cuet-arts-historical-scores';
const artsHref=(round:string)=>artsPath+'?'+new URLSearchParams({round}).toString();
export const BHU_CUET_ARCHIVE_GROUPS=[
    {id:'regular',title:'Regular rounds',sources:[
        {label:'Regular Round-1',rows:3499,href:'/bhu-cuet-historical-scores'},
        {label:'Regular Round-2',rows:3459,href:'/bhu-cuet-round2-historical-scores'},
        {label:'Regular Round-3',rows:3424,href:'/bhu-cuet-round3-historical-scores'},
        {label:'Regular Round-4',rows:3407,href:'/bhu-cuet-round4-historical-scores'},
    ]},
    {id:'mopup',title:'UG MOP-UP rounds',sources:[
        {label:'UG MOP-UP Round-1',rows:1219,href:'/bhu-cuet-mopup1-historical-scores'},
        {label:'UG MOP-UP Round-2',rows:1069,href:'/bhu-cuet-mopup2-historical-scores'},
    ]},
    {id:'spot',title:'Spot rounds',sources:[
        {label:'Spot Round 1',rows:1040,href:'/bhu-cuet-spot1-historical-scores'},
        {label:'SPOT Round 2',rows:1059,href:'/bhu-cuet-spot2-historical-scores'},
    ]},
    {id:'arts',title:'Arts-specific BFA/BPA rounds',sources:[
        {label:'BFA - BPA Round 1',rows:198,href:artsHref('BFA - BPA Round 1')},
        {label:'BFA - BPA Round 2',rows:189,href:artsHref('BFA - BPA Round 2')},
        {label:'BPA-BFA MOP-UP Round 1 ',rows:23,href:artsHref('BPA-BFA MOP-UP Round 1 ')},
    ]},
] as const;
export const BHU_CUET_ARCHIVE_TOTAL=BHU_CUET_ARCHIVE_GROUPS.reduce((sum,group)=>sum+group.sources.reduce<number>((n,source)=>n+source.rows,0),0);
export const BHU_CUET_ARCHIVE_SCOPE_COUNT=BHU_CUET_ARCHIVE_GROUPS.reduce((sum,group)=>sum+group.sources.length,0);
