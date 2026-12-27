export const COMEDK_ARCH_PATH='/comedk-architecture-historical-ranks';
export const COMEDK_ARCH_PORTAL='https://www.comedk.org/counselling-document-2026';
export const COMEDK_ARCH_NOTICE='https://comedk.org/uploads/NOTIFICATION-ARCHITECTURE-2026-COUNSELLING-PROCESS-NOTIFIED-ON-22-JUNE-2026%20final.pdf';
export const COMEDK_ARCH_SOURCES={
 1:'https://comedk.org/uploads/Architecture-Cut_off_Ranks_after_Round-1_Allotment_Notified_on_12.08.2026.pdf',
 2:'https://comedk.org/uploads/Architecture-Cut-off-Ranks-After-Round-2-Allotment_Notified-on-20.08.2026.pdf',
 3:'https://www.comedk.org/uploads/Architecture-Cut-off-Ranks-After-Round-3%20-Allotment.%20Notified-on%20-02.09.2026.pdf',
 4:'https://www.comedk.org/uploads/Architecture-Cut-off-Ranks-After-Round-4-Allotment-Notified-on-09.09.2026.pdf',
} as const;
export const ARCH_BRANCHES=['AT','BD','BI','BP'] as const;
export type ArchBranch=typeof ARCH_BRANCHES[number];
export const ARCH_BRANCH_LABELS:Record<ArchBranch,string>={AT:'Bachelor of Architecture (B.Arch)',BD:'Bachelor of Design',BI:'Bachelor of Design (Interior Design)',BP:'Bachelor of Planning'};
export const ARCH_VIEWS=['r1-gm','r1-kkr','r2-kkr','r3-gm','r4-gm'] as const;
export type ArchView=typeof ARCH_VIEWS[number];
export type ArchRound=keyof typeof COMEDK_ARCH_SOURCES;
export type ArchCategory='GM'|'KKR';
export const ARCH_VIEW_SCOPE:Record<ArchView,{round:ArchRound;category:ArchCategory;label:string}>={'r1-gm':{round:1,category:'GM',label:'Round 1 · GM'},'r1-kkr':{round:1,category:'KKR',label:'Round 1 · KKR'},'r2-kkr':{round:2,category:'KKR',label:'Round 2 · KKR'},'r3-gm':{round:3,category:'GM',label:'Round 3 · GM'},'r4-gm':{round:4,category:'GM',label:'Round 4 · GM'}};
export type ArchScope={view:ArchView;branch:ArchBranch};
export type ArchCell={rank:number|null;page:number;row:number;column:number};
export type ArchRow={collegeCode:string;college:string;current:ArchCell;prior:ArchCell|null};
export function archRankList(branch:ArchBranch){return branch==='BP'?'B.Plan separate COMEDK counselling rank list · JEE 2026 Paper 2B':'B.Arch/B.Design COMEDK counselling rank list · eligible NATA 2025/2026 or JEE 2026 Paper 2A';}
export function parseArchScope(q:Record<string,string|string[]|undefined>):ArchScope|null{
 if(Object.keys(q).length===0)return {view:'r1-gm',branch:'AT'};
 if(Object.keys(q).length!==2||typeof q.view!=='string'||typeof q.branch!=='string'||!ARCH_VIEWS.includes(q.view as ArchView)||!ARCH_BRANCHES.includes(q.branch as ArchBranch))return null;
 return {view:q.view as ArchView,branch:q.branch as ArchBranch};
}
export function archScopeHref(s:ArchScope){return COMEDK_ARCH_PATH+'?view='+s.view+'&branch='+s.branch;}
export function parseArchRank(raw:string):number|null{
 const s=raw.trim();return raw.length<=64&&/^[1-9]\d{0,7}$/.test(s)?Number(s):null;
}
export function archRankComparison(cell:ArchCell,rank:number|null,confirmed:boolean){
 if(cell.rank===null)return 'not-reported';
 if(rank===null||!Number.isSafeInteger(rank)||rank<1||!confirmed)return 'uncompared';
 return rank<cell.rank?'lower':rank>cell.rank?'higher':'equal';
}
