import type {UgcRegistryRecord} from '../ugc-registry-data';
import type {UgcIntakeCandidate,UgcSourceBlocker} from './ugc-intake-policy.mjs';
export type UgcIntakeHandoff={
    schemaVersion:1;readOnly:true;
    source:{kind:UgcRegistryRecord['kind'];sourceId:string;sourceRow:string;name:string;address:string;state:string;tableDesignation:string;sourceUrl:string;retrievedOn:string;institutionType:string};
    sourceRowsSha256:string;
    sourcePolicy:{state:'preliminary_source_candidate'|'source_only';blocker:UgcSourceBlocker|'unknown_source_policy'|null;candidate:{city:string;pin:string;addressAtom:string;cityEvidenceSource:string;cityEvidenceFile:string;ownership:string;website:string|null;sourceNote:string}|null};
    sourceDigest:string;
};
export function buildUgcIntakeHandoff(review:{row:Readonly<UgcRegistryRecord>;candidate:UgcIntakeCandidate|null;sourceBlocker:UgcSourceBlocker|'unknown_source_policy'|null},manifest:{retrievedOn:string;sources:{collegeTable:string;universityTableEndpoint:string};sourceRowsSha256:{colleges:string;universities:string}}):UgcIntakeHandoff;
