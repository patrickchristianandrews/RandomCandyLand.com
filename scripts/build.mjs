import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const out='dist';
fs.rmSync(out,{recursive:true,force:true});
fs.cpSync('public',out,{recursive:true});
function* walk(p){for(const x of fs.readdirSync(p,{withFileTypes:true})){const f=path.join(p,x.name);if(x.isDirectory())yield* walk(f);else yield f;}}
for(const f of walk(out)){
 if(!/\.(html|js|css|svg)$/i.test(f))continue;
 let s=fs.readFileSync(f,'utf8');
 if(f.endsWith('.html')){
  s=s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,m=>/googletagmanager|\/analytics\.js|GTM-TQRDB5KL|G-66LXYNEMLJ/i.test(m)?'':m)
   .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi,m=>/googletagmanager/i.test(m)?'':m)
   .replace(/\/app-manifests\/(?:after-dark|clue-compass)\.webmanifest/g,'/manifest.webmanifest')
   .replace(/href="\/"(?=>Leave(?: site)?<\/a>)/g,'href="/exit/"')
   .replace(/\/icon\.svg(?:\?[^"']*)?/g,'/tool-icons/unwrapped.svg')
   .replace(/Return to RandomCandyLand/g,'Return to Unwrapped')
   .replace(/← The Other Drawer/g,'← Unwrapped');
 }
 if(f.endsWith('report-qr.js'))s=s.replace(/const png='[^']+';/,"const png='iVBORw0KGgoAAAANSUhEUgAAAUoAAAFKAQAAAABTUiuoAAACC0lEQVR4nO2bS6rjMBBFT7UFGSrQC8hS5K1lSW8H9lLeAhqsYUDm9kByPo83iLtx4qarBgKJM7hQlFQf28STNv54lgRHHXXUUUcd3RK1ZgHrmc3sCJCX435zAY6uQZMkaQINOUCaAOgkSXpEtxHg6Bo0txCyPko6LxFlZuE1Ahx9wsKXvUbrikFX7DUCHP1rNE2g4Y0CHP3WltiKAjJYmo4GsWDpA+5r57drdbSho9mSCdIJcgCYa0r4CgGOPmM1tm4hJPJsy9ljV+rtWh2l5uhp6loGL5W6kFSQpk41vx/ertXRKzob46nAeKQt5ADj6eI34W7QGlsaorTUxC3AIBYAj639oM1bmjrd+Sgt16GG2AD31s7Q0Q71BWv7fKjxZv2LBDj6HFofqngxRgu1MLae2YDZ363doDWDbw7JBxnxlwlA5K4w9p1sSwGO/kG9lY8m4oTIAUsfR4x4MerZPrQ6usRWLMHA0F1DNwdIwxzcW/tCl5xQMjvOpvOp1JkX0Mn6zQU4ugK9zY5JKrTEMIdv0G0EOLoGvc2Oz3aQ1XSwVsevEeDoGjRfP7+42ljb77O1SddutDp6s3gx6tgk6uE63KHW/w39Oum39BkQ+WcRzIHxVIKlYTsBjq7uEy7vVqd669UsI5blQfM+4T5Q7r9Bu95/6TrzGpate2sHqPlfC4466qijjv5D6G9TXBpQhzbgmAAAAABJRU5ErkJggg==';");
 s=s.replace(/https?:\/\/(?:www\.)?randomcandyland\.com\/after-dark\/?/gi,'https://theunwrapping.com/')
 .replace(/https?:\/\/(?:www\.)?randomcandyland\.com\/?/gi,'https://theunwrapping.com/')
 .replace(/FROM RANDOM CANDY LAND/g,'THEUNWRAPPING.COM')
 .replace(/Unwrapped on Random Candy Land/gi,'Unwrapped at theunwrapping.com')
 .replace(/Random Candy Land|RandomCandyLand/gi,'Unwrapped')
 .replace(/\/after-dark\/#/g,'/#');
 fs.writeFileSync(f,s);
}
const icon=path.join(out,'tool-icons/unwrapped.svg');
for(const size of [192,512,180]){
 const name=size===180?'apple-touch-icon.png':'icon-'+size+'.png';
 await sharp(icon).resize(size,size).png().toFile(path.join(out,name));
}
fs.copyFileSync(path.join(out,'after-dark/index.html'),path.join(out,'index.html'));
fs.mkdirSync(path.join(out,'exit'),{recursive:true});
fs.writeFileSync(path.join(out,'exit/index.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Exit</title><main><h1>You have left Unwrapped.</h1><p>You may close this tab.</p></main></html>');
fs.writeFileSync(path.join(out,'404.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><title>Not found</title><h1>Page not found</h1><a href="/">Return to Unwrapped</a></html>');
fs.writeFileSync(path.join(out,'robots.txt'),'User-agent: *\nAllow: /\n');
console.log('Standalone static assets prepared; report generation is the next required build step.');
