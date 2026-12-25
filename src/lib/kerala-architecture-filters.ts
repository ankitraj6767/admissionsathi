export const KERALA_ARCHITECTURE_PATH='/kerala-architecture-historical-ranks';
export const KERALA_ARCHITECTURE_PORTAL='https://cee.kerala.gov.in/keam2026/last_rank';
export const KERALA_ARCHITECTURE_CONTEXT='https://cee.kerala.gov.in/keamonline2026/noti_view/110/Upload1';
export const KERALA_ARCHITECTURE_SOURCE_PINS=[
 {phase:1,label:'First Phase Allotment',publishedOn:'2026-07-20',url:'https://cee.kerala.gov.in/keam2026/list/lastrank/lastrank_arch_p1.pdf',sourceSha256:'8edd0ae6e2e96e270c13cfc4d84414807c0978a879ec2d682504d70160171fe6',recordCount:166},
 {phase:2,label:'Second Phase Allotment (Provisional)',publishedOn:'2026-08-03',url:'https://cee.kerala.gov.in/keam2026/list/lastrank/lrank_arch_p2_provi.pdf',sourceSha256:'ac7c38c16c99da499a6427eb93b0c840f282d1906f3a34609849e21c6af4f6a4',recordCount:141}
] as const;
export const KERALA_ARCHITECTURE_CATEGORIES=['SM','EZ','MU','LA','DV','VK','BH','BX','KN','KU','SC','ST','EW'] as const;
export type KeralaArchitectureCategory=(typeof KERALA_ARCHITECTURE_CATEGORIES)[number];
export type KeralaArchitecturePhase=1|2;
export type KeralaArchitectureRow={id:string;phase:KeralaArchitecturePhase;collegeCode:string;collegeName:string;typeCode:'G'|'S';category:KeralaArchitectureCategory;rankRaw:string;page:number;tableRow:number;tableColumn:number};
export type KeralaArchitectureFilters={phase:KeralaArchitecturePhase;typeCode:'G'|'S';college:string;category:KeralaArchitectureCategory};
export const DEFAULT_KERALA_ARCHITECTURE_FILTERS:KeralaArchitectureFilters={phase:1,typeCode:'G',college:'all',category:'SM'};
export function filterKeralaArchitectureRows(rows:KeralaArchitectureRow[],f:KeralaArchitectureFilters){return rows.filter(r=>r.phase===f.phase&&r.typeCode===f.typeCode&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function keralaArchitectureColleges(rows:KeralaArchitectureRow[],phase:KeralaArchitecturePhase,typeCode:KeralaArchitectureFilters['typeCode']){return [...new Map(rows.filter(r=>r.phase===phase&&r.typeCode===typeCode).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
export type KeralaArchitecturePackedRow=[string,KeralaArchitecturePhase,string,string,'G'|'S',KeralaArchitectureCategory,string,number,number,number];
export function packKeralaArchitectureRows(rows:KeralaArchitectureRow[]):KeralaArchitecturePackedRow[]{return rows.map(r=>[r.id,r.phase,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn]);}
export function unpackKeralaArchitectureRows(rows:KeralaArchitecturePackedRow[]):KeralaArchitectureRow[]{return rows.map(([id,phase,collegeCode,collegeName,typeCode,category,rankRaw,page,tableRow,tableColumn])=>({id,phase,collegeCode,collegeName,typeCode,category,rankRaw,page,tableRow,tableColumn}));}
export function keralaArchitectureSource(phase:KeralaArchitecturePhase){return KERALA_ARCHITECTURE_SOURCE_PINS[phase-1];}
