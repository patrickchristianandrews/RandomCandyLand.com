import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root='dist';
const expected=['rowan-personal-highlights','rowan-personal-report','ellis-personal-report','rowan-personal-comprehensive','rowan-current-partner-report','rowan-prospective-partner-report','rowan-imported-partner-report','rowan-ellis-comparison'];
for(const name of expected){
 const f=path.join(root,'after-dark/report-samples','complete-'+name+'.pdf');
 const b=fs.readFileSync(f);assert(b.length>6000&&b.subarray(0,5).toString()==='%PDF-',f+' not a valid generated PDF');
 console.log('PDF verified:',f,b.length);
}
function* walk(p){for(const x of fs.readdirSync(p,{withFileTypes:true})){const f=path.join(p,x.name);if(x.isDirectory())yield* walk(f);else yield f;}}
for(const f of walk(root)){
 if(!/\.(html|js|css|svg|webmanifest)$/.test(f))continue;
 const s=fs.readFileSync(f,'utf8');
 assert(!/randomcandyland\.com|GTM-TQRDB5KL|G-66LXYNEMLJ/i.test(s),'Legacy host or tracking ID: '+f);
 if(!f.endsWith('.html'))continue;
 for(const m of s.matchAll(/(?:src|href)\s*=\s*["'](\/(?!\/)[^"'<> \t\n]+)["']/g)){
  const u=m[1].split(/[?#]/)[0];if(!u||u==='/')continue;
  const p=path.join(root,u);
  assert(fs.existsSync(p)||fs.existsSync(p+'.html')||fs.existsSync(path.join(p,'index.html')),f+' missing local resource '+u);
 }
}
console.log('Standalone link, legacy host, and eight-report checks passed.');
