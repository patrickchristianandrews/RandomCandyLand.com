import { publishSearchPages } from './search-pages.mjs';
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
// Keep the Vite entry as the source for both development and publication.
const entry = path.join(distDir, 'index.html');
let home = fs.readFileSync(entry, 'utf8');
function asset(href) {
  return fs.readFileSync(path.join(distDir, href), 'utf8');
}
home = home.replace(/<script\b[^>]*\bsrc="(\/assets\/[^"]+\.js)"[^>]*><\/script>/g,
  (_, href) => '<script type="module">' + asset(href).replace(/<\/script/gi, '<\\/script') + '</script>');
home = home.replace(/<link\b[^>]*\bhref="(\/assets\/[^"]+\.css)"[^>]*>/g,
  (_, href) => '<style>' + asset(href) + '</style>');
fs.writeFileSync(entry, home);
const missing = fs.readFileSync(path.resolve('src/not-found.html'), 'utf8');
fs.writeFileSync(path.join(distDir, '404.html'), missing);

// Apply shared presentation and the privacy-safe share control to published HTML.
// Run after generating standalone homepage/404 so those files are covered too.
function installSitePresentation(dir) {
 for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
  const file=path.join(dir,entry.name);
  if(entry.isDirectory()){installSitePresentation(file);continue;}
  if(!entry.isFile()||!entry.name.toLowerCase().endsWith('.html'))continue;
  if(path.relative(distDir,file).split(path.sep)[0]==='liquid-cast')continue; // independent iPhone app
  let html=fs.readFileSync(file,'utf8');
  const route = path.relative(distDir,file).split(path.sep)[0].replace(/\.html$/i,'');
  html=html.replace(/<html\b/i,'<html data-candyland-edition="'+route+'"');
  const headEnd=html.search(/<\/head\s*>/i);
  if(headEnd<0)throw Error('Cannot add Candy Land theme to HTML without head: '+file);
  html=html.slice(0,headEnd)+'<link rel="stylesheet" href="/candyland-edition.css?v=1">'+html.slice(headEnd);
  if(!html.includes('/share-page.css?v=sitewide-2')) {
   const position=html.search(/<\/head\s*>/i);
   if(position<0)throw Error('Cannot add sharing to HTML without head: '+file);
   html=html.slice(0,position)+'<link rel="stylesheet" href="/share-page.css?v=sitewide-2">'+html.slice(position);
  }
  if(!html.includes('/share-page.js?v=sitewide-2')) {
   const position=html.search(/<\/body\s*>/i);
   if(position<0)throw Error('Cannot add sharing to HTML without body: '+file);
   html=html.slice(0,position)+'<script src="/share-page.js?v=sitewide-2" defer></script>'+html.slice(position);
  }
  html=html.replace(/<\/body\s*>/i,'<script src="/mascot-visits.js" defer></script>$&');
  fs.writeFileSync(file,html,'utf8');
 }
}
installSitePresentation(distDir);
console.log('Installed Share Page on every published Candy Land HTML page.');

console.log('Built the directory homepage and the page-not-found response.');

publishSearchPages(distDir);

await import('./check-search-pages.mjs');

await import('./build-liquid-cast-ios.mjs');
