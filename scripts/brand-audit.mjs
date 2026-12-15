import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const root=path.resolve('dist'), live=process.argv[2];let server;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.pdf':'application/pdf','.webmanifest':'application/manifest+json','.json':'application/json'};
if(!live){server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');let file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)&&file!==root)return res.writeHead(403).end();if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');if(!fs.existsSync(file))return res.writeHead(404).end();res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');if(req.method==='HEAD')return res.end();fs.createReadStream(file).pipe(res);});await new Promise(r=>server.listen(0,'127.0.0.1',r));}
const base=live||'http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const results=[];
 for(const [width,height] of [[1440,900],[390,844]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:width<500,hasTouch:width<500});const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/',{waitUntil:'networkidle'});
  const enter=page.locator('#enter');if(await enter.isVisible()){
   assert.equal(await page.locator('#ageGate').getAttribute('role'),'dialog','Age gate should be a dialog');
   assert.equal(await page.locator('#ageGate').getAttribute('aria-modal'),'true','Age gate should be modal');
   assert.equal(await page.locator('.wrap[inert]').count(),1,'Behind-gate content must be inert');
   await enter.click();
   assert.equal(await page.locator('.wrap[inert]').count(),0,'Main content still inert after entry');
   assert(await page.locator('#home h1').evaluate(el=>document.activeElement===el),'Entry should focus the home heading');
  }
  assert(await page.locator('#home').isVisible(),'Home not visible '+width);
  assert(await page.locator('#uw-install-banner').isVisible(),'Top install prompt missing');
  await page.locator('#uw-install-iphone').click();assert(await page.locator('#uw-install-instructions').isVisible());assert((await page.locator('#uw-install-steps').innerText()).includes('Add to Home Screen'));
  await page.locator('#uw-install-close').click();assert(!(await page.locator('#uw-install-instructions').isVisible()));
  assert((await page.locator('#uw-install-copy, .uw-install-copy').innerText()).includes('private backup'));
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  const logo=page.locator('.uw-corner-home img').first();assert(await logo.isVisible(),'Header icon not visible '+width);assert(await logo.evaluate(e=>e.complete&&e.naturalWidth>0),'Icon failed to load');
  const iconSize=await logo.evaluate(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,row:parseFloat(getComputedStyle(e.closest('header')).gridTemplateRows),slot:e.parentElement.getBoundingClientRect().height}));
  assert(Math.abs(iconSize.height-iconSize.row)<1&&Math.abs(iconSize.width-iconSize.height)<1&&Math.abs(iconSize.height-iconSize.slot)<1,'Logo must fill the toolbar row '+JSON.stringify(iconSize));
  const discovery=page.locator('.ad-home-illustration .ad-discovery-image');
  assert(await discovery.isVisible(),'Discovery emblem not visible '+width);
  assert(await discovery.evaluate(e=>e.complete&&e.naturalWidth>0&&e.src.includes('discovery-emblem.svg')),'Original emblem missing '+width);
  assert.equal(await page.locator('#chat,[data-tab="chat"],[data-goto="chat"],#askForm').count(),0,'Retired feature is still present');
  assert(!/\bMira\b/i.test(await page.locator('body').innerText()),'Retired assistant referenced');
  const bounds=await discovery.boundingBox();assert(bounds&&bounds.y>=0&&bounds.y+bounds.height<=height-64,'Discovery illustration not fully above the fold '+width+': '+JSON.stringify(bounds));
  const animation=await discovery.evaluate(e=>getComputedStyle(e).animationName);assert.equal(animation,'uw-world-float','Discovery animation missing');
  const first=await discovery.evaluate(e=>getComputedStyle(e).transform);await page.waitForTimeout(750);const second=await discovery.evaluate(e=>getComputedStyle(e).transform);assert.notEqual(first,second,'Discovery illustration is not moving');
  await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await discovery.evaluate(e=>getComputedStyle(e).animationName),'none','Reduced motion not respected');await page.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await page.locator('.uw-discovery-caption').count(),0,'Discovery caption not removed');
  assert.equal(await page.locator('.ad-home-hero-copy .od-compact-kicker').count(),0,'Redundant homepage wordmark not removed');
  assert.equal((await page.locator('.ad-home-hero-copy h1').textContent()).replace(/\s+/g,' ').trim(),'Get Comfortable.Get Unwrapped. Live Better.');
  assert(await page.locator('.uw-corner-home').isVisible(),'Corner home logo missing');
  assert.equal(await page.locator('.ad-home-hero-copy').evaluate(e=>getComputedStyle(e).textAlign),'center');
  await page.evaluate(()=>document.querySelector('[data-tab="notebook"]').click());
  await page.locator('.uw-corner-home').click();assert(await page.locator('#home').isVisible(),'Corner logo did not return home');
  assert.equal(await page.locator('header.od-simple-site-header img').count(),1,'Header must have one logo');
  assert.equal((await page.locator('header.od-simple-site-header > .brand').innerText()).trim(),'Unwrapped');
  await page.locator('#uw-choose-path').click();
  assert.equal(await page.locator('.uw-path-card').count(),2,'Two pathways required');
  await page.locator('.uw-path-card [data-tab="quiz"]').click();assert(await page.locator('#quiz').isVisible());
  await page.goBack();assert(await page.locator('#home').isVisible(),'Browser back did not restore home');
  await page.goForward();assert(await page.locator('#quiz').isVisible(),'Browser forward did not restore quiz');
  await page.goBack();await page.locator('.uw-path-card [data-tab="psych-quiz"]').click();assert(await page.locator('#psych-quiz').isVisible());
  await page.goBack();assert(await page.locator('#home').isVisible(),'Personality pathway back failed');
  await page.locator('.uw-both-paths [data-tab="notebook"]').click();assert(await page.locator('.uw-share-flow').isVisible());
  assert((await page.locator('.uw-share-flow').innerText()).includes('Partner Share File (.json)'));
  assert.equal(await page.locator('.uw-explore-here').count(),0,'Redundant current section label should not appear beside Explore Unwrapped');
  await page.goBack();assert(await page.locator('#home').isVisible(),'Report center back failed');
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+3);assert(!overflow,'Horizontal overflow on home '+width);
  for(const [label,id] of [['Preview reports','samples']]){
   await page.locator('#home .uw-ui-hero-actions button').filter({hasText:label}).click();assert(await page.locator('#'+id).isVisible(),'Homepage navigation failed '+id);
   await page.evaluate(()=>document.querySelector('[data-tab="home"]').click());assert(await page.locator('#home').isVisible());
  }
  await page.evaluate(()=>document.querySelector('[data-tab="atlas"]').click());
  const count=page.locator('#topicGrid article.topic');assert.equal(await count.count(),18,'Cabinet page size');
  for(const id of ['cat','order'])assert(await page.locator('#'+id).getAttribute('aria-label'),'Missing accessible name on '+id);
  const firstTopic=await count.first().getAttribute('data-share-topic');
  await page.locator('#atlas-next').click();assert.notEqual(await count.first().getAttribute('data-share-topic'),firstTopic,'Pagination did not advance');
  assert(await page.locator('#topicCount').evaluate(el=>document.activeElement===el),'Next page should focus its status');
  await page.locator('#atlas-prev').click();assert.equal(await count.first().getAttribute('data-share-topic'),firstTopic);
  const title=await count.first().locator('h3').innerText();await page.locator('#search').fill(title);assert((await count.allTextContents()).some(x=>x.includes(title)),'Search lost matching topic');
  await page.locator('#search').fill('zzzz-no-such-topic-987');assert.equal(await count.count(),0);assert((await page.locator('#topicCount').innerText()).includes('No matching topics'));
  await page.locator('#atlas-reset').click();assert.equal(await count.count(),18);
  const details=count.first().locator('details');await details.locator('summary').click();
  const interested=count.first().locator('button').filter({hasText:'Interested'}).first();await interested.focus();await interested.press('Space');
  assert.notEqual(await details.getAttribute('open'),null,'Marking a topic unexpectedly collapsed its explanation');
  assert(await interested.evaluate(el=>document.activeElement===el),'Marking a topic lost keyboard focus');
  assert.equal(await interested.getAttribute('aria-pressed'),'true','Selection not announced');
  await page.locator('#atlas-mark').selectOption('yes');assert.equal(await count.count(),1,'Marked filter must show selected topic');
  await count.first().locator('button').filter({hasText:'Curious'}).first().click();
  assert.equal(await count.count(),0,'Topic that no longer matches filter must disappear');
  assert(await page.locator('#topicCount').evaluate(el=>document.activeElement===el),'Filter-removing mark action must focus the result status');
  await page.locator('#cat').selectOption({index:1});
  const globalSearch=page.locator('#uw-find');await globalSearch.fill(title);
  await page.locator('#uw-find-results .uw-index-result').filter({has:page.locator('strong',{hasText:title})}).first().click();
  assert.equal(await page.locator('#cat').inputValue(),'all','Global topic search retained category filter');
  assert.equal(await page.locator('#atlas-mark').inputValue(),'all','Global topic search retained marked filter');
  await page.waitForFunction(()=>document.activeElement===document.getElementById('search'),{},{timeout:3000});
  assert((await count.allTextContents()).some(x=>x.includes(title)),'Global search result did not expose matching topic');
  await page.locator('#atlas-reset').click();
  await page.evaluate(()=>document.querySelector('[data-tab="psych"]').click());assert(await page.locator('.uw-reading-start').isVisible());
  const lens=page.locator('.uw-psych-lens').first();assert.equal(await lens.getAttribute('open'),null);await lens.locator('summary').click();assert.notEqual(await lens.getAttribute('open'),null);
  await page.evaluate(()=>document.querySelector('[data-tab="howto"]').click());await page.locator('[data-guide-open]').first().click();assert(await page.locator('#howto-guide-detail').isVisible());assert(!(await page.locator('#howto-guide-detail').innerText()).includes('Whisper Line'),'Retired feature link remains');
  console.log('Cabinet pagination, search, keyboard focus, marked filter, global search, progressive reading and guide navigation passed at '+width);
  // Specific theme applies to both suggestions. Fantasy is discussion-only even when devices are requested.
  await page.evaluate(()=>document.querySelector('[data-tab="ideas"]').click());
  await page.locator('#mood').selectOption('sensory');
  const idea=page.locator('#ideaResult');const draw=page.locator('#drawIdea');
  for(let i=0;i<5;i++){
   await draw.click();
   const themes=(await idea.getAttribute('data-idea-themes')||'').split(',').filter(Boolean);
   assert(themes.length>0&&themes.every(x=>x==='sensory'),'Idea theme mismatch: '+themes);
   assert.equal(await idea.locator('.freak-idea-toys').count(),0,'Device topics shown without opt-in');
  }
  await page.locator('.freak-boundaries summary').click();
  assert(!(await page.locator('#freak-include-toys').isChecked()),'Device reading must default off');
  await page.locator('#freak-include-toys').check();
  await page.locator('#freak-fantasy-only').check();
  await draw.click();
  assert((await idea.innerText()).includes('FANTASY ONLY'),'Fantasy-only mode not indicated');
  assert.equal(await idea.locator('.freak-idea-steps,.freak-do-heading,.freak-idea-toys').count(),0,'Fantasy-only output included action directions or device topics');
  assert(!(await idea.innerText()).includes('Prepare this'),'Fantasy-only output included preparation');
  await page.locator('#freak-fantasy-only').uncheck();
  await page.locator('#freak-include-toys').uncheck();
  // Compare/remove individual device categories without resetting remaining selections.
  await page.evaluate(()=>document.querySelector('[data-tab="toys"]').click());
  const cards=page.locator('#toy-grid [data-toy-open]');
  for(let i=0;i<2;i++){
   await cards.nth(i).click();
   await page.locator('#toy-detail [data-toy-add-compare]').click();
  }
  assert.equal(await page.locator('#toy-comparison [data-toy-remove-compare]').count(),2,'Two chosen comparison topics should be individually removable');
  await page.locator('#toy-comparison [data-toy-remove-compare]').first().click();
  assert.equal(await page.locator('#toy-comparison [data-toy-remove-compare]').count(),1,'Removing one topic removed too many');
  await page.locator('#toy-comparison [data-toy-clear-compare]').click();
  assert.equal(await page.locator('#toy-comparison [data-toy-remove-compare]').count(),0,'Clearing comparison failed');
  console.log('Idea Lab theme, default device opt-in, fantasy-only and toy comparison controls passed at '+width);
  // Direct checklist and skipped questions must not be interpreted as low endorsement.
  const lab=await context.newPage();lab.on('pageerror',e=>errors.push(e.message));
  await lab.goto(base+'/after-dark/psychology-lab/?mode=checklist',{waitUntil:'domcontentloaded'});
  const labEnter=lab.locator('#enter');if(await labEnter.isVisible())await labEnter.click();
  const topicName=await lab.locator('#interestcards article h3').first().innerText();
  await lab.locator('#interestcards select').first().selectOption('yes');
  await lab.locator('#showreport').click();
  const report=lab.locator('#reportbody');
  assert((await report.innerText()).includes('No everyday-life answers to interpret.'),'Direct-only checklist implies a score');
  assert((await report.innerText()).includes(topicName),'Directly selected topic was lost');
  assert.equal(await report.locator('.meter').count(),0,'Direct-only report displayed a metric');
  for(const partial of [false,true]){
   await lab.goto(base+'/after-dark/psychology-lab/',{waitUntil:'domcontentloaded'});
   if(await labEnter.isVisible())await labEnter.click();
   await lab.locator('#startquiz').click();
   for(let n=0;n<12;n++)await lab.locator('#qbox button').filter({hasText:partial&&n===0?'Very much':'Prefer to skip'}).click();
   await lab.locator('#qbox button.btn.secondary').click();
   await lab.locator('#showreport').click();
   const txt=await report.innerText();
   assert(txt.includes(partial?'Limited coverage':'No everyday-life answers to interpret.'),'Skipped answers were interpreted as scores');
   assert.equal(await report.locator('.meter').count(),0,'Sparse evidence produced theme meters');
  }
  await lab.close();console.log('Clue Compass direct-only, all-skipped and partial-answer evidence checks passed at '+width);
  const sectionAudit=[];
  // Audit all public sections, with the two file/share-only views reported separately.
  const tabIds=await page.locator('.tab[id]').evaluateAll(tabs=>tabs.map(t=>t.id));
  for(const id of tabIds.filter(id=>!['share-results','partner-view'].includes(id))){
   const opened=await page.evaluate(id=>{const el=document.querySelector('[data-tab="'+id+'"]');if(el){el.click();return true}location.hash=id;return false},id);
   await page.waitForTimeout(120);
   const section=page.locator('#'+id);
   const visible=await section.isVisible();
   const metrics=await page.evaluate(id=>{const el=document.getElementById(id);return {overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),controls:el.querySelectorAll('button,input,select,textarea').length,heading:el.querySelector('h1,h2,h3')?.textContent?.trim()||'',textLength:el.innerText.length}},id);
   sectionAudit.push({id,opened,visible,...metrics});
   assert(visible,'Public tab '+id+' not visible at '+width);
   assert(metrics.overflow<=3,'Public tab '+id+' has horizontal overflow '+metrics.overflow+'px at '+width);
  }
  console.log('Sitewide section audit '+width+': '+JSON.stringify(sectionAudit));
  await page.evaluate(()=>document.querySelector('[data-tab="samples"]').click());assert.equal(await page.locator('.uw-sample-gallery .uw-sample-card').count(),8,'Every report edition needs a visible sample');
  assert.equal(errors.length,0,errors.join(' | '));results.push({width,home:true,logo:true,discoveryAboveFold:true,discoveryAnimated:true,reducedMotion:true,navigation:true,noOverflow:true,jsErrors:errors.length,sectionAudit});
  if(!live){await page.evaluate(()=>document.querySelector('[data-tab="home"]').click());await page.screenshot({path:'dist/after-dark/report-samples/brand-home-'+width+'.png',fullPage:false});}
  await context.close();
 }
 const request=await browser.newContext();
 const exactMark=await request.request.get(base+'/tool-icons/unwrapped.svg?v=4');
 assert(exactMark.ok(),'Brand mark not reachable');
 assert.equal(await exactMark.text(),fs.readFileSync(path.join(root,'tool-icons/unwrapped.svg'),'utf8'),'Published icon differs from approved logo');
 const man=await (await request.request.get(base+'/manifest.webmanifest')).json();assert(man.icons.some(i=>i.purpose==='maskable'));
 for(const icon of [...man.icons.map(i=>i.src),'/favicon.ico','/favicon-16.png','/favicon-32.png','/apple-touch-icon.png','/social-preview.png']){const r=await request.request.get(base+icon);assert(r.ok(),'Missing icon '+icon);assert((await r.body()).length>100,'Empty '+icon);}
 for(const route of ['/after-dark/report-samples/','/after-dark/psychology-lab/']){const r=await request.request.get(base+route);assert(r.ok());const s=await r.text();assert(!/\bMira\b/i.test(s),'Retired assistant on '+route);assert(s.includes('favicon-32.png?v=4')&&s.includes('uw-brand-icon'),'Missing secondary page branding '+route);}
 for(const name of ['rowan-personal-highlights','rowan-personal-report','ellis-personal-report','rowan-personal-comprehensive','rowan-current-partner-report','rowan-prospective-partner-report','rowan-imported-partner-report','rowan-ellis-comparison']){const r=await request.request.get(base+'/after-dark/report-samples/complete-'+name+'.pdf');assert(r.ok());assert.equal((await r.body()).subarray(0,5).toString(),'%PDF-');}
 assert.equal((await request.request.get(base+'/after-dark/report-samples/nonexistent-report.pdf')).status(),404);
 const retired=await request.request.get(base+'/after-dark/mira-conversation.js');assert.equal(retired.status(),404,'Retired assistant script must not be published');
 await request.close();console.log('Brand and desktop/mobile navigation audit passed:',JSON.stringify(results));
}finally{await browser.close();if(server)await new Promise(r=>server.close(r));}