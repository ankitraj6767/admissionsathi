/** Windows-only DACL guard. Uses a fixed local PowerShell script and literal-path environment inputs. */
import { execFileSync } from 'node:child_process';
import { lstatSync, realpathSync, openSync, closeSync, fstatSync, fsyncSync, writeFileSync, readFileSync } from 'node:fs';
import { win32 } from 'node:path';
import { createHash } from 'node:crypto';

const aclScript = String.raw`
$ErrorActionPreference = 'Stop'
try {
    $path = $env:MCC_PRIVATE_ACL_PATH
    $kind = $env:MCC_PRIVATE_ACL_KIND
    if ($kind -notin @('directory','file')) { throw 'kind' }
    $item = Get-Item -LiteralPath $path -Force
    if (($item.PSIsContainer -ne ($kind -eq 'directory')) -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'type' }
    $drive = New-Object IO.DriveInfo ([IO.Path]::GetPathRoot($item.FullName))
    if (($drive.DriveType -ne [IO.DriveType]::Fixed) -or ($drive.DriveFormat -ne 'NTFS')) { throw 'filesystem' }
    $current = $item.FullName
    while ($current) {
        $part = Get-Item -LiteralPath $current -Force
        if ($part.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'reparse' }
        $parent = [IO.Directory]::GetParent($current)
        if ($null -eq $parent) { break }
        $current = $parent.FullName
    }
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
    if ($null -eq $sid) { throw 'identity' }
    $acl = Get-Acl -LiteralPath $item.FullName
    if (($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne $sid.Value) -or (-not $acl.AreAccessRulesCanonical)) { throw 'owner/canonical' }
    $rules = @($acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier]))
    if ($rules.Count -ne 1) { throw 'unexpected ACE' }
    $rule = $rules[0]
    if (($rule.IdentityReference.Value -ne $sid.Value) -or ($rule.AccessControlType -ne [Security.AccessControl.AccessControlType]::Allow) -or ($rule.FileSystemRights -ne [Security.AccessControl.FileSystemRights]::FullControl) -or ($rule.PropagationFlags -ne [Security.AccessControl.PropagationFlags]::None)) { throw 'ACE' }
    if ($kind -eq 'directory') {
        $inherit = [Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [Security.AccessControl.InheritanceFlags]::ObjectInherit
        if ((-not $acl.AreAccessRulesProtected) -or $rule.IsInherited -or ($rule.InheritanceFlags -ne $inherit)) { throw 'directory inheritance' }
    } else {
        if ($acl.AreAccessRulesProtected -or (-not $rule.IsInherited) -or ($rule.InheritanceFlags -ne [Security.AccessControl.InheritanceFlags]::None)) { throw 'file inheritance' }
    }
    [Console]::Write('ACL_OK')
} catch { [Console]::Error.Write('Private ACL validation failed'); exit 1 }
`;

const fail = () => { throw new Error('Verified private Windows ACL backup required'); };
const samePath=(a,b)=>a.toLowerCase()===b.toLowerCase();
function localPath(path) {
    if(process.platform!=='win32'||typeof path!=='string'||!/^[a-z]:\\/i.test(path)||path.slice(2).includes(':')||/[\u0000-\u001f]/.test(path))fail();
    const normalized=win32.resolve(path);
    // Refuse namespace tricks, relative/UNC/device forms, aliasing and ambiguous dotted/trailing segments.
    if(!samePath(normalized,path)||path.split('\\').slice(1).some(part=>part.endsWith('.')||part.endsWith(' ')))fail();
    let real;try{real=realpathSync.native(normalized);}catch{fail();}
    if(!samePath(real,normalized))fail();
    return normalized;
}
function powershellAcl(path,kind) {
    let output;
    try {
        const root=process.env.SystemRoot;
        if(!root||!/^[a-z]:\\/i.test(root)||root.slice(2).includes(':'))fail();
        const exe=win32.join(root,'System32','WindowsPowerShell','v1.0','powershell.exe');
        const exeStat=lstatSync(exe);
        if(!exeStat.isFile()||exeStat.isSymbolicLink())fail();
        // Do not pass MONGODB_URI or any unrelated environment content to the ACL verifier.
        const env={SystemRoot:root,WINDIR:root,SystemDrive:root.slice(0,2),TEMP:process.env.TEMP||root,TMP:process.env.TMP||root,
            MCC_PRIVATE_ACL_PATH:path,MCC_PRIVATE_ACL_KIND:kind};
        output=execFileSync(exe,['-NoLogo','-NoProfile','-NonInteractive','-Command',aclScript],{env,encoding:'utf8',windowsHide:true,timeout:15000,maxBuffer:8192,stdio:['ignore','pipe','pipe']});
    } catch {fail();}
    if(output.trim()!=='ACL_OK')fail();
}
export function verifyWindowsPrivateBackupDirectory(directory) {
    const path=localPath(directory), st=lstatSync(path);
    if(!st.isDirectory()||st.isSymbolicLink())fail();
    powershellAcl(path,'directory');
    return path;
}
export function verifyWindowsPrivateBackupFile(path,directory,fd) {
    const parent=verifyWindowsPrivateBackupDirectory(directory);
    const candidate=localPath(path), st=lstatSync(candidate,{bigint:true});
    if(!samePath(win32.dirname(candidate),parent)||!st.isFile()||st.isSymbolicLink()||st.nlink!==1n)fail();
    if(fd!==undefined) {
        const open=fstatSync(fd,{bigint:true});
        if(!open.isFile()||open.nlink!==1n||open.dev!==st.dev||open.ino!==st.ino||open.ino===0n)fail();
    }
    powershellAcl(candidate,'file');
    return candidate;
}
export function writeWindowsPrivateBackup(directory,filename,body) {
    const verified=verifyWindowsPrivateBackupDirectory(directory);
    if(typeof filename!=='string'||!/^mcc-historical-source-[0-9a-f]{64}-[0-9]+\.ejson$/.test(filename)||typeof body!=='string')fail();
    const path=win32.join(verified,filename), expected=createHash('sha256').update(body,'utf8').digest('hex');
    let fd;
    try {
        fd=openSync(path,'wx',0o600);
        // CREATE_NEW is exclusive. Inherited DACL, owner, file identity and parent must pass BEFORE writing bytes.
        verifyWindowsPrivateBackupFile(path,verified,fd);
        writeFileSync(fd,body,'utf8');
        fsyncSync(fd);
        verifyWindowsPrivateBackupFile(path,verified,fd);
    } finally {if(fd!==undefined)closeSync(fd);}
    verifyWindowsPrivateBackupFile(path,verified);
    if(createHash('sha256').update(readFileSync(path)).digest('hex')!==expected)fail();
    return expected;
}
