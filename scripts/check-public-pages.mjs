import fs from 'node:fs';
import vm from 'node:vm';

const required = [
  ['dist/deals/index.html', ['Candy Cart','id="hot-list"','/deals/all/?view=upcoming','id="ad-scans"','class="ad-scan-promo"','/deals/ad-scans/','deal-runner','Tidbit','Sugarfoot','id="runner-image"','@keyframes runner-bounce','scurryTo(runner,fromX,stopX']],
  ['dist/deals/ad-scans/index.html', ['Ad Scan Library','id="scan-grid"','id="search"','id="kind"','id="sort"','/deals/ad-scans.json','GTM-TQRDB5KL']],
  ['dist/deals/all/index.html', ['appendDeals()','data-feed="popular"','data-feed="upcoming"','id="catalog-list"']],
  ['dist/amazon-deal-hunter/index.html', ['Amazon Deal Hunter','data-amazon-finder','data-mode="full"','GTM-TQRDB5KL']],
  ['dist/deals/amazon-discount-finder/index.html', ['Amazon Deal Hunter 2026','data-amazon-finder','data-mode="full"','id="af-recent"','GTM-TQRDB5KL']],
  ['dist/index.html', ['id="root"', 'Random Candy Land']],
  ['dist/after-dark/index.html', ['id="ageGate"', 'id="enter"', 'letVisitorIn', 'id="toys"', 'id="toy-grid"', 'toy-library.js?v=']],
  ['dist/after-dark/report-samples/index.html', ['Create or upload a report', 'Selected report', 'private backup', 'id="methodology"', 'id="privacy"']],
  ['dist/osint-academy/index.html', ['Trace Public Sources Dictionary','sources.js','cameras.js','directory.js','GTM-TQRDB5KL']],
  ['dist/identity-lab/index.html', ['Feature retired','url=/osint-academy/']],
  ['dist/curiosity/index.html', ['id="home-feature-heading"','id="home-feature-next"','id="home-research-feed"','id="home-correlation-feed"','href="/curiosity/ideas/"','href="/curiosity/research/"','href="/curiosity/correlations/"','GTM-TQRDB5KL']],
  ['dist/curiosity/ideas/index.html', ['id="ideas-grid"','id="idea-search"','id="idea-categories"','curiosity.js?v=','GTM-TQRDB5KL']],
  ['dist/curiosity/research/index.html', ['id="research-grid"','id="freshness"','curiosity.js?v=','GTM-TQRDB5KL']],
  ['dist/curiosity/correlations/index.html', ['id="corr-first"','id="corr-second"','id="generate-corr"','id="corr-result"','correlations.js?v=','GTM-TQRDB5KL']],
];

let failures = 0;

/* The 24 Hot Deals lead, then the All 2026 Deals tab, ad scans and categories.
   The retired oversized intro banner must not be restored. */
try {
 const landing=fs.readFileSync('dist/deals/index.html','utf8');
 const adPage=fs.readFileSync('dist/deals/ad-scans/index.html','utf8');
 const hot=landing.indexOf('<section class="hot-section"');
 const allDeals=landing.indexOf('id="all-deals-jump"');
 const promo=landing.indexOf('class="ad-scan-promo"');
 const categories=landing.indexOf('<section class="cat-panel"');
 if(hot<0||allDeals<hot||promo<allDeals||categories<promo||landing.includes('<section class="hero">')||landing.includes('class="scan-strip"')||landing.includes('id="scan-list"'))throw Error('24 hot deals must lead, followed by All 2026 Deals, ad scans and categories; no large banner');
 if(!landing.includes('href="/deals/ad-scans/"'))throw Error('Ad scan promotion missing dedicated library link');
 const inline=[...adPage.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
 for(let n=0;n<inline.length;n++)new vm.Script(inline[n][1],{filename:'ad scan library script '+(n+1)});
 if(!adPage.includes("addEventListener('click'")||!adPage.includes('refresh();')||!adPage.includes('id="clear"'))throw Error('Search/filter controls are missing');
 console.log('✓ Ad-scan library search code parses; the ad promotion follows the 24 picks and All 2026 Deals tab.');
} catch(e){console.error('Holiday ad scan layout regression:',e.message);failures++;}

for(const path of ['dist/deals/index.html','dist/deals/all/index.html']){
  if(fs.existsSync(path) && fs.readFileSync(path,'utf8').includes('data-amazon-finder')){
    console.error('Amazon Deal Hunter must remain separate from the Black Friday deal pages:',path);
    failures++;
  }
}


/* Original Amazon Deal Hunter: validate safe URL construction, bounds and
   fallback without depending on a live Amazon scraper. */
try{
 const script=fs.readFileSync('dist/deals/amazon-finder.js','utf8');
 const context={window:{},document:{querySelectorAll:()=>[],querySelector:()=>null},URL,URLSearchParams};
 vm.runInNewContext(script,context,{filename:'Amazon Deal Hunter 2026'});
 const api=context.window.RandomCandyAmazonFinder;
 if(!api||typeof api.buildUrl!=='function'||typeof api.validate!=='function')throw Error('Search builder not available');
 const standard={term:'Sony headphones',country:'US',category:'electronics',min:'50',max:'90',low:'25',high:'250',sort:'price-asc-rank',prime:false};
 if(api.validate(standard))throw Error('Valid search was incorrectly rejected');
 const us=new URL(api.buildUrl(standard));
 for(const [key,value] of [['k','Sony headphones'],['i','electronics'],['pct-off','50-90'],['low-price','25'],['high-price','250'],['s','price-asc-rank']]){
  if(us.searchParams.get(key)!==value)throw Error(key+' search filter was not preserved');
 }
 if(us.hostname!=='www.amazon.com')throw Error('Incorrect Amazon marketplace');
 const uk=new URL(api.buildUrl({...standard,country:'UK',min:'70',max:'100',low:'',high:'',prime:true}));
 if(uk.hostname!=='www.amazon.co.uk'||uk.searchParams.get('pct-off')!=='70-'||uk.searchParams.has('rh'))throw Error('Marketplace or 70%+ international filters broken');
 const usPrime=new URL(api.buildUrl({...standard,prime:true}));
 if(usPrime.searchParams.get('rh')!=='p_85:2470955011')throw Error('US-only Prime filter missing');
 if(!api.validate({...standard,min:'90',max:'30'}))throw Error('Reversed discount range accepted');
 if(api.validate({...standard,term:''}))throw Error('Optional blank query should permit browsing reported deals');
 if(!api.validate({...standard,term:'x'}))throw Error('One-character query incorrectly accepted');
 if(!api.validate({...standard,low:'900',high:'50'}))throw Error('Inverted price range accepted');
 console.log('✓ Amazon Deal Hunter creates validated search URLs and preserves country, discount, price, sort and Prime options.');
}catch(error){console.error('Amazon Deal Hunter regression:',error.message);failures++;}

// A share action should never reserve a full-width strip at the top of a page.
const shareScript=fs.readFileSync('dist/share-page.js','utf8');
const shareStyles=fs.readFileSync('dist/share-page.css','utf8');
try{new vm.Script(shareScript,{filename:'site-wide sharing'});}catch(err){console.error('Broken share script:',err.message);failures++;}
if(!shareScript.includes('document.body.append(strip)') ||
   shareScript.includes("head.insertAdjacentElement('afterend',strip)") ||
   !shareStyles.includes('.rcl-share-strip{position:fixed;') ||
   shareStyles.includes('.rcl-share-strip{position:sticky;')) {
  console.error('Site share controls must float without creating a dark header strip.');failures++;
}

// Every published HTML file must carry exactly one copy of the requested
// GTM-TQRDB5KL snippet, including pages generated by build-standalone.mjs.
// The user explicitly retired these two applications. Keep only a safe,
// crawlable-to-target, noindex redirect; do not require tracking on a redirect.
const retiredRedirectTargets=new Map([
 ['dist/identity-lab/index.html','/osint-academy/'],

]);
function isValidRetiredRedirect(full,markup){
 const target=retiredRedirectTargets.get(full);
 if(!target)return false;
 const safe=markup.includes('<meta name="robots" content="noindex,follow">')&&
   markup.includes('Feature retired')&&
   markup.includes('http-equiv="refresh" content="0; url='+target+'"')&&
   markup.includes('href="'+target+'"');
 if(!safe){console.error('Retired entry must remain a safe, valid redirect:',full);failures++;}
 return true; // Broken retired redirects are still failures above.
}
// Private input pages include LM Pastel and Liquid Cast, which import personal media files and accept private URLs or receiver pairing codes. Keep these free of analytics.
const privateInputPages = new Set(['dist/404.html','dist/studio/stack-lab/index.html','dist/executive-directory/index.html','dist/lm-pastel/index.html','dist/liquid-cast/index.html','dist/liquid-cast/receiver.html','dist/after-dark/moved/index.html']);
const analyticsId = 'GTM-TQRDB5KL';
function verifyAnalytics(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    const full = dir + '/' + entry.name;
    if (entry.isDirectory()) {verifyAnalytics(full);continue;}
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const markup = fs.readFileSync(full,'utf8');
    if(isValidRetiredRedirect(full,markup))continue;
    if(privateInputPages.has(full)){
      if(/googletagmanager\.com|\/analytics\.js/i.test(markup)){
        console.error('Analytics scripts must stay off the page with private inputs:',full);
        failures++;
      }
      continue;
    }
    const ids = markup.match(/GTM-TQRDB5KL/g) || [];
    const body = markup.match(/<body\b[^>]*>/i);
    const noscript = '<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=' + analyticsId + '"';
    if (ids.length !== 2 ||
        !markup.includes("w[l].push({'gtm.start':") ||
        !markup.includes("event:'gtm.js'") ||
        !markup.includes("'https://www.googletagmanager.com/gtm.js?id='+i+dl") ||
        !markup.includes("})(window,document,'script','dataLayer','GTM-TQRDB5KL');") ||
        !body || !markup.slice(body.index + body[0].length,body.index + body[0].length + 200).includes(noscript) ||
        markup.includes("gtag('js', new Date());") ||
        markup.includes('GTM-TQ56MKVH')) {
      console.error('Broken, missing, duplicated or outdated GTM installation:',full);
      failures++;
    }
  }
}
verifyAnalytics('dist');

// Verify direct GA4 measurement is on every shipped HTML entry, including
// generated homepage and all indexable site sections.
const ga4id='G-66LXYNEMLJ';
const ga4loader='https://www.googletagmanager.com/gtag/js?id='+ga4id;
const ga4asset='/analytics.js?v=ga4-20261030-v1';
function verifyGA4(dir) {
  if (!fs.existsSync(dir)) return;
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    const full=dir+'/'+entry.name;
    if(entry.isDirectory()){verifyGA4(full);continue;}
    if(!entry.isFile()||!entry.name.endsWith('.html'))continue;
    const html=fs.readFileSync(full,'utf8');
    if(privateInputPages.has(full)||isValidRetiredRedirect(full,html))continue;
    if(html.split(ga4loader).length!==2||
       html.split(ga4asset).length!==2||
       html.indexOf(ga4loader)>html.toLowerCase().indexOf('</head>')||
       html.indexOf(ga4asset)>html.toLowerCase().indexOf('</head>')) {
      console.error('Missing or duplicate GA4 measurement on published page:',full);
      failures++;
    }
  }
}
verifyGA4('dist');
const gaFile='dist/analytics.js';
if(!fs.existsSync(gaFile)){
  console.error('The privacy-safe shared GA4 tag was not published:',gaFile);
  failures++;
}else{
  const code=fs.readFileSync(gaFile,'utf8');
  try { new vm.Script(code,{filename:gaFile}); }
  catch(err){ console.error('Broken GA4 bootstrap:',err.message);failures++; }
  for(const requirement of [ga4id,'send_page_view: false',
      'location.origin + location.pathname',"'page_view'",
      'page_location: cleanUrl','allow_ad_personalization_signals: false']){
    if(!code.includes(requirement)){
      console.error('GA4 is missing required configuration:',requirement);failures++;
    }
  }
}



const homeInstallSource = fs.readFileSync('src/pages/RandomCandyLandHome.tsx','utf8');
if(homeInstallSource.includes("title:'Unwrapped'")||homeInstallSource.includes("name:'Unwrapped'")||homeInstallSource.includes("href:'/after-dark/'")||homeInstallSource.includes("id:'discovery'")){console.error('Unwrapped must no longer be promoted as a Random Candy Land application.');failures++;}
// The complete fictional reports are produced from real quiz state during CI, not manually written prose.
for(const filename of ['complete-rowan-personal-report.pdf','complete-ellis-personal-report.pdf','complete-rowan-ellis-comparison.pdf','complete-rowan-current-partner-report.pdf','complete-rowan-prospective-partner-report.pdf']){
 const pdfPath='dist/after-dark/report-samples/'+filename;
 if(!fs.existsSync(pdfPath)){
  console.error('Missing full 69+32 fictional-person PDF:',filename);failures++;continue;
 }
 const contents=fs.readFileSync(pdfPath);
 if(contents.length<10000||contents.subarray(0,5).toString()!=='%PDF-'){
  console.error('Invalid complete-fictional-report PDF:',filename);failures++;
 }
}
const evidenceFile='dist/after-dark/report-samples/fictional-browser-journey-evidence.json';
if(!fs.existsSync(evidenceFile)){
 console.error('Missing browser evidence for two quiz backups, imports, partner uploads and merged report');failures++;
}else{
 const evidence=JSON.parse(fs.readFileSync(evidenceFile,'utf8'));
 if(evidence.journeys?.length!==2||evidence.journeys.some(x=>
   x.complete?.[0]!==69||x.complete?.[1]!==32||
   !x.import?.invalidImportRejected||!x.import?.partnerPDFSafe||
   !x.safeSelectiveShare||x.safeSelectiveShare.privateAnswersIncluded||
   x.safeSelectiveShare.toysIncluded)||
  !evidence.comparison?.combined||!evidence.comparison?.privacyReviewed||
  (evidence.comparison?.pdfBytes||0)<6000){
   console.error('Actual browser import/compare/PDF evidence failed validation');failures++;
 }
}
const fictionalAuditPath='dist/after-dark/report-samples/fictional-full-quiz-audit.json';
if(!fs.existsSync(fictionalAuditPath)){
 console.error('Full 101-question fictional audit is missing');failures++;
}else{
 const audits=JSON.parse(fs.readFileSync(fictionalAuditPath,'utf8')).reports||[];
 if(audits.length!==2||audits.some(x=>x.direct!==69||x.psych!==32||x.themes<5||x.subConnections<5||x.chosenInterests<2)){
  console.error('Full quiz samples failed response/visual evidence checks');failures++;
 }
}
const afterDarkLanding=fs.readFileSync('dist/after-dark/index.html','utf8');
for(const file of ['dist/after-dark/new-partner-report.js','dist/after-dark/partner-results-share.js','dist/after-dark/partner-compare.js']){
 if(!fs.existsSync(file)){console.error('Missing Unwrapped report asset:',file);failures++;continue}
 const code=fs.readFileSync(file,'utf8');
 try{new vm.Script(code,{filename:file})}catch(err){console.error('Unwrapped report has invalid syntax:',file,err.message);failures++}
}

for(const file of ['dist/after-dark/toy-library.js','dist/after-dark/toy-library.css','dist/after-dark/toy-library-expanded.js','dist/after-dark/toy-explorer-tools.js','dist/after-dark/toy-explorer-tools.css','dist/after-dark/toy-idea-combiner.js','dist/after-dark/toy-idea-combiner.css','dist/after-dark/report-safety-net.js','dist/after-dark/report-safety-net.css']){
 if(!fs.existsSync(file)){console.error('Missing Unwrapped toy guide asset:',file);failures++;}
}
if(fs.existsSync('dist/after-dark/toy-library.js')){
 const code=fs.readFileSync('dist/after-dark/toy-library.js','utf8');
 try{new vm.Script(code,{filename:'Unwrapped toy library'});}catch(error){console.error('Invalid toy library JavaScript:',error.message);failures++;}
 for(const marker of ['UnwrappedToyLibrary','recommendations(data)','Fantasy-only / read about it','TOYS=[']){
  if(!code.includes(marker)){console.error('Unwrapped toy library is missing:',marker);failures++;}
 }
}
for(const text of ['toy-library-expanded.js?v=','toy-explorer-tools.js?v=','toy-explorer-tools.css?v=','toy-idea-combiner.js?v=','toy-idea-combiner.css?v=','report-safety-net.js?v=','report-safety-net.css?v=','id="toy-comparison"','id="toy-reading-list"','id="toy-education-hub"','id="toy-show-all"','id="toy-idea-him"','id="toy-idea-her"','id="uw-personal-workflow"']){
 if(!afterDarkLanding.includes(text)){console.error('Expanded toy guide feature missing:',text);failures++;}
}
for(const name of ['toy-library-expanded.js','toy-explorer-tools.js','toy-idea-combiner.js','report-safety-net.js']){
 const full='dist/after-dark/'+name;
 if(!fs.existsSync(full))continue;
 const source=fs.readFileSync(full,'utf8');
 try{new vm.Script(source,{filename:name})}catch(error){console.error('Expanded toy JS invalid:',name,error.message);failures++;}
}
if(fs.existsSync('dist/after-dark/toy-library-expanded.js')){
 const code=fs.readFileSync('dist/after-dark/toy-library-expanded.js','utf8');
 for(const token of ['UnwrappedToyExpansion','bodyGuide','matchTerms','nipple-clip','toy-barriers','position-wedge','Strap-on starter kit','Hollow strap-on','Strap-ons & harnesses']){
  if(!code.includes(token)){console.error('Expanded toy category missing:',token);failures++;}
 }
}
for(const [file,marker] of [['dist/after-dark/quiz-report.js','Sex toy guide · Ideas that fit my selected interests'],['dist/after-dark/partner-pdf.js',"selected.has('toys')"]]){
 if(!fs.existsSync(file)){console.error('Missing sex-toy report integration:',file);failures++;}
 else if(!fs.readFileSync(file,'utf8').includes(marker)){console.error('Unwrapped toy report integration missing:',marker);failures++;}
}
if(!afterDarkLanding.includes('<h1>There\'s more to you.') ||
   !afterDarkLanding.includes('Appreciate the whole person.') ||
   !afterDarkLanding.includes('UNWRAPPED') ||
   !afterDarkLanding.includes('<section id="home" class="tab visible od-hub-home od-compact-home"') ||
   !afterDarkLanding.includes('<nav class="od-ribbon-nav uw-guided-menu"') ||
   !afterDarkLanding.includes('class="od-compact-tools-grid"') ||
   !afterDarkLanding.includes('Take the quizzes') ||
   !afterDarkLanding.includes('Your reports') ||
   !afterDarkLanding.includes('Ask Mira') ||
   !afterDarkLanding.includes('Mira is an on-device') ||
   !afterDarkLanding.includes('Ask <span class="italic">Mira.') ||
   /\batlee\b/i.test(afterDarkLanding) ||
   !afterDarkLanding.includes("else renderTabs('home');") ||
   afterDarkLanding.includes('od-home-directory-tile') ||
   !fs.existsSync('dist/after-dark/navigation-ribbon.css')){
  console.error('The Other Drawer landing must be brief, with Quiz, Reports, Mira and a complete navigation ribbon.');failures++;
}

// The retired sample gallery must never offer unavailable PDF downloads.
const reportGuide='dist/after-dark/report-samples/index.html';
if(!fs.existsSync(reportGuide)){console.error('Missing current report file guide');failures++;}
else{
 const guide=fs.readFileSync(reportGuide,'utf8');
 if(!guide.includes('Create or upload a report')||
    !guide.includes('Selected report')||
    !guide.includes('private backup')||
    /data-sample-download|sample-pdf\.js/i.test(guide)||
    !guide.includes('complete-rowan-current-partner-report.pdf')||
    !guide.includes('complete-rowan-prospective-partner-report.pdf')){
   console.error('Report guide is missing correct import steps or still links to obsolete samples');failures++;
 }
}
if(!afterDarkLanding.includes('id="uw-personal-workflow"')||
   !afterDarkLanding.includes('id="uw-import-private"')||
   !afterDarkLanding.includes('id="uw-save-private"')||
   !afterDarkLanding.includes('data-tab="notebook" data-report-path="personal"')){
 console.error('Report upload and private-backup controls must be directly discoverable from the menu');failures++;
}

// Detailed report file explanations belong on the dedicated guide, not the concise homepage.
if(!afterDarkLanding.includes('href="/after-dark/report-samples/"') ||
   !afterDarkLanding.includes('data-tab="quiz"') ||
   !afterDarkLanding.includes('data-tab="psych-quiz"') ||
   !afterDarkLanding.includes('data-tab="chat"') ||
   !afterDarkLanding.includes('data-tab="notebook"') ||
   !fs.existsSync('dist/after-dark/home-report-showcase.css')){
 console.error('Unwrapped homepage is missing quiz, report guide or Mira destinations');failures++;
}
// Category recommendations and opt-in partner introductions are mandatory export features.
for(const file of ['dist/after-dark/discover-interests.js','dist/after-dark/new-partner-report.js','dist/after-dark/partner-discovery.css']){
 if(!fs.existsSync(file)||!fs.statSync(file).size){console.error('Missing report/partner feature:',file);failures++;continue;}
 if(file.endsWith('.js')){
  try{new vm.Script(fs.readFileSync(file,'utf8'),{filename:file});}
  catch(e){console.error('Broken partner or discovery script:',file,e.message);failures++;}
 }
}
for(const token of ['discover-interests.js?v=','new-partner-report.js?v=','partner-discovery.css?v=','id="new-partner-report"']){
 if(!afterDarkLanding.includes(token)){console.error('After Dark missing partner/discovery integration:',token);failures++;}
}
// The expanded developmental origins library must be shipped, with linked research.
for(const file of ['dist/after-dark/origins-pathways.js','dist/after-dark/origins-pathways.css']){
 if(!fs.existsSync(file)||!fs.statSync(file).size){console.error('Missing origins-pathways library asset:',file);failures++;}
}
if(fs.existsSync('dist/after-dark/origins-pathways.js')){
 const content=fs.readFileSync('dist/after-dark/origins-pathways.js','utf8');
 try{new vm.Script(content,{filename:'Origins & Pathways'});}catch(e){console.error('Broken origins script:',e.message);failures++;}
 for(const word of ['oral-comfort','sensory-textures','attachment-reassurance','media-learning','nonsexual','Freud']){
  if(!content.includes(word)){console.error('Origins library missing topic:',word);failures++;}
 }
}
if(!afterDarkLanding.includes('id="origins-pathways"')||
   !afterDarkLanding.includes('origins-pathways.js?v=')){
 console.error('Expanded origins library is not linked to After Dark psychology section');failures++;
}
// A single public-page share control must be present across generated routes.
for(const asset of ['dist/share-page.js','dist/share-page.css','dist/after-dark/guide-illustrations.css']){
 if(!fs.existsSync(asset)||fs.statSync(asset).size<100){
  console.error('Missing site-wide sharing or illustration asset:',asset);failures++;
 }
}
for(const [file,tokens] of [
 ['dist/index.html',['share-page.js?v=sitewide-2','share-page.css?v=sitewide-2']],
 ['dist/after-dark/index.html',['share-page.js?v=sitewide-2','share-page.css?v=sitewide-2','guide-illustrations.css?v=20261031-v1']],
 ['dist/liquid-wave/index.html',['share-page.js?v=sitewide-2']]
]){
 if(!fs.existsSync(file)){console.error('Missing page for sharing check:',file);failures++;continue;}
 const html=fs.readFileSync(file,'utf8');
 for(const token of tokens)if(!html.includes(token)){console.error('Missing share/visual reference:',file,token);failures++}
}
for(const name of ['chest-sensation','clitoral-network','vulva-external','pelvic-sensation','anal-pelvic','prostate-pelvic','penile-scrotal','response-pathways','response-variation']){
 const file='dist/after-dark/visuals/'+name+'.svg';
 if(!fs.existsSync(file)||!fs.readFileSync(file,'utf8').includes('<svg')){
  console.error('Missing educational illustration:',name);failures++;
 }
}

// Always ship the private bookmark toolbar with the public site.
for (const asset of ['dist/after-dark/bookmark-toolbar.js','dist/after-dark/bookmark-toolbar.css']) {
 if (!fs.existsSync(asset) || !fs.statSync(asset).size) {
  console.error('Missing save-your-place toolbar asset:',asset);failures++;
 }
}
if (!afterDarkLanding.includes('bookmark-toolbar.js?v=') ||
    !afterDarkLanding.includes('bookmark-toolbar.css?v=')) {
 console.error('The Other Drawer is missing its persistent bookmark toolbar.');failures++;
}

for (const [path, expected] of required) {
  if (!fs.existsSync(path)) {
    console.error('Missing published page:', path);
    failures++;
    continue;
  }
  const html = fs.readFileSync(path,'utf8');
  for (const token of expected) {
    if (!html.includes(token)) {
      console.error('Published page missing expected content:', path, token);
      failures++;
    }
  }
  if (path.includes('after-dark')) {
    for (const [i, match] of [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].entries()) {
      try {
        new vm.Script(match[1],{filename:`${path} script ${i+1}`});
        console.log('Syntax verified:',path,'script',i+1);
      } catch (err) {
        console.error('After Dark has broken JavaScript:',err.message);
        failures++;
      }
    }
  }
  console.log('Checked:',path);
}
// Never re-publish the pop-star crown-battle experience the owner removed.
const homeBundle = fs.readFileSync('dist/index.html','utf8');
for (const forbidden of ['pop stars battle for the crown','face pop-culture guests','Taylor Swift','Sabrina Carpenter','Bad Bunny','Beyoncé','Lady Gaga','Billie Eilish','Bruno Mars','LeBron James','Character cameo']) {
  if (homeBundle.includes(forbidden)) {
    console.error('The published homepage still contains removed celebrity content:',forbidden);
    failures++;
  }
}
const installSource = fs.readFileSync('dist/install-app.js','utf8');
if (!installSource.includes("app.id==='site' && isInstalled()")) {
  console.error('Installed Candy Land still displays its own install button.');
  failures++;
}
// Candy Pulse has been completely retired, including its PWA and installation flow.
for(const path of ['dist/music-visualizer/index.html','dist/music-visualizer/tv.html','dist/music-visualizer/pulse-engine.js','dist/music-visualizer/pulse-cast.js','dist/app-manifests/candy-pulse.webmanifest','dist/tool-icons/candy-pulse.svg']){
 if(fs.existsSync(path)){console.error('Candy Pulse must not be deployed:',path);failures++;}
}
const retired = ['trump','trumpagotchi-fm1','fm1-emu','candy-match','candy-simon','candy-casino','goo-rush','the-corridors','the-docket','keys-to-life','moodropolis'];
const directorySurfaces = [homeBundle, installSource, ...['manifest.json','sitemap.xml','sw.js'].map(file => fs.readFileSync('dist/'+file,'utf8'))];
for (const slug of retired) {
  if (fs.existsSync('dist/'+slug) || directorySurfaces.some(source => source.includes('/'+slug+'/'))) {
    console.error('Retired game is published or advertised:',slug); failures++;
  }
}
for (const url of ['/liquid-wave/', '/liquid-wave/install/', '/liquid-wave/neon-tides-install/', '/freebies/?view=experiences', '/freebies/?view=things','/osint-academy/','/deals/','/news/','/studio/']) {
  if (!homeBundle.includes(url)) { console.error('Directory link missing:',url); failures++; }
}
const sequencer=fs.readFileSync('dist/liquid-wave/index.html','utf8');
if (!sequencer.includes('id="seq-grid"') || !sequencer.includes('/liquid-wave/install/firmware.fwsc')) {
  console.error('Liquid Wave sequencer or FM-1 firmware link is missing'); failures++;
}
// This build must contain the real user-selected Candy Land illustration and icons.
for (const asset of [
  'dist/random-candy-land-art.webp',
  'dist/icon.svg',
  'dist/favicon.png',
  'dist/apple-touch-icon.png',
  'dist/icon-192.png',
  'dist/icon-512.png',
]) {
  if (!fs.existsSync(asset) || fs.statSync(asset).size < 3000) {
    console.error('Required Candy Land brand asset is missing or empty:', asset);
    failures++;
  }
}
if (!homeBundle.includes('/random-candy-land-art.webp')) {
  console.error('Original candy-castle artwork missing from the homepage.');
  failures++;
}
for(const token of ['nonsense-lab','NEXT STORY','THE ABSURDITY REPORT','random-candy-land-nonsense-complete-cycle-v1']){
  if(!homeBundle.includes(token)){ console.error('Missing news generator:',token);failures++; }
}
const nonsenseSource=fs.readFileSync('src/components/RandomNonsenseGenerator.tsx','utf8');
if(homeInstallSource.includes('CandyGoo') ||
   nonsenseSource.includes('CandyGoo') ||
   afterDarkLanding.includes('candy-goo.js') ||
   afterDarkLanding.includes('.ad-liquid-goo')){
  console.error('Removed decorative goo was reintroduced.'); failures++;
}
// Never ship the obsolete pre-redesign entrypoint or HTML shell again.
if (fs.existsSync('dist/standalone-index.html')) {
  console.error('The retired standalone-index.html page was republished.');
  failures++;
}
if (!fs.readFileSync('dist/404.html','utf8').includes('<h1>Page not found</h1>')) { console.error('Missing accessible 404'); failures++; }
// Old Unwrapped pages exist solely to permit private same-origin recovery while visitors migrate.
const migrationSource=fs.readFileSync('dist/after-dark/migration.js','utf8');
if(!migrationSource.includes('https://theunwrapping.com')||!migrationSource.includes('legacy-transfer')||!fs.existsSync('dist/after-dark/moved/index.html')||!fs.readFileSync('dist/after-dark/index.html','utf8').includes('/after-dark/migration.js')){console.error('Unwrapped migration and private recovery link must remain available.');failures++;}
// AI Academy is a standalone learning destination, with its own course and manifest.
for(const file of ['dist/ai-academy/index.html','dist/ai-academy/academy.js','dist/ai-academy/academy.css','dist/app-manifests/ai-academy.webmanifest','dist/tool-icons/ai-academy.svg','dist/studio/model-explorer.js','dist/studio/model-explorer.css']){
 if(!fs.existsSync(file)){console.error('Standalone Academy or Random AI asset missing:',file);failures++;}
}
// Separate-tab downloads must share WebLLM's normal cache and model IDs,
// report progress across tabs, and avoid deleting model caches on SW upgrades.
for(const file of ['dist/studio/background-model-download.html','dist/studio/background-model-download.js']){
 if(!fs.existsSync(file)){console.error('Random AI separate-tab download missing:',file);failures++;}
}
if(fs.existsSync('dist/studio/background-model-download.js')){
 const bg=fs.readFileSync('dist/studio/background-model-download.js','utf8');
 try{new vm.Script(bg,{filename:'Background model download'});}catch(e){console.error('Random AI background download syntax:',e.message);failures++;}
 for(const token of ['CreateMLCEngine','hasModelInCache','random-ai-background-download-v1','BroadcastChannel','random-ai-saved-models-v1']){
  if(!bg.includes(token)){console.error('Background transfer missing:',token);failures++;}
 }
}
if(fs.existsSync('dist/sw.js')){
 const shell=fs.readFileSync('dist/sw.js','utf8');
 if(!shell.includes("k.startsWith('random-candy-land-public-')")){console.error('Service worker must not delete WebLLM model caches');failures++;}
}
// Returning to Random AI must restore actually cached models, not discard them.
for(const file of ['dist/studio/model-memory.js','dist/studio/model-memory.css','dist/studio/top-models.js','dist/studio/phone-model-downloads.js']){
 if(!fs.existsSync(file)){console.error('Random AI saved-model asset missing:',file);failures++;}
}
const studioPage=fs.readFileSync('dist/studio/index.html','utf8');
for(const text of ['id="backgroundModelDownload"','background-model-download.html','id="savedModels"','id="savedModelList"','id="savedModelHome"','id="savedModelKeep"','model-memory.js?v=1','model-memory.css?v=device-chooser-20261107-v3','top-models.js?v=approved-v1','id="topAiList"','id="uncensoredChoices"']){
 if(!studioPage.includes(text)){console.error('Random AI saved-model library missing:',text);failures++;}
}
if(fs.existsSync('dist/studio/model-memory.js')){
 const js=fs.readFileSync('dist/studio/model-memory.js','utf8');
 try{new vm.Script(js,{filename:'Random AI model memory'});}catch(e){console.error('Random AI model-memory syntax:',e.message);failures++;}
 for(const name of ['hasModelInCache','markLoaded','deleteModelAllInfoInCache','random-ai-saved-models-changed','persist()']){
  if(!js.includes(name)){console.error('Random AI cache restoration behavior missing:',name);failures++;}
 }
}
// Users must be able to save actual compatible GGUF files to phone storage.
// A browser cache copy is not a portable file or direct GGUF import for WebLLM.
for(const token of ['id="portablePhoneModels"','id="portableModelDevice"','id="phoneGGUFPicker"','phone-model-downloads.js?v=abliterated-v1']){
 if(!studioPage.includes(token)){console.error('Phone model download workflow missing:',token);failures++;}
}
const portableFiles=[
 ['mradermacher/Qwen3-0.6B-abliterated-GGUF','Qwen3-0.6B-abliterated.Q4_K_M.gguf'],
 ['mradermacher/Qwen3-1.7B-abliterated-GGUF','Qwen3-1.7B-abliterated.Q4_K_M.gguf'],
 ['mradermacher/Qwen3-4B-abliterated-GGUF','Qwen3-4B-abliterated.Q4_K_M.gguf'],
 ['bartowski/Llama-3.1-8B-Lexi-Uncensored-V2-GGUF','Llama-3.1-8B-Lexi-Uncensored-V2-Q4_K_M.gguf'],
];
for(const [repo,file] of portableFiles){
 const url='https://huggingface.co/'+repo+'/resolve/main/'+file+'?download=true';
 if(!studioPage.includes('href="'+url+'"')){console.error('Verified portable GGUF link missing:',file);failures++;}
}
if((studioPage.match(/data-phone-file-info=/g)||[]).length!==4){console.error('Expected four approved portable model links');failures++;}
if(fs.existsSync('dist/studio/phone-model-downloads.js')){
 const js=fs.readFileSync('dist/studio/phone-model-downloads.js','utf8');
 try{new vm.Script(js,{filename:'Phone GGUF downloads'})}catch(e){console.error('Phone model download script syntax:',e.message);failures++;}
 for(const token of ['navigator.deviceMemory','data-portable-model','\\.gguf','RandomAIPhoneFiles','file.size']){
  if(!js.includes(token)){console.error('Phone GGUF model status or privacy check missing:',token);failures++;}
 }
}
for(const needle of ['id="topAiBenchmarkStatus"','data-capability-view="code"','data-capability-view="reason"','data-capability-view="photos"','data-capability-view="videos"','data-portable-model="qwen-quality"','data-portable-model="qwen-balanced"','id="phoneImageModels"']){
 if(!studioPage.includes(needle)){console.error('Missing expanded model capabilities:',needle);failures++;}
}
// Help unsure visitors choose an appropriate AI across phone, tablet, laptop, desktop.
for(const text of ['Not sure which AI model to choose?','data-open-top-models','Top AI models for your device','Recommended models for your device','PHONES · TABLETS · LAPTOPS · DESKTOPS','lmstudio.ai']){
 if(!studioPage.includes(text)){console.error('Multi-device Top Models guidance missing:',text);failures++;}
}
if((studioPage.match(/class="model-chooser-help"/g)||[]).length!==2){console.error('Expected model-choice prompt in chat and model settings');failures++;}
const recommenderJS=fs.readFileSync('dist/studio/top-models.js','utf8');
for(const token of ['openTopModels','data-open-top-models','scrollIntoView','focus({preventScroll:true})']){
 if(!recommenderJS.includes(token)){console.error('Top Models chooser navigation missing:',token);failures++;}
}
const modelStyles=fs.readFileSync('dist/studio/model-memory.css','utf8');
for(const token of ['.model-chooser-help','.model-picker-help','@media(max-width:640px)']){
 if(!modelStyles.includes(token)){console.error('Responsive model choice styles missing:',token);failures++;}
}
const studioLogic=fs.readFileSync('dist/studio/studio.js','utf8');
for(const needle of ['random-ai-mini-benchmark-v1','benchChecks','random-ai-benchmark-complete','averageMs','RandomAIModelBenchmark']){
 if(!studioLogic.includes(needle)){console.error('Missing actual on-device model mini benchmark:',needle);failures++;}
}
const approvedCatalog = {};
vm.runInNewContext(fs.readFileSync('dist/studio/approved-models.js','utf8'), {window:approvedCatalog});
if(!approvedCatalog.RandomAIApprovedModels?.allows('Hermes-3-Llama-3.1-8B-q4f32_1-MLC') ||
   approvedCatalog.RandomAIApprovedModels?.allows('Llama-3.2-1B-Instruct-q4f32_1-MLC')){
 console.error('Random AI must allow the approved Hermes model and reject the stock Llama model');failures++;
}
if(fs.existsSync('dist/studio/top-models.js')){
 const models=fs.readFileSync('dist/studio/top-models.js','utf8');
 try{new vm.Script(models,{filename:'Random AI phone model recommendations'});}catch(e){console.error('Invalid phone-specific model recommender:',e.message);failures++;}
 for(const expected of ['navigator.deviceMemory','navigator.gpu','random-ai-catalog-ready','data-top-load','RandomAIApprovedModels','random-ai-observed-performance-v1']){
  if(!models.includes(expected)){console.error('Missing dynamic device-model behavior:',expected);failures++;}
 }
 if(studioPage.includes('id="stackTaskHome"')||studioPage.includes('class="stack-feature"')||studioPage.includes('class="stack-chat-controls"')){
  console.error('Retired visible task selections reappeared in Random AI');failures++;
 }
}
if(fs.existsSync('dist/studio/model-explorer.js')){
 const js=fs.readFileSync('dist/studio/model-explorer.js','utf8');
 for(const name of ['memory()?.register','refreshSavedPicker','Saved on this device']){
  if(!js.includes(name)){console.error('Random AI saved-model picker integration missing:',name);failures++;}
 }
}
if(fs.existsSync('dist/ai-academy/academy.js')){
 const text=fs.readFileSync('dist/ai-academy/academy.js','utf8');
 for(const needle of ['LESSONS=[','id:\'first-prompt\'','id:\'video\'','id:\'coding\'','KEY=','buildTask']){
  if(!text.includes(needle)){console.error('Standalone Academy course feature missing:',needle);failures++;}
 }
}
// Report visual system must work offline in HTML preview and Save as PDF exports.
for(const path of ['dist/after-dark/report-visuals.js','dist/after-dark/report-visuals.css']){
 if(!fs.existsSync(path)){console.error('Report visual asset missing:',path);failures++;}
}
if(!afterDarkLanding.includes('report-visuals.js?v=')||!afterDarkLanding.includes('report-visuals.css?v=')){
 console.error('Unwrapped must load print-ready report visualizations.');failures++;
}
if(fs.existsSync('dist/after-dark/report-visuals.js')){
 const visualJS=fs.readFileSync('dist/after-dark/report-visuals.js','utf8');
 try{new vm.Script(visualJS,{filename:'report-visuals.js'})}catch(err){console.error('Unwrapped visual report script syntax:',err.message);failures++;}
 for(const name of ['enhancePersonal','enhancePartner','enhanceIntroduction','report-visual-matrix','report-visual-status-table']){
  if(!visualJS.includes(name)){console.error('Missing report visualization:',name);failures++;}
 }
}
// Keep the consent-based two-person visual report feature self-contained and testable.
for(const path of ['dist/after-dark/partner-compare.js','dist/after-dark/partner-compare.css']){
 if(!fs.existsSync(path)){console.error('Private partner comparison asset missing:',path);failures++;}
}
if(!afterDarkLanding.includes('id="uc-comparison"')||
   !afterDarkLanding.includes('partner-compare.js?v=')||
   !afterDarkLanding.includes('partner-compare.css?v=')){
 console.error('Unwrapped must offer a visible two-person report comparison with matching assets.');failures++;
}
if(fs.existsSync('dist/after-dark/partner-compare.js')){
 const text=fs.readFileSync('dist/after-dark/partner-compare.js','utf8');
 try{new vm.Script(text,{filename:'partner-compare.js'});}catch(e){console.error('Broken partner comparison script:',e.message);failures++;}
 for(const token of ['unwrapped-shared-comparison-v1','function exportChoices','function validate','function compare','uc-connection-map','uc-metric-grid','uc-print','window.print()','identical reports']){
  if(!text.includes(token)){console.error('Missing partner comparison behavior:',token);failures++;}
 }
}
if(fs.existsSync('dist/after-dark/report-visuals.js')){
 const text=fs.readFileSync('dist/after-dark/report-visuals.js','utf8');
 for(const token of ['function addConnectionMap','report-connection-lane','report-connection-explanations']){
  if(!text.includes(token)){console.error('Missing personal/partner report connection diagram:',token);failures++;}
 }
}
if(fs.existsSync('dist/after-dark/partner-compare.css')&&
 !fs.readFileSync('dist/after-dark/partner-compare.css','utf8').includes('print-unwrapped-comparison')){
 console.error('Partner visual comparison cannot be printed as a complete report.');failures++;
}


// The Wonder Index is no longer a 40-article scrolling landing page. Three
// independent pages must load, link back, and use source-attributed statistics.
for(const file of ['dist/curiosity/ideas-data.js','dist/curiosity/landing.js','dist/curiosity/curiosity.js','dist/curiosity/correlations.js','dist/curiosity/curiosity.css','dist/curiosity/live-data.json']){
 if(!fs.existsSync(file)){console.error('Wonder Index asset missing:',file);failures++;}
}
for(const file of ['dist/curiosity/landing.js','dist/curiosity/curiosity.js','dist/curiosity/correlations.js']){
 if(fs.existsSync(file)){try{new vm.Script(fs.readFileSync(file,'utf8'),{filename:file})}catch(e){console.error('Broken Wonder Index script:',file,e.message);failures++;}}
}
if(fs.existsSync('dist/curiosity/ideas-data.js')){
 const ideaScript=fs.readFileSync('dist/curiosity/ideas-data.js','utf8');
 const entries=(ideaScript.match(/^\['/gm)||[]).length+(ideaScript.match(/^\["/gm)||[]).length;
 if(entries<85){console.error('Wonder Index must include at least 85 distinct educational concepts; found '+entries);failures++;}
}
const refreshWorkflow=fs.readFileSync('.github/workflows/deploy.yml','utf8');
if(!refreshWorkflow.includes("cron: '17,47 * * * *'")||!refreshWorkflow.includes('node scripts/refresh-curiosity.mjs')){
 console.error('Wonder Index should refresh official research during the scheduled half-hourly source check.');failures++;
}
if(!refreshWorkflow.includes('node scripts/refresh-holiday-deals.mjs')){
 console.error('Holiday Deal Radar source feeds should refresh during the scheduled deployment checks.');failures++;
}
if(fs.existsSync('dist/curiosity/live-data.json')){
 try{
  const data=JSON.parse(fs.readFileSync('dist/curiosity/live-data.json','utf8'));
  if(data.version!==1||!Array.isArray(data.indicators)||!Array.isArray(data.research)||!data.series||typeof data.series!=='object')throw Error('Unexpected data schema');
  const actual=Object.values(data.series).filter(x=>Array.isArray(x)&&x.length>=8).length;
  if(!actual)console.warn('Wonder Index World Bank source refresh unavailable: data placeholders will be shown, not fictional correlations.');
  else console.log('✓ Wonder Index verified official-source time series: '+actual);
 }catch(e){console.error('Wonder Index source cache invalid:',e.message);failures++;}
}
for(const name of ['sources.js','cameras.js','directory.js','directory.css']){
 const asset='dist/osint-academy/'+name;
 if(!fs.existsSync(asset)){console.error('Trace asset missing:',asset);failures++;continue;}
 if(name.endsWith('.js')){
  try{new vm.Script(fs.readFileSync(asset,'utf8'),{filename:asset});}
  catch(error){console.error(error.message);failures++;}
 }
}
if(fs.readFileSync('dist/osint-academy/index.html','utf8').includes('game.js')){
 console.error('Trace must open the source dictionary.');failures++;
}
// Holiday Radar: published feeds must expose independently checked sources,
// avoid duplicate source URLs, and keep 2026 ad previews separate from expired archives.
for(const file of ['public/deals/live-feed.json','public/deals/ad-scans.json']){
 if(!fs.existsSync(file)){console.error('Holiday Radar source index absent:',file);failures++;continue;}
 try{
  const payload=JSON.parse(fs.readFileSync(file,'utf8'));
  if(!Number.isFinite(Date.parse(payload.generatedAt))){console.error('Missing feed timestamp:',file);failures++;}
  if(file.endsWith('live-feed.json')){
   if(!Array.isArray(payload.deals)||!Array.isArray(payload.sourceStatus)||payload.sourceStatus.length<10){console.error('Deal source coverage index incomplete');failures++;}
   const ids=(payload.deals||[]).map(d=>d.id);
   if(new Set(ids).size!==ids.length){console.error('Duplicated deal IDs in holiday feed');failures++;}
   if(!Number.isInteger(payload.mergedDuplicates)||!Number.isInteger(payload.sourcesSucceeded)){console.error('Deal merge and source health counts missing');failures++;}
  }else if(!Array.isArray(payload.ads)||(payload.ads||[]).some(a=>a.year!==2026)){
   console.error('Expected 2026-only ad scan directory');failures++;
  }
 }catch(e){console.error('Invalid holiday feed:',file,e.message);failures++;}
}
if (failures) process.exit(1);
console.log('All standalone pages exist, and After Dark scripts parse.');
