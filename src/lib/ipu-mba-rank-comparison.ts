export function compareIpuMbaRank(raw:string,maxRank:number,comparable:boolean,confirmed:boolean):'at-or-ahead'|'behind'|null{
    if(!confirmed||!comparable||!/^[1-9]\d{0,6}$/.test(raw)||!Number.isInteger(maxRank)||maxRank<=0)return null;
    return Number(raw)<=maxRank?'at-or-ahead':'behind';
}
