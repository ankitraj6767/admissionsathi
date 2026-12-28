/** Selected historical NBEMS qualification notice tables. No rank conversion or score forecasts. */
const base='https://natboard.edu.in/viewNotice.php?NBE=';
export const NEET_PG_POLICY_ARCHIVE_PATH='/neet-pg-qualification-policy-archive';
export const NEET_PG_2021_CORRECTION=base+'UkFFUnZMYnBRd1FzMmNhL3cyNmRzdz09#page=1';
type PolicyRow={category:string;percentile:number;score:number|null};
type Notice={id:string;year:number;date:string;stage:string;source:string;rows:readonly PolicyRow[]};
export const NEET_PG_POLICY_ARCHIVE=[
 {id:'2021-initial',year:2021,date:'2021-09-28',stage:'Initial result notice',source:base+'ZXVTcGErMGZDeWlxMkx2YUhNUlJqZz09#page=1',rows:[
  {category:'General Category (UR/EWS)',percentile:50,score:302},
  {category:'SC/ST/OBC (including PWD of SC/ST/OBC)',percentile:40,score:265},
  {category:'UR-PWD',percentile:45,score:283},
 ]},
 {id:'2022-initial',year:2022,date:'2022-06-01',stage:'Initial result notice',source:base+'cFBlcUlESVc1eUlMcmpQdWdvZko5dz09#page=3',rows:[
  {category:'General / EWS',percentile:50,score:275},
  {category:'SC / ST/ OBC (including PWD of SC/ST/OBC)',percentile:40,score:245},
  {category:'UR PWD',percentile:45,score:260},
 ]},
 {id:'2022-october',year:2022,date:'2022-10-20',stage:'Revised qualifying percentile notice',source:base+'em1oQzJ1OEFTN0xqdlZBWmVyWXZuUT09#page=2',rows:[
  {category:'General Category (UR/EWS)',percentile:25,score:201},
  {category:'UR-PwD',percentile:20,score:186},
  {category:'SC/ST/OBC (Including PwD of SC/ST/OBC)',percentile:15,score:169},
 ]},
 {id:'2023-initial',year:2023,date:'2023-03-14',stage:'Initial result notice',source:'https://www.natboard.edu.in/viewNotice.php?NBE=YmRuUDlBL1hFVDUyWUtxNWZRc0NPQT09#page=1',rows:[
  {category:'General / EWS',percentile:50,score:291},
  {category:'General-PwBD',percentile:45,score:274},
  {category:'SC/ST/ OBC (Including PwBD of SC/ST/OBC)',percentile:40,score:257},
 ]},
 {id:'2024-january-revision',year:2024,date:'2025-01-06',stage:'January 2025 revised qualifying percentile notice',source:base+'MjA4dHFqZWtTaEZHRGhTQ3BsYjJwQT09#page=1',rows:[
  {category:'General/EWS',percentile:15,score:null},
  {category:'UR-PwBD',percentile:10,score:null},
  {category:'SC/ST/OBC (Including PwBD of SC/ST/OBC)',percentile:10,score:null},
 ]},
 {id:'2024-february-revision',year:2024,date:'2025-02-25',stage:'February 2025 revised qualifying percentile notice',source:base+'enRZZ2h6a3NUWHJkZFhTemJXQ1ZYZz09#page=1',rows:[
  {category:'General/EWS',percentile:5,score:null},
  {category:'UR-PwBD',percentile:5,score:null},
  {category:'SC/ST/OBC (Including PwBD of SC/ST/OBC)',percentile:5,score:null},
 ]},
] as const satisfies readonly Notice[];
export function queryNeetPgPolicyArchive(raw:unknown){
 const id=raw===undefined?'2021-initial':raw;
 return typeof id==='string'?NEET_PG_POLICY_ARCHIVE.find(n=>n.id===id)??null:null;
}
