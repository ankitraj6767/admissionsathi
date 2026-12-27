/** Windows-only dummy ACL integration. Uses an isolated OS temp directory and no database. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, lstatSync, realpathSync, rmSync, rmdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { win32 } from 'node:path';
import { createHash } from 'node:crypto';
import { verifyWindowsPrivateBackupDirectory, verifyWindowsPrivateBackupFile, writeWindowsPrivateBackup } from './windows-private-source-backup.mjs';
const setup=String.raw`
$ErrorActionPreference='Stop'
$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User
$root=$env:MCC_TEST_ROOT
function Set-DummyAcl([string]$path,[bool]$isDir,[bool]$broad) {
    if($isDir){$acl=New-Object Security.AccessControl.DirectorySecurity}else{$acl=New-Object Security.AccessControl.FileSecurity}
    $acl.SetOwner($sid);$acl.SetAccessRuleProtection($true,$false)
    $inherit=if($isDir){[Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [Security.AccessControl.InheritanceFlags]::ObjectInherit}else{[Security.AccessControl.InheritanceFlags]::None}
    $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($sid,[Security.AccessControl.FileSystemRights]::FullControl,$inherit,[Security.AccessControl.PropagationFlags]::None,[Security.AccessControl.AccessControlType]::Allow)))
    if($broad){$wide=New-Object Security.Principal.SecurityIdentifier('S-1-1-0');$acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($wide,[Security.AccessControl.FileSystemRights]::Read,$inherit,[Security.AccessControl.PropagationFlags]::None,[Security.AccessControl.AccessControlType]::Allow)))}
    Set-Acl -LiteralPath $path -AclObject $acl
}
$ok=Join-Path $root 'private-ok'; Set-DummyAcl $ok $true $false
Set-DummyAcl (Join-Path $root 'broad') $true $true
Set-DummyAcl (Join-Path $root 'wrong-owner') $true $false
Set-DummyAcl (Join-Path $ok 'broad-file.ejson') $false $true
$junction=$false
try{New-Item -ItemType Junction -Path (Join-Path $root 'junction') -Target $ok|Out-Null;$junction=$true}catch{}
$wrongOwner=$false
try{$wrong=Join-Path $root 'wrong-owner';$wa=Get-Acl -LiteralPath $wrong;$wa.SetOwner((New-Object Security.Principal.SecurityIdentifier('S-1-5-32-544')));Set-Acl -LiteralPath $wrong -AclObject $wa;if((Get-Acl -LiteralPath $wrong).GetOwner([Security.Principal.SecurityIdentifier]).Value-ne$sid.Value){$wrongOwner=$true}}catch{}
[Console]::Write(([PSCustomObject]@{junction=$junction;wrongOwner=$wrongOwner}|ConvertTo-Json -Compress))
`;
test('Windows verified ACL and exclusive dummy backup; broad, inherited, reparse and duplicate paths rejected',{skip:process.platform!=='win32'},t=>{
    const base=realpathSync.native(tmpdir());const root=mkdtempSync(win32.join(base,'admissionsathi-acl-test-'));
    const junction=win32.join(root,'junction');
    try{
        for(const name of ['private-ok','inherited','broad','wrong-owner'])mkdirSync(win32.join(root,name));
        const ok=win32.join(root,'private-ok');const broadFile=win32.join(ok,'broad-file.ejson');writeFileSync(broadFile,'{"dummy":true}');
        const system=process.env.SystemRoot;assert.ok(system);
        const exe=win32.join(system,'System32','WindowsPowerShell','v1.0','powershell.exe');
        const env={SystemRoot:system,WINDIR:system,SystemDrive:system.slice(0,2),TEMP:tmpdir(),TMP:tmpdir(),MCC_TEST_ROOT:root};
        let probe;
        try{probe=JSON.parse(execFileSync(exe,['-NoLogo','-NoProfile','-NonInteractive','-Command',setup],{env,encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']}));}
        catch{throw new Error('Could not establish disposable Windows ACL fixtures');}
        assert.equal(verifyWindowsPrivateBackupDirectory(ok),ok);
        assert.throws(()=>verifyWindowsPrivateBackupDirectory(win32.join(root,'inherited')),/Verified private Windows ACL/);
        assert.throws(()=>verifyWindowsPrivateBackupDirectory(win32.join(root,'broad')),/Verified private Windows ACL/);
        assert.throws(()=>verifyWindowsPrivateBackupFile(broadFile,ok),/Verified private Windows ACL/);
        assert.throws(()=>verifyWindowsPrivateBackupDirectory(win32.join(root,'missing')),/Verified private Windows ACL/);
        assert.throws(()=>verifyWindowsPrivateBackupDirectory(ok+'\\..\\private-ok'),/Verified private Windows ACL/);
        assert.throws(()=>verifyWindowsPrivateBackupDirectory('private-ok'),/Verified private Windows ACL/);
        if(probe.junction)assert.throws(()=>verifyWindowsPrivateBackupDirectory(junction),/Verified private Windows ACL/);else t.diagnostic('Junction fixture unavailable; no reparse assertion performed');
        if(probe.wrongOwner)assert.throws(()=>verifyWindowsPrivateBackupDirectory(win32.join(root,'wrong-owner')),/Verified private Windows ACL/);else t.diagnostic('Foreign-owner fixture unavailable under current account; actual current-SID ownership independently verified on all positive cases');
        const name='mcc-historical-source-'+'a'.repeat(64)+'-1.ejson',body='{"dummy":"acl-test"}';
        const expected=createHash('sha256').update(body).digest('hex');assert.equal(writeWindowsPrivateBackup(ok,name,body),expected);
        assert.equal(readFileSync(win32.join(ok,name),'utf8'),body);
        assert.throws(()=>writeWindowsPrivateBackup(ok,name,body));
        assert.equal(verifyWindowsPrivateBackupFile(win32.join(ok,name),ok),win32.join(ok,name));
    } finally {
        // Remove only the exact generated test directory. Remove a known junction as a link before recursion.
        if(existsSync(junction)){assert.equal(lstatSync(junction).isSymbolicLink(),true);rmdirSync(junction);}
        assert.equal(realpathSync.native(root).toLowerCase(),root.toLowerCase());
        assert.equal(win32.dirname(root).toLowerCase(),base.toLowerCase());
        assert.match(win32.basename(root),/^admissionsathi-acl-test-[A-Za-z0-9_-]+$/);
        rmSync(root,{recursive:true,force:true});
    }
});
