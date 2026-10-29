// Read-only handoff checks. Does not print matched secret values or change Git.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const git = (...args) => execFileSync('git', args, {cwd:root, maxBuffer:64*1024*1024});
const lines = data => data.toString().trim().split('\n').filter(Boolean);
const findings = [], allowed = [];
const signatures = [
  ['private-key', /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g],
  ['github-token', /(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,})/g],
  ['aws-access-key', /(?:AKIA|ASIA)[A-Z0-9]{16}/g],
  ['api-token', /\bsk-[A-Za-z0-9_-]{20,}/g],
  ['telegram-token', /\b\d{8,12}:[A-Za-z0-9_-]{30,}/g],
];
function scan(label, data) {
  if(data.subarray(0,4096).includes(0))return; // compiled/model/image binaries
  const text=data.toString('utf8');
  for(const [rule,regex] of signatures){
    regex.lastIndex=0;
    for(const match of text.matchAll(regex)) findings.push({file:label,rule,line:text.slice(0,match.index).split('\n').length});
  }
  const assignment=/\b((?:WIFI_SSID|WIFI_PASSWORD|MQTT_PASSWORD|MQTT_USER(?:NAME)?|[A-Za-z_]*(?:password|passwd|api_key|apikey|access_token|secret_key|bot_token)))\s*[=:]\s*(["'])([^"'\r\n]*)\2/gi;
  for(const match of text.matchAll(assignment)) {
    const value=match[3], row={file:label,rule:'credential-assignment',name:match[1],line:text.slice(0,match.index).split('\n').length};
    if(value === '' || value === 'Wokwi-GUEST' || /^(?:YOUR[_ -]|your[_ -]|<|example|placeholder)/.test(value)) allowed.push({...row,reason:'empty, public Wokwi SSID or explicit placeholder'});
    else findings.push(row);
  }
}
const candidates=[...new Set(git('ls-files','-z','--cached','--others','--exclude-standard').toString().split('\0').filter(Boolean))];
const inventory=candidates.map(file=>({file,bytes:fs.statSync(path.join(root,file)).size}));
for(const {file} of inventory) {
  if(/(?:^|\/)(?:\.env(?:\..*)?|id_rsa|id_ed25519|.*_cred\.json|credentials\.json)$|\.(?:pem|p12|pfx|key)$/i.test(file) && !/\.example$/.test(file)) findings.push({file,rule:'sensitive-filename'});
  scan(file,fs.readFileSync(path.join(root,file)));
}
const commits=lines(git('rev-list','--all'));
const scannedBlobs=new Set();
for(const commit of commits) {
  const tree=git('ls-tree','-r','-z',commit).toString().split('\0').filter(Boolean);
  for(const entry of tree) {
    const [meta,file]=entry.split('\t'),sha=meta.split(' ')[2];
    if(scannedBlobs.has(sha))continue;
    scannedBlobs.add(sha);
    scan(`history:${commit.slice(0,12)}:${file}`,git('cat-file','blob',sha));
    if(/(?:^|\/)(?:\.env(?:\..*)?|id_rsa|id_ed25519|.*_cred\.json|credentials\.json)$|\.(?:pem|p12|pfx|key)$/i.test(file) && !/\.example$/.test(file))findings.push({file:`history:${commit.slice(0,12)}:${file}`,rule:'sensitive-filename'});
  }
}
const largeFiles=inventory.filter(f=>f.bytes>=10*1024*1024);
const forbidden=inventory.filter(f=>/(?:^|\/)(?:node_modules|dist|\.pio|\.asset-tools)\//.test(f.file));
const result={at:new Date().toISOString(),scope:'tracked + non-ignored untracked files; all reachable Git history',candidateCount:candidates.length,reachableCommits:commits.length,uniqueHistoryBlobs:scannedBlobs.size,findings,allowedPublicOrPlaceholderAssignments:allowed,largeFiles,over100MiB:inventory.filter(f=>f.bytes>=100*1024*1024),forbidden,limitations:'Pattern scan is not a proof that no secret exists. It does not inspect ignored dependency caches or unreachable Git objects.'};
if(!process.argv.includes('--check-only')) fs.writeFileSync(path.join(root,'web/qa/handoff/secret-size-audit.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({candidateCount:result.candidateCount,reachableCommits:result.reachableCommits,uniqueHistoryBlobs:result.uniqueHistoryBlobs,findings,largeFiles,forbidden,over100MiB:result.over100MiB},null,2));
if(findings.length||forbidden.length||result.over100MiB.length)process.exitCode=1;
