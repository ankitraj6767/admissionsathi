import 'server-only';
import {createHash} from 'node:crypto';
import data from '../../data/verified/nata-2025-2026-qualification-policy.json';
export const NATA_EVIDENCE_HASH='f10e03c9ea07bee4fa64a57be780afa58c16cea41e3659c060697380e930dd7f';
if(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')!==NATA_EVIDENCE_HASH)throw new Error('NATA source evidence changed');
const old=data.source2025,latest=data.source2026;
if(old.partAMax!==80||old.partBMax!==120||old.totalMax!==200||old.partAMin!==20||old.partBMin!==30||old.totalMin!==70||latest.version!=='V2.0'||latest.releasedOn!=='2026-04-10'||latest.rawMinimum!==null||latest.phase1Percentile!==true||latest.phase2Percentile!==false||latest.phase1MaxAttempts!==2||latest.phase2MaxAttempts!==1||latest.carryoverTable.length!==4||latest.carryoverTable.flat().filter(v=>v===null).length!==2)throw new Error('NATA exact source policy mismatch');
export const NATA_EVIDENCE=data;
export const NATA_2025_THRESHOLDS={partAMax:old.partAMax,partBMax:old.partBMax,totalMax:old.totalMax,partAMin:old.partAMin,partBMin:old.partBMin,totalMin:old.totalMin};
