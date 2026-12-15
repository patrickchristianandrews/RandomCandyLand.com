// Browser-level regression checks for After Dark, requiring no npm test packages.
// Uses Chrome DevTools Protocol and the runner's installed Google Chrome.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const root=path.resolve('dist');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const uri=decodeURIComponent((req.url||'/').split('?')[0]);
  const filename=path.resolve(root,'.'+uri,(uri.endsWith('/')||!path.extname(uri))?'index.html':'');
  if(!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(filename,(err,data)=>{if(err){res.writeHead(404).end('Not found '+uri);return;}
    res.writeHead(200,{'Content-Type':types[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(data);
  });
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const port=server.address().port;
const chrome=['google-chrome','chromium','chromium-browser'].find(c=>spawnSync('which',[c]).status===0);
if(!chrome)throw new Error('Browser smoke tests need Chrome or Chromium');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'rcd-chrome-'));
const chromeLogPath=path.join(profile,'chrome-startup.log');
const chromeLogFd=fs.openSync(chromeLogPath,'w');
const proc=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'--remote-allow-origins=*','about:blank'],{stdio:['ignore','ignore',chromeLogFd]});
fs.closeSync(chromeLogFd);
let chromeLaunchError='';
proc.on('error',error=>{chromeLaunchError=String(error)});
const testErrors=[];
let browserPort=0;
try{
  // Runners can take substantially longer than nine seconds to start headless Chrome.
  // Wait for the actual DevTools endpoint instead of treating a slow launch as a website failure.
  for(let i=0;i<300;i++){
    const f=path.join(profile,'DevToolsActivePort');
    if(fs.existsSync(f)){
      const candidate=Number(fs.readFileSync(f,'utf8').split('\n')[0]);
      if(Number.isInteger(candidate)&&candidate>0){browserPort=candidate;break;}
    }
    if(chromeLaunchError||proc.exitCode!==null)break;
    await delay(200);
  }
  if(!browserPort){
    const details=fs.existsSync(chromeLogPath)?fs.readFileSync(chromeLogPath,'utf8').slice(-3000):'';
    throw Error('Chrome did not open DevTools port. Binary: '+chrome+'; exit: '+proc.exitCode+'; spawn: '+chromeLaunchError+'; Chrome log: '+details);
  }
  let client;
  async function navigate(url){
    if(client)client.close();
    const target=await (await fetch(`http://127.0.0.1:${browserPort}/json/new?${encodeURIComponent(url)}`,{method:'PUT'})).json();
    client=new WebSocket(target.webSocketDebuggerUrl);
    await Promise.race([
      new Promise((resolve,reject)=>{client.addEventListener('open',resolve,{once:true});client.addEventListener('error',reject,{once:true});}),
      delay(20000).then(()=>{throw Error('Chrome WebSocket connection timed out: '+url);})
    ]);
    let next=0;
    const pending=new Map();
    client.addEventListener('message',event=>{
      const msg=JSON.parse(String(event.data));
      if(msg.method==='Runtime.exceptionThrown')testErrors.push(msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'Runtime exception');
      if(msg.method==='Log.entryAdded'&&msg.params?.entry?.level==='error')testErrors.push(msg.params.entry.text);
      if(msg.id&&pending.has(msg.id)){const [resolve,reject]=pending.get(msg.id);pending.delete(msg.id);if(msg.error)reject(new Error(msg.error.message));else resolve(msg.result);}
    });
    // Never leave CI hanging forever if Chrome stops answering one command.
    // Keep genuine browser regressions fatal, but surface the operation and URL.
    const command=(method,params={})=>new Promise((resolve,reject)=>{
      const id=++next;
      const watchdog=setTimeout(()=>{
        pending.delete(id);
        reject(Error('Chrome DevTools timeout: '+method+' at '+url+' (20 seconds without a response)'));
      },20000);
      pending.set(id,[
        result=>{clearTimeout(watchdog);resolve(result);},
        error=>{clearTimeout(watchdog);reject(error);}
      ]);
      try{client.send(JSON.stringify({id,method,params}));}
      catch(error){clearTimeout(watchdog);pending.delete(id);reject(error);}
    });
    await command('Runtime.enable');
    await command('Page.enable');
    // Force navigation after Runtime.enable so initial script failures are visible.
    await command('Page.navigate',{url});
    // A newly created target may still be loading; polling guarantees init.
    const evaluate=async js=>{
      const r=await command('Runtime.evaluate',{expression:js,returnByValue:true,awaitPromise:true});
      if(r.exceptionDetails)throw Error('Browser JavaScript error: '+(r.exceptionDetails.exception?.description||r.exceptionDetails.text));
      return r.result?.value;
    };
    for(let i=0;i<90;i++){if(await evaluate('document.readyState==="complete"'))break;await delay(100);}
    await delay(200);
    return {evaluate,command};
  }
  const site=`http://127.0.0.1:${port}`;
  const afterDark=await navigate(site+'/after-dark/');
  const {evaluate}=afterDark;
  const check=async(desc,js)=>{
    const value=await evaluate(js);
    if(!value)throw Error('After Dark regression: '+desc);
    console.log('✓',desc);
  };
  await check('Google Tag Manager initializes on After Dark', "window.dataLayer?.some(x=>x?.event==='gtm.js' && Number.isFinite(x['gtm.start'])) && [...document.scripts].some(s=>s.src.includes('googletagmanager.com/gtm.js?id=GTM-TQRDB5KL'))");
  await check('Adult entry is present', "!!document.querySelector('#enter')");
  // A fixed age gate can conceal a browser-restored scroll position. Verify
  // accepting it always places the visitor at the top of the Unwrapped page.
  await evaluate("window.scrollTo({top:780,behavior:'instant'})");
  await check('Adult gate can be presented above a restored scroll position',
    "window.scrollY>100");
  await evaluate("document.querySelector('#enter').click()");
  await check('Adult entry dismisses the overlay',"getComputedStyle(document.querySelector('#ageGate')).display==='none'");
  await check('Accepting the 18+ age gate resets the Unwrapped page to the top',
    "window.scrollY<=2 && document.documentElement.scrollTop<=2 && document.body.classList.contains('ad-entered')");
  await check('Save-your-place toolbar appears on the main page',
    "!!document.querySelector('#od-bookmark-bar .od-bookmark-save') && !!document.querySelector('#od-continue') && !!document.querySelector('#od-bookmark-menu') && typeof window.OtherDrawerBookmarks?.save==='function'");
  const saveBarMetrics="(()=>{const bar=document.querySelector('#od-bookmark-bar');const names=['.od-bookmark-save','.od-bookmark-continue','#rcl-share-page','.od-bookmark-summary'];const r=names.map(name=>{const el=bar.querySelector(name),v=el.getBoundingClientRect();return{name,top:v.top,bottom:v.bottom,left:v.left,right:v.right}});const box=bar.getBoundingClientRect();const overlap=Math.min(...r.map(v=>v.bottom))-Math.max(...r.map(v=>v.top));return{display:getComputedStyle(bar).display,barHeight:box.height,overlap,viewport:innerWidth,buttons:r,oneRow:overlap>=20&&r.every(v=>v.right<=innerWidth+4&&v.left>=-4)&&box.height<=85}})()";
  const desktopBar=await evaluate(saveBarMetrics);
  console.log('Save bar desktop geometry:',JSON.stringify(desktopBar));
  if(!desktopBar?.oneRow)throw Error('After Dark regression: Save bar is one row on desktop');
  await afterDark.command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const mobileBar=await evaluate(saveBarMetrics);
  console.log('Save bar phone geometry:',JSON.stringify(mobileBar));
  if(!mobileBar?.oneRow)throw Error('After Dark regression: Save bar is one row at phone width');
  await afterDark.command('Emulation.clearDeviceMetricsOverride');
  await evaluate("document.querySelector('#od-bookmark-bar .od-bookmark-save').click()");
  await check('Saving a bookmark persists without quiz answers leaving the device',
    "window.OtherDrawerBookmarks.list().length===1 && !!localStorage.getItem('otherdrawer_saved_places_v1') && document.querySelector('#od-bookmark-count').textContent==='1'");
  await check('Saved place controls include search, section filters and separate quiz backups',
    "!!document.querySelector('#od-saved-search') && !!document.querySelector('#od-saved-section') && !!document.querySelector('#od-saved-sort') && !!document.querySelector('.od-backup-quizzes') && !!document.querySelector('#od-bookmark-panel, .od-bookmark-panel')");
  await evaluate("document.querySelector('#od-bookmark-menu').open=true;document.querySelector('#od-saved-search').value='no-such-saved-spot';document.querySelector('#od-saved-search').dispatchEvent(new Event('input',{bubbles:true}))");
  await check('Saved place search narrows results without losing stored bookmarks',
    "document.querySelector('#od-saved-results').textContent.includes('0 of 1') && window.OtherDrawerBookmarks.list().length===1");
  await evaluate("document.querySelector('#od-saved-search').value='';document.querySelector('#od-saved-search').dispatchEvent(new Event('input',{bubbles:true}))");
  await evaluate("document.querySelector('#od-bookmark-menu').open=true;document.querySelector('#od-bookmark-list .od-saved-actions button:last-child').click()");
  await check('Saved places can be removed',
    "window.OtherDrawerBookmarks.list().length===0 && document.querySelector('#od-bookmark-count').textContent==='0'");
  await check('Save toolbar includes Back to Top and Share Page',
    "!!document.querySelector('#od-back-to-top') && !!document.querySelector('#rcl-share-page') && typeof window.RandomCandyLandShare?.share==='function'");
  await check('Guide and topic links contain no private quiz data',
    "(()=>{const s=window.RandomCandyLandShare;const g=s.itemURL('guide','nipple-pleasure'),t=s.itemURL('topic','0-0');return g.endsWith('?guide=nipple-pleasure#howto')&&t.endsWith('?topic=0-0#atlas')&&!g.includes('answer')&&!t.includes('answer')})()");
  await check('Origins library loads 16 research-aware nonsexual development topics',
    "window.AfterDarkOrigins?.entries()?.length===16&&document.querySelectorAll('#origins-grid .od-origin-card').length===16");
  await check('Oral fixation is explained without deterministic sexual inference',
    "document.querySelector('#origin-oral-comfort').innerText.includes('not a reliable clinical explanation') && window.AfterDarkOrigins.answer('Is thumb-sucking an oral fixation?')?.includes('no reliable way')");
  await check('Specific psychology topics have shareable public deep links',
    "window.RandomCandyLandShare?.itemURL('origin','oral-comfort')?.includes('origin=oral-comfort') && window.RandomCandyLandShare?.itemURL('origin','oral-comfort')?.endsWith('#psych')");
  await check('After Dark opens on the introduction rather than the atlas',"document.querySelector('#home').classList.contains('visible') && !document.querySelector('#atlas').classList.contains('visible')");
  await check('Unwrapped homepage shows four essential starting points',"!!document.querySelector('#home .afterdark-home-hero .ad-discovery-image') && document.querySelectorAll('#home .od-compact-tool').length===4 && !!document.querySelector('#home [data-tab=psych-quiz]') && !!document.querySelector('#home [data-tab=quiz]')");
  await check('After Dark retains illustrations throughout the site without a crowded landing',"document.querySelectorAll('#home .ad-card-visual').length===4 && document.querySelectorAll('.ad-section-art-banner>img').length>=7 && document.querySelector('#home .ad-discovery-image')?.getAttribute('src').includes('discovery-emblem.svg')");
  await check('Unwrapped removes all decorative goo while retaining its guide illustrations',
    "document.querySelectorAll('.ad-liquid-goo,.ad-goo-coated,.ad-home-goo').length===0 && !window.AfterDarkCandyGoo && document.querySelectorAll('.ad-section-art-banner>img').length>=7 && document.querySelectorAll('.howto-guide-card').length>=16");


  await check('No internal analytics or unchanged status copy is visible',"!/site analytics are enabled|quiz \(unchanged\)|are unchanged/i.test(document.body.innerText)");
  await check('Non-explicit quiz maps answers to specific Atlas interests independently',"window.AfterDarkPsychBridge?.recommend({answered:1,answers:{0:[0]}},topics)?.some(r=>r.x.name==='Slow build-up')");
  await check('Unwrapped report center is visible from home',
    "!!document.querySelector('#home .od-compact-tool button[data-tab=notebook]') && document.querySelectorAll('#home .od-compact-tool').length===4 && !!document.querySelector('#uw-personal-workflow') && !!document.querySelector('#uc-partner') && !!document.querySelector('#uc-compare')");
  await check('Upgraded menu has a labelled mobile toggle and current section feedback',
    "!!document.querySelector('#od-nav-toggle[aria-controls=od-ribbon-nav]') && !!document.querySelector('.od-ribbon-nav button[data-tab=home][aria-current=page]')");
  await check('Top ribbon makes all Other Drawer sections discoverable',
    "(()=>{const h=document.querySelector('.od-ribbon-nav');return !!h && !!h.querySelector('button[data-tab=notebook]') && ['home','quiz','psych-quiz','chat','atlas','psych','notebook','ideas','howto','guide'].every(tab=>h.querySelector('[data-tab='+tab+']')) && !!h.querySelector('a[href*=psychology-lab]')})()");
  await evaluate("document.querySelector('.od-ribbon-menu-quizzes summary').click();document.querySelector('.od-ribbon-menu-quizzes button[data-tab=psych-quiz]').click()");
  await check('Ribbon dropdown opens psychology quiz and closes cleanly',
    "document.querySelector('#psych-quiz').classList.contains('visible')&&!document.querySelector('.od-ribbon-menu-quizzes').open");
  await evaluate("renderTabs('home')");
  await check('Homepage features Quiz, Reports, Mira and the Toy Guide',
    "document.querySelectorAll('#home .od-compact-tool').length===4 && document.querySelectorAll('#home .od-compact-tool h3').length===4 && !!document.querySelector('#home .od-compact-tool [data-tab=toys]') && !document.querySelector('#home .od-home-directory-tile')");
  await evaluate("document.querySelector('.enter-after-dark').click()");
  await check('Featured Quiz call to action opens the Quiz',"document.querySelector('#quiz').classList.contains('visible')");
  await evaluate("document.querySelector('#home .od-compact-tool button[data-tab=chat]').click()");
  await check('Featured Ask Mira opens chat',"document.querySelector('#chat').classList.contains('visible')");
  await evaluate("document.querySelector('[data-tab=atlas]').click()");
  console.log('Atlas diagnostics:',await evaluate("JSON.stringify({count:document.querySelectorAll('#topicGrid .topic').length,all:document.querySelector('#allCount')?.textContent,script:typeof window.renderAtlas,errors:window.onerror?.toString().slice(0,100)||'none'})"),JSON.stringify(testErrors));
  await check('Atlas has 100+ working interest cards',"document.querySelectorAll('#topicGrid .topic').length>=100");
  await evaluate("var input=document.querySelector('#search');input.value='leather';input.dispatchEvent(new Event('input',{bubbles:true}))");
  await check('Search filters visible interests',"document.querySelectorAll('#topicGrid .topic').length>=1&&document.querySelectorAll('#topicGrid .topic').length<40");
  await evaluate("var input=document.querySelector('#search');input.value='';input.dispatchEvent(new Event('input',{bubbles:true}))");
  await evaluate("document.querySelector('#topicGrid .topic button').click()");
  await check('Marking a topic updates the controls',"document.querySelectorAll('#topicGrid .topic button.chosen').length>0");
  await evaluate("document.querySelector('[data-tab=quiz]').click();document.querySelector('#startQuiz').click()");
  await check('Body-fluid, semen, urine, flatulence, sweat and adult lactation topics are individually available',
    "(()=>{const q=window.AfterDarkAdultQuiz;const t=window.AfterDarkNotebookBridge.getTopics();return q.filter(x=>x.id>=63).length===7&&[63,64,65,66,67,68,69].every(id=>q.some(x=>x.id===id))&&['Semen ingestion interest','Consensual semen-sharing fantasy','Urine play curiosity','Flatulence scent interest','Sweat and natural body scent interest','Adult lactation interest'].every(name=>t.some(x=>x.name===name))})()");
  await check('Body-sound curiosity is integrated without a standalone flatulence prompt or lost answer indices',
    "(()=>{const q=window.AfterDarkAdultQuiz.find(x=>x.id===65);const t=window.AfterDarkNotebookBridge.getTopics();return !!q && /body sounds, scents/i.test(q.q)&&q.options.length===8&&q.optionDisplayOrder.join(',')==='5,6,7,0,1,2,3,4'&&q.options[0].interests.includes('Flatulence sound interest')&&q.options[1].interests.includes('Flatulence scent interest')&&q.options[4].role==='none'&&t.some(x=>x.name==='Temperature and tactile contrast curiosity')})()");
  await check('Sexual preferences use 15 themed sections and keep 69 separate questions',
    "(()=>{const p=window.AfterDarkGroupedQuizUI.prepare(window.AfterDarkAdultQuiz);return p.length===15&&p.flatMap(x=>x.indexes).length===69&&document.querySelector('#quizCard .quiz-group-heading')!==null&&document.querySelectorAll('#quizCard .quiz-group-question').length>=2})()");
  await evaluate("document.querySelectorAll('#quizCard .quiz-group-question[open] .quiz-multi-option input')[0].click();document.querySelectorAll('#quizCard .quiz-group-question[open] .quiz-multi-option input')[1].click()");
  await check('Two distinct options save inside one specific question',
    "(()=>{const p=window.AfterDarkDirectQuizBridge.exportState();return p.multiAnswers[0].length===2&&p.qIndex===0&&document.querySelectorAll('#quizCard .quiz-group-question[open] .quiz-multi-option.selected').length===2})()");
  await check('Sexual preferences keep advanced tools behind a single closed menu',
    "(()=>{const x=document.querySelector('#quiz .ad-focus-tools');return !!x&&!x.querySelector('.ad-focus-menu').open&&x.querySelector('.ad-focus-actions')?.textContent.includes('Save & exit')})()");
  await evaluate("([...document.querySelectorAll('[data-quiz-tools=direct] .ad-primary-actions button')].find(b=>b.textContent.includes('Save & exit'))).click()");
  await check('Save and leave preserves independent selections',
    "document.querySelector('#home').classList.contains('visible')&&JSON.parse(localStorage.getItem('afterdark_direct_quiz_v6')).multiAnswers[0].length===2");
  await evaluate("document.querySelector('#afterdark-resume-place').click()");
  await check('Resume reopens the same section with both selected answers',
    "document.querySelector('#quiz').classList.contains('visible')&&window.AfterDarkDirectQuizBridge.getProgress().position===0&&document.querySelectorAll('#quizCard .quiz-group-question[open] input:checked').length===2");
  await evaluate("document.querySelectorAll('#quizCard .quiz-group-question')[1].querySelector(':scope > summary').click()");
  await check('Opening second question in a section saves the precise resume position',
    "window.AfterDarkDirectQuizBridge.getProgress().position===1&&document.querySelector('#quizCard [data-question-index=\"1\"]').open");
  await evaluate("document.querySelector('#quizCard .quiz-group-footer .quiz-question-more summary').click();document.querySelector('#quizCard .quiz-group-footer .quiz-secondary-link').click()");
  await check('Previewing results never marks grouped quiz complete',
    "window.AfterDarkDirectQuizBridge.getProgress().position===1&&!window.AfterDarkDirectQuizBridge.getProgress().complete&&!!document.querySelector('#quizCard .quiz-preview-return')");
  await evaluate("([...document.querySelectorAll('[data-quiz-tools=direct] .ad-focus-menu-inner>button')].find(b=>b.textContent.includes('Resume saved'))).click()");
  await check('Resume reopens exact question after preview',
    "window.AfterDarkDirectQuizBridge.getProgress().position===1&&!!document.querySelector('#quizCard [data-question-index=\"1\"][open]')&&!document.querySelector('#quizCard .quiz-preview-return')");
  await evaluate("(()=>{const t=document.querySelector('#customInterestText');t.value='A quiet ASMR whispering experience';t.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#customInterestIntent').value='receive';document.querySelector('#customInterestIntent').dispatchEvent(new Event('change',{bubbles:true}))})()");
  await check('Personal ideas autosave with intended role',
    "(()=>{const v=window.AfterDarkDirectQuizBridge.exportState();return v.questionVersion===5&&v.customThings.includes('ASMR whispering')&&v.customIntent==='receive'})()");
  await evaluate("window.confirm=()=>true;([...document.querySelectorAll('[data-quiz-tools=direct] .ad-focus-menu-inner>button')].find(b=>b.textContent.includes('Reset this quiz'))).click()");
  await check('Reset clears the whole direct quiz but leaves the other quiz untouched',
    "(()=>{const d=window.AfterDarkDirectQuizBridge.exportState();return d.qIndex===0&&d.customThings===''&&d.customIntent==='unsure'&&Object.values(d.multiAnswers).every(a=>Array.isArray(a)&&!a.length)})()");
  await evaluate("(()=>{const t=document.querySelector('#customInterestText');t.value='I want to try a private whispering experience\\nI would like to talk about strap-on play';t.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#customInterestIntent').value='together';document.querySelector('#customInterestIntent').dispatchEvent(new Event('change',{bubbles:true}))})()");
  await check('Free-form interest notes save locally but never enter quiz-only reports',
    "(()=>{const quiz=window.AfterDarkDirectQuizBridge.exportState(),r=window.AfterDarkCanonicalReport.buildData();return quiz.customThings.includes('private whispering')&&quiz.customIntent==='together'&&Array.isArray(r.direct.personalIdeas)&&r.direct.personalIdeas.length===0&&!JSON.stringify(r).includes('private whispering')})()");
  await evaluate("(()=>{const state=window.AfterDarkDirectQuizBridge.exportState();state.qIndex=window.AfterDarkAdultQuiz.findIndex(q=>q.dropdown);window.AfterDarkDirectQuizBridge.importState(state)})()");
  await check('Diverse adult-media dropdown is inside a normal grouped question',
    "window.AfterDarkAdultQuiz.length===69&&window.AfterDarkAdultQuiz.filter(q=>q.dropdown).length===1&&!!document.querySelector('#quizCard .quiz-group-question[open] .quiz-media-dropdown')&&document.querySelectorAll('#quizCard .quiz-media-group .quiz-multi-option').length>=55");
  await evaluate("(()=>{document.querySelector('#quizCard .quiz-media-dropdown summary').click();const t=document.querySelector('#quizCard .quiz-media-search');t.value='group';t.dispatchEvent(new Event('input',{bubbles:true}))})()");
  await check('Porn category dropdown filters multiple options',
    "document.querySelectorAll('#quizCard .quiz-media-group .quiz-multi-option:not([hidden])').length>=2&&document.querySelectorAll('#quizCard .quiz-media-group .quiz-multi-option[hidden]').length>20");
  await evaluate("(()=>{const t=document.querySelector('#quizCard .quiz-media-search');t.value='';t.dispatchEvent(new Event('input',{bubbles:true}));const labels=[...document.querySelectorAll('#quizCard .quiz-media-group .quiz-multi-option')];labels.find(x=>x.textContent.includes('Consensual threesomes')).querySelector('input').click();labels.find(x=>x.textContent.includes('group sex / orgy scenes')).querySelector('input').click();document.querySelector('#quizCard .quiz-group-question[open] .quiz-question-intent input[value=fantasy]').click()})()");
  await check('Adult-media categories save as fantasy without implying participation',
    "(()=>{const x=window.AfterDarkDirectQuizBridge.exportState(),i=window.AfterDarkAdultQuiz.findIndex(q=>q.dropdown);return x.multiAnswers[i].length===2&&x.questionIntents[i]==='fantasy'})()");
  await evaluate("(()=>{const state=window.AfterDarkDirectQuizBridge.exportState();state.qIndex=window.AfterDarkAdultQuiz.findIndex(q=>q.id===60);window.AfterDarkDirectQuizBridge.importState(state)})()");
  await check('Partner swapping belongs to Watching and group experiences and offers three independent gender choices',
    "(()=>{const d=document.querySelector('#quizCard');const q=d.querySelector('.quiz-group-question[open]');const n=[...q.querySelectorAll('.quiz-multi-option')].map(x=>x.textContent);return d.querySelector('.quiz-group-heading h2')?.textContent==='Watching & group experiences'&&q.dataset.questionId==='60'&&n.some(x=>x.includes('same gender'))&&n.some(x=>x.includes('different gender'))&&n.some(x=>x.includes('either or multiple genders'))})()");
  await evaluate("(()=>{const rows=[...document.querySelectorAll('#quizCard .quiz-group-question[open] .quiz-multi-option')];['same gender','different gender','either or multiple genders'].forEach(x=>rows.find(y=>y.textContent.includes(x)).querySelector('input').click());document.querySelector('#quizCard .quiz-group-question[open] .quiz-question-intent input[value=explore]').click()})()");
  await check('Partner gender preferences save individually without overwriting fantasy/exploration intent',
    "(()=>{const i=window.AfterDarkAdultQuiz.findIndex(q=>q.id===60),d=window.AfterDarkDirectQuizBridge.exportState();return d.multiAnswers[i].length===3&&d.questionIntents[i]==='explore'})()");
  await evaluate("(()=>{const state=window.AfterDarkDirectQuizBridge.exportState();state.qIndex=0;state.questionIntents[0]='explore';window.AfterDarkDirectQuizBridge.importState(state)})()");
  await check('Fantasy-versus-exploration selection is available separately in every question',
    "document.querySelectorAll('#quizCard .quiz-group-question .quiz-question-intent').length===4&&window.AfterDarkDirectQuizBridge.exportState().questionIntents[0]==='explore'");
  await evaluate("(()=>{const s=window.AfterDarkDirectQuizBridge.exportState();window.AfterDarkAdultQuiz.forEach((q,i)=>{if(!s.multiAnswers[i]?.length)s.multiAnswers[i]=[0]});s.qIndex=window.AfterDarkAdultQuiz.length;window.AfterDarkDirectQuizBridge.importState(s)})()");
  await check('All 69 direct questions show ranked results',"document.querySelector('.direct-answer-summary')!==null && document.querySelector('#quizCard .compare')!==null");
  await check('Quiz finishes and renders a personal reading shelf',"document.querySelector('#quizCard .compare')!==null&&document.querySelectorAll('#quizCard .result').length>=12");
  await check('Quiz shows specific interests with match percentages and explanation',"document.querySelectorAll('#quizCard .interest-result .interest-percentage').length>=12 && document.querySelector('.interest-disclaimer').textContent.includes('NOT scientifically validated probabilities') && [...document.querySelectorAll('#quizCard .interest-percentage')].every(el=>/%$/.test(el.textContent))");
  await check('Quiz offers private PDF and saves interests', "typeof window.InterestNotebook?.printQuiz==='function' && !![...document.querySelectorAll('#quizCard button')].find(b=>b.textContent.includes('Open Print / Save as PDF')) && !![...document.querySelectorAll('#quizCard button')].find(b=>b.textContent.includes('Open expanded report / Save as PDF')) && !!document.querySelector('#quizCard .interest-result button')");
  await check('Free-form ideas stay in the private quiz notebook, not in canonical or PDF reports',
    "(()=>{const d=window.AfterDarkCanonicalReport.buildData(),p=window.AfterDarkDetailedReport.build();return d.direct.personalIdeas.length===0&&document.querySelector('#quizCard .custom-interest-results')?.textContent.includes('whispering')&&p.querySelectorAll('.report-personal-idea').length===0&&!p.textContent.includes('private whispering')})()");
  await check('Specific acts selected in revised 32 questions are recorded independently of psychological guesses',
    "(()=>{const d=window.AfterDarkCanonicalReport.buildData();return d.direct.specificSelections.length>=32&&d.direct.specificSelections.some(x=>x.text)&&d.interests.some(x=>x.specificSelected>0)})()");


  await check('All 32 original paired questions retain corresponding psychological axes',"window.AfterDarkAdultQuiz.length===69 && window.AfterDarkPsychologyQuiz.length===32 && window.AfterDarkAdultQuiz.filter(q=>q.id<=32).every(q=>q.options.length===window.AfterDarkPsychologyQuiz[q.id-1].options.length && q.options.every((o,j)=>o.axes===window.AfterDarkPsychologyQuiz[q.id-1].options[j].axes))");
  const beforePair=await evaluate("JSON.stringify([...document.querySelectorAll('#quizCard .interest-result')].map(el=>el.querySelector('h3')?.textContent+'|'+el.querySelector('.interest-percentage')?.textContent))");
  await evaluate("document.querySelector('[data-tab=psych-quiz]').click()");
  await check('Psychological quiz has a separate non-explicit view',"document.querySelector('#psych-quiz').classList.contains('visible') && !!window.AfterDarkPsychQuizBridge && document.querySelector('#psychQuizCard button')?.textContent.includes('Start the psychology')");
  await evaluate("document.querySelector('#psychQuizCard button').click()");
  await check('Psychological quiz also supports selecting more than one answer',"document.querySelectorAll('#psychQuizCard input[type=checkbox]').length>=3");
  await evaluate("document.querySelectorAll('#psychQuizCard input[type=checkbox]')[0].click();document.querySelectorAll('#psychQuizCard input[type=checkbox]')[1].click()");
  await evaluate("([...document.querySelectorAll('[data-quiz-tools=psych] .ad-primary-actions button')].find(b=>b.textContent.includes('Save & leave'))).click()");
  await check('Psychology save and leave preserves chosen responses', "document.querySelector('#home').classList.contains('visible')&&JSON.parse(localStorage.getItem('afterdark_psychology_quiz_v1')).answers[0].length===2");
  await evaluate("document.querySelector('#afterdark-resume-place').click()");
  await check('Psychology resume restores saved question and both selections', "document.querySelector('#psych-quiz').classList.contains('visible')&&window.AfterDarkPsychQuizBridge.getProgress().position===0&&document.querySelectorAll('#psychQuizCard input:checked').length===2");
  await evaluate("document.querySelector('#psychQuizCard .quiz-question-more summary').click();document.querySelector('#psychQuizCard .quiz-question-more button').click()");
  await check('Psychology results preview does not mark quiz complete', "window.AfterDarkPsychQuizBridge.getProgress().position===0&&!window.AfterDarkPsychQuizBridge.getProgress().complete&&document.querySelector('#psychQuizCard .quiz-preview-return')!==null");
  await evaluate("([...document.querySelectorAll('[data-quiz-tools=psych] .ad-primary-actions button')].find(b=>b.textContent.includes('Resume'))).click()");
  await check('Psychology resume leaves preview and returns to saved selections', "window.AfterDarkPsychQuizBridge.getProgress().position===0&&document.querySelectorAll('#psychQuizCard input:checked').length===2");
  await evaluate("window.confirm=()=>true;([...document.querySelectorAll('[data-quiz-tools=psych] .ad-primary-actions button')].find(b=>b.textContent.includes('Reset quiz'))).click()");
  await check('Psychology reset clears only psychology answers, leaving direct quiz results intact', "window.AfterDarkPsychQuizBridge.getProgress().position===0&&window.AfterDarkPsychQuizBridge.getProgress().answered===0&&window.AfterDarkDirectQuizBridge.getProgress().answered===69");
  await evaluate("document.querySelectorAll('#psychQuizCard input[type=checkbox]')[0].click();document.querySelectorAll('#psychQuizCard input[type=checkbox]')[1].click()");
  for(let i=0;i<32;i++){
    await evaluate("(()=>{const btn=[...document.querySelectorAll('#psychQuizCard button')].find(b=>b.textContent.includes('Save & next')||b.textContent.includes('View shared interest shelf'));btn?.click();})()");
    if(i<31)await evaluate("document.querySelectorAll('#psychQuizCard input[type=checkbox]')[0]?.click()");
  }
  await check('Independent psychology responses identify specific adult interests and why',"document.querySelector('#psychQuizCard .psych-specific-bridge')!==null && document.querySelectorAll('#psychQuizCard .psych-specific-card').length>=8 && document.querySelector('#psychQuizCard .psych-specific-why')?.textContent.includes('You chose:')");
  await check('Psychology quiz shows unified shelf and comparison',"document.querySelector('#psychQuizCard .quiz-alignment')?.textContent.includes('32 of 32 comparable questions') && document.querySelectorAll('#psychQuizCard .interest-result').length>=12");
  const psychPair=await evaluate("JSON.stringify([...document.querySelectorAll('#psychQuizCard .interest-result')].map(el=>el.querySelector('h3')?.textContent+'|'+el.querySelector('.interest-percentage')?.textContent))");
  // The psychology quiz adds evidence, so rankings may change after completing it.
  // The two RESULT SCREENS must agree once both sets of answers are present.
  await evaluate("window.AfterDarkSharedQuizResults('quizCard')");
  const syncedPair=await evaluate("JSON.stringify([...document.querySelectorAll('#quizCard .interest-result')].map(el=>el.querySelector('h3')?.textContent+'|'+el.querySelector('.interest-percentage')?.textContent))");
  if(syncedPair!==psychPair)throw Error('Sexual and psychological result screens must display the same unified ranking');
  console.log('✓ Paired 32-question quizzes agree on identical selections and share the same PDF-ready interest report.');

  await check('Partner result sharing is available without exposing answers by default',
    "typeof window.AfterDarkPartnerShare?.open==='function' && document.querySelector('#share-results')!==null && document.querySelector('#partner-invitation')!==null");
  await evaluate("window.AfterDarkPartnerShare.open()");
  await check('Partner sharing starts with nothing selected',
    "document.querySelector('#share-results').classList.contains('visible') && !!window.AfterDarkPartnerShare.buildPack().error && document.querySelectorAll('#share-results .ps-options-grid .ps-check input:checked').length===0");
  await evaluate("document.querySelector('.ps-options-grid .ps-check input').click()");
  await check('Selected interest does not automatically expose psychology, private notes, scores or answers',
    "(()=>{const p=window.AfterDarkPartnerShare.buildPack().pack;return p?.interests.length===1&&p.themes.length===0&&p.answers.length===0&&!p.interests[0].personalNotes&&!p.interests[0].score&&!p.interests[0].psychology&&!p.interests[0].suggestions})()");
  await evaluate("document.querySelector('.ps-select-card .ps-detail-settings summary').click();[...document.querySelectorAll('.ps-select-card .ps-detail-choice input')].find(x=>x.parentNode.textContent.includes('Psychology explanation')).click()");
  await check('Opting into interest psychology adds only that selected explanation',
    "(()=>{const p=window.AfterDarkPartnerShare.buildPack().pack;return p.interests.length===1&&!!p.interests[0].psychology&&p.answers.length===0&&p.themes.length===0})()");
  await evaluate("document.querySelectorAll('#share-results .ps-section')[1].open=true;document.querySelectorAll('#share-results .ps-section')[1].querySelector('.ps-check input')?.click()");
  await evaluate("document.querySelectorAll('#share-results .ps-section')[2].open=true;document.querySelectorAll('#share-results .ps-section')[2].querySelector('.ps-check input')?.click()");
  await check('Only explicitly chosen psychology themes and answer excerpts enter partner payload',
    "(()=>{const p=window.AfterDarkPartnerShare.buildPack().pack;return p.interests.length===1&&p.themes.length===1&&p.answers.length===1&&!('note' in p.answers[0])&&p.answers[0].selection.length>0})()");
  await evaluate("[...document.querySelectorAll('#share-results .ps-actions button')].find(x=>x.textContent.includes('Create selected-results link')).click()");
  await check('A shareable partner link contains only an encoded custom selection, not full quiz state',
    "(()=>{const link=document.querySelector('#partner-share-link input')?.value;if(!link||!link.includes('#partner-results?data='))return false;const payload=window.AfterDarkPartnerShare.decode(link.split('data=')[1]);return payload?.interests.length===1&&payload.themes.length===1&&payload.answers.length===1&&!JSON.stringify(payload).includes('multiAnswers')&&!JSON.stringify(payload).includes('freeResponses')})()");
  await evaluate("(()=>{const frame=document.createElement('iframe');frame.id='selected-results-preview-test';frame.src=document.querySelector('#partner-share-link input').value;frame.hidden=true;document.body.append(frame)})()");
  let selectiveReady=false;
  for(let attempt=0;attempt<45;attempt++){
    selectiveReady=await evaluate("(()=>{const doc=document.getElementById('selected-results-preview-test')?.contentDocument;return !!doc?.querySelector('#partner-view.visible .ps-reader-heading')&&doc.querySelectorAll('.ps-reader-section').length===3&&doc.querySelectorAll('.ps-reader-section:first-of-type .ps-preview-card').length===1&&doc.querySelectorAll('.ps-reader-section .ps-preview-card').length===3})()");
    if(selectiveReady)break;
    await delay(100);
  }
  if(!selectiveReady)throw Error('Selective partner link did not render the exact chosen subset on a fresh page');
  await evaluate("document.querySelector('#selected-results-preview-test')?.remove();document.querySelectorAll('#share-results .ps-section')[3].open=true;document.querySelectorAll('#share-results .ps-section')[3].querySelector('.ps-check input')?.click()");
  await check('Partner selections cannot expose manual notebook ideas outside the quiz-derived report',
    "(()=>{const x=window.AfterDarkPartnerShare.buildPack().pack;return x&&Array.isArray(x.customIdeas)&&x.customIdeas.length===0&&!JSON.stringify(x).includes('private whispering')})()");
  await evaluate("document.querySelector('[data-tab=quiz]').click()");

  console.log('✓ Partner sharing previews and opens only explicitly selected interests, psychological themes and individual answers.');



  await check('Personal report includes tailored toy reading ideas; partner version keeps them private unless selected',
    "(()=>{const full=window.AfterDarkDetailedReport?.build?.(),partner=window.AfterDarkPartnerPDF?.build?.();return !!full?.textContent.includes('Sex toy guide · Ideas that fit my selected interests')&&!!full.querySelector('.report-boundaries')&&!!partner&&!partner.textContent.includes('Toy ideas I want to share')&&!!document.querySelector('#quizCard .partner-pdf-chooser input[value=toys]')&&!document.querySelector('#quizCard .partner-pdf-chooser input[value=toys]').checked})()");
  await check('Detailed PDF uses the same canonical answers and named interests in both quizzes',
    "(()=>{const d=window.AfterDarkCanonicalReport?.buildData?.(),r=window.AfterDarkDetailedReport?.build?.();return !!d && d.direct.answered===69 && d.psych.answered===32 && d.interests.length>=12 && r?.querySelectorAll('.report-interest').length===d.interests.length && !!r.querySelector('.report-cover-stats') && r.querySelector('.report-cover')?.textContent.includes('My Interests & Psychology Report')})()");
  await check('Editorial PDF groups interests and preserves expanded evidence and partner discussion guidance',
    "(()=>{const r=window.AfterDarkDetailedReport?.build?.();const p=r?.querySelector('.report-interest');return !!r?.classList.contains('report-editorial') && r.querySelectorAll('.report-cluster').length>=2 && !!r.querySelector('.report-glance') && !!r.querySelector('.report-theme-chart') && !!p?.querySelector('.report-lenses') && p.textContent.includes('Sexual-preferences quiz') && p.textContent.includes('Non-explicit psychology quiz') && p.textContent.includes('Specific ideas to reflect on') && p.textContent.includes('Discussing this topic with a partner') && p.querySelectorAll('.report-idea-list li').length>=2 && p.querySelectorAll('.report-evidence li').length>=1})()");
  await check('Personal Unwrapped report includes accessible visual results, evidence-aware categories and paired theme chart tables',
    "(()=>{const d=window.AfterDarkCanonicalReport.buildData(),r=window.AfterDarkDetailedReport.build(),p=r.querySelector('.report-visual-dashboard'),b=p?.querySelectorAll('.report-visual-completion-row'),status=p?.querySelectorAll('.report-visual-status-table tbody tr'),chart=p?.querySelectorAll('.report-visual-matrix tbody tr'),total=[...p.querySelectorAll('.report-visual-status-table tbody .report-visual-number')].reduce((a,x)=>a+Number(x.textContent),0);return !!p&&b?.length===2&&status?.length===4&&chart?.length>=2&&total===d.interests.length&&!!r.querySelector('.report-visual-footnote')&&!!document.querySelector('link[href*=report-visuals]')})()");
  await check('Personal visual report maps relationships between the two questionnaires and keeps detailed interpretations',
    "(()=>{const r=window.AfterDarkDetailedReport.build(),m=r.querySelector('.report-connection-map');return !!m&&m.querySelectorAll('.report-connection-lane').length>=2&&m.querySelectorAll('.report-connection-explanation p').length>=1&&r.querySelectorAll('.report-interest').length>=12})()");
  await check('Complete Unwrapped report displays all supported themes, nested connections and answer evidence',
    "(()=>{const data=window.AfterDarkCanonicalReport.buildData(),r=window.AfterDarkDetailedReport.build(),map=r.querySelector('.report-deep-connections');if(!map)return false;const named=data.interests.filter(x=>x.directSelection||x.specificSelected).length;const rows=map.querySelectorAll('.report-cross-matrix tbody tr'),pairs=map.querySelectorAll('.report-cross-pair-table tbody tr'),profiles=map.querySelectorAll('.report-cross-topic');return rows.length>=6&&pairs.length>=5&&profiles.length===named&&!!map.querySelector('.report-cross-interpret')&&!!map.querySelector('.report-cross-evidence')})()");
  await check('Selected partner PDF includes connection paths alongside full written report sections',
    "(()=>{const r=window.AfterDarkPartnerPDF.build();return !!r.querySelector('.report-connection-map .report-connection-lane')&&r.querySelectorAll('.partner-report-section').length>=4})()");
  await check('Partner comparison offers an on-device selective export and printable visual report',
    "!!document.querySelector('#uc-comparison #uc-export')&&!!document.querySelector('#uc-a[type=file]')&&!!document.querySelector('#uc-b[type=file]')&&!!document.querySelector('#uc-print[hidden]')");
  await evaluate("document.querySelector('#uc-export').open=true");
  await delay(100);
  await check('Partner export preselects nonsexual quiz highlights but requires opt-in for intimate interests and toys',
    "(()=>{const inputs=[...document.querySelectorAll('#uc-select .uc-check input[type=checkbox]')];return inputs.length>=8&&inputs.some(x=>x.checked)&&[...document.querySelectorAll('#uc-select .uc-check')].filter(l=>l.textContent.includes('personally selected')||l.textContent.includes('suggested theme')).every(l=>!l.querySelector('input')?.checked)&&[...document.querySelectorAll('#uc-select details')].filter(d=>d.textContent.includes('Optional toy information')).every(d=>[...d.querySelectorAll('input[type=checkbox]')].every(x=>!x.checked))})()");
  await evaluate("(()=>{const a={format:'unwrapped-shared-comparison-v1',version:1,from:'Alex',interests:[{title:'Shared curiosity',category:'Interests',status:'Marked Curious',description:'Selected for discussion',themes:[]}],themes:[{label:'Communication',description:'Communication notes'},{label:'Reflection',description:'Reflection notes'}],answers:[{quiz:'psych',question:'What helps you listen?',selection:['Asking questions'],intentLabel:''}]};const b={...a,from:'Sam',themes:[{label:'Communication',description:'Shared communication notes'},{label:'Novelty',description:'Novelty notes'}],answers:[{quiz:'psych',question:'What helps you listen?',selection:['Offering solutions'],intentLabel:''}]};for(const [id,pack] of [['uc-a',a],['uc-b',b]]){const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(pack)],id+'.json',{type:'application/json'}));document.getElementById(id).files=dt.files}document.querySelector('#uc-partner').click()})()");
  await delay(200);
  await check('A selected personal file creates a partner-facing report from one JSON upload',
    "(()=>{const r=document.querySelector('#uc-results');return !!r&&r.textContent.includes('A little more about Alex')&&r.textContent.includes('Communication')&&!document.querySelector('#uc-print').hidden&&document.body.classList.contains('print-unwrapped-solo')})()");
  await evaluate("document.querySelector('#uc-compare').click()");
  await delay(200);
  await check('Two partner reports reveal shared and distinct themes as connected nodes with explanatory advice',
    "(()=>{const r=document.querySelector('#uc-results');return !!r?.querySelector('.uc-dashboard')&&r.querySelectorAll('.uc-metric').length===4&&r.querySelectorAll('.uc-connection-row').length===2&&r.querySelectorAll('.uc-action-path').length>=2&&r.querySelectorAll('.uc-answer-comparison .uc-answer-pair').length===1&&r.textContent.includes('What your everyday answers may tell you together')&&r.querySelectorAll('.uc-result').length>=5&&document.querySelector('#uc-print').hidden===false&&r.textContent.includes('Communication')&&r.textContent.includes('One useful step this week')&&!!r.querySelector('.unwrapped-web-svg')})()");
  await check('Expanded PDF clearly distinguishes named interests from unconfirmed psychology suggestions',
    "(()=>{const d=window.AfterDarkCanonicalReport.buildData(),r=window.AfterDarkDetailedReport.build(),confirmed=d.interests.filter(i=>i.directSelection||i.specificSelected).length;return !!r.querySelector('.report-insight') && !!r.querySelector('.report-comparison') && !!r.querySelector('.unwrapped-web-svg') && !!r.querySelector('.unwrapped-web-playbook') && r.querySelectorAll('.report-interest[data-evidence=selected]').length===confirmed && r.querySelectorAll('.report-interest[data-evidence=suggested]').length===d.interests.length-confirmed && !!r.querySelector('.report-comparison-pair') && r.textContent.includes('not a probability')})()");
   await check('Live report has print styling for comparison and selection evidence',
    "!!document.querySelector('link[href*=report-upgrade]') && !!window.AfterDarkDetailedReport.build().querySelector('.report-comparison-columns')");
   await check('Suggestions use both quiz themes, diversify categories and exclude excluded interests',
     "(()=>{const d=window.AfterDarkCanonicalReport.buildData(),e=window.AfterDarkDiscovery.evaluate(d),topics=window.AfterDarkNotebookBridge.getTopics(),marks=window.AfterDarkNotebookBridge.getChoices();return e.eligible&&e.suggestions.length>=5&&e.categories.length>=2&&e.suggestions.every(x=>!marks[x.id]&&!topics.find(t=>t.id===x.id)?.warning)&&e.suggestions.every(x=>x.status.startsWith('Unconfirmed'))&&window.AfterDarkDetailedReport.build().querySelectorAll('.report-discover-card').length===e.suggestions.length})()");
   await check('New partner report automatically selects nonsexual quiz answers; intimate and toy disclosures are off',
     "(()=>{const root=document.querySelector('#new-partner-report');const switches=root?.querySelectorAll('.new-partner-toggle input')||[];const fields=root?.querySelectorAll('.new-partner-field textarea')||[];return !!window.AfterDarkNewPartnerReport&&switches.length===3&&switches[0].checked&&[...switches].slice(1).every(x=>!x.checked)&&fields.length===0&&!root.querySelector('.new-partner-preview:not([hidden])')})()");
   await evaluate("document.querySelector('#new-partner-report .new-partner-actions button:first-child').click()");
   await check('New partner report produces a nonsexual introduction directly from selected quiz answers',
     "(()=>{const x=window.AfterDarkNewPartnerReport.build();return x.textContent.includes('A few things worth knowing')&&x.textContent.includes('The answers behind this introduction')&&x.textContent.includes('The quick guide to getting to know me')&&!x.textContent.includes('Intimacy and what I choose to share')&&!x.textContent.includes('Specific toy topics I elected to share')&&!document.querySelector('#new-partner-report textarea')})()");
   await evaluate("document.querySelector('#new-partner-report .new-partner-actions button:last-child').click()");
   await check('New partner report refreshes optional choices after quizzes are completed',
     "(()=>{const areas=document.querySelectorAll('#new-partner-report .new-partner-choices');return areas.length===2&&[...areas].every(x=>x.querySelector('input[type=checkbox]'))})()");
   await evaluate("(()=>{const n=document.querySelector('#new-partner-report');const fields=n.querySelectorAll('.new-partner-choice input');const toggles=n.querySelectorAll('.new-partner-toggle input');if(!toggles[0].checked)toggles[0].click();if(!toggles[1].checked)toggles[1].click();const choices=n.querySelectorAll('.new-partner-choices');const sexual=[...choices[1]?.querySelectorAll('input[type=checkbox]')||[]];if(sexual[0]&&!sexual[0].checked)sexual[0].click();})()");
   await check('New partner report only discloses separately opted-in psych and sexual interests',
     "(()=>{const x=window.AfterDarkNewPartnerReport.build();return x.textContent.includes('The answers behind this introduction')&&x.textContent.includes('Intimacy and what I choose to share')&&x.querySelectorAll('.partner-report-card').length>=2&&!x.textContent.includes('Specific toy topics I elected to share')})()");
   await check('Selective partner PDF uses visual tables only for sections approved for sharing',
     "(()=>{const r=window.AfterDarkPartnerPDF.build();return !!r.querySelector('.report-visual-partner-progress')&&!!r.querySelector('.report-visual-matrix')&&!!r.querySelector('.report-visual-named .report-visual-table')&&!r.textContent.includes('My exact quiz answers')&&!r.textContent.includes('My personal notes')})()");
   await check('New-partner report requires no custom communication text and uses only quiz responses',
     "(()=>{const report=window.AfterDarkNewPartnerReport.build(),d=window.AfterDarkCanonicalReport.buildData();return !document.querySelector('#new-partner-report textarea')&&!!d?.psych?.questions?.length&&report.querySelectorAll('.partner-report-card').length>=2&&report.textContent.includes('My answer:')&&!report.textContent.includes('direct, calm communication during misunderstandings')})()");
   await check('Both personal and partner reports include the offline After Dark QR footer',
    "(()=>{const full=window.AfterDarkDetailedReport?.build?.(),partner=window.AfterDarkPartnerPDF?.build?.();return !!full?.querySelector('.afterdark-qr-section img[src^=\\\"data:image/png;base64,\\\"]')&&!!partner?.querySelector('.afterdark-qr-section img[src^=\\\"data:image/png;base64,\\\"]')&&partner.querySelector('.partner-report-cover')?.textContent.includes('Before you read')})()");
  await check('Partner report chooser defaults to protecting answers and private notes',
    "(()=>{const panel=document.querySelector('#quizCard .partner-pdf-chooser');const answers=panel?.querySelector('input[value=answers]');const notes=panel?.querySelector('input[value=notes]');const r=window.AfterDarkPartnerPDF?.build?.();return !!panel&&!!answers&&!answers.checked&&!!notes&&!notes.checked&&r.querySelectorAll('.partner-report-section').length===4&&!r.textContent.includes('My selected quiz answers')&&!r.textContent.includes('My own words')})()");
  // Diagnose the entire detailed PDF without relaxing any coverage requirement.
  const pdfCoverage=await evaluate("(()=>{const r=window.AfterDarkDetailedReport?.build?.(),css=[...document.styleSheets].some(s=>{try{return [...s.cssRules].some(x=>x.cssText.includes('print-detailed-report'))}catch{return false}});return {generated:!!r,appendixA:!!r?.textContent.includes('Appendix A'),appendixB:!!r?.textContent.includes('Appendix B'),interestProfiles:(r?.querySelectorAll('.report-interest').length||0)>=12,conversation:!!r?.textContent.includes('Making sense of this with a partner'),answers:r?.querySelectorAll('.report-answer')?.length||0,steps:r?.querySelectorAll('.report-step')?.length||0,printStyles:css}})()");
  if(!pdfCoverage.generated||!pdfCoverage.appendixA||!pdfCoverage.appendixB||!pdfCoverage.interestProfiles||!pdfCoverage.conversation||pdfCoverage.answers<94||pdfCoverage.steps!==6||!pdfCoverage.printStyles)throw Error('Detailed PDF coverage: '+JSON.stringify(pdfCoverage));
  console.log('✓ Detailed PDF retains both quiz appendices, answer evidence, six conversation steps and print styling.');

  await evaluate("[...document.querySelectorAll('#quizCard .interest-result button')].find(b=>b.textContent.includes('Save & explain'))?.click()");
  await check('Saved interests notebook opens and persists', "document.querySelector('#notebook')?.classList.contains('visible') && document.querySelectorAll('#notebook-content textarea').length>=5 && localStorage.getItem('afterdark_interest_notebook_v1')");
  await evaluate("(()=>{const entry=document.querySelector('.notebook-interest');const text=entry?.querySelector('textarea');if(text){text.value='I would like you to understand what this means to me';text.dispatchEvent(new Event('input',{bubbles:true}));}const cb=entry?.querySelector('.notebook-share-label input');cb?.click();document.querySelector('#notebook-content .notebook-actions button')?.click();})()");
  await check('Private invitation contains only selected notes', "document.querySelector('#notebook-output input')?.value.includes('#partner-view?data=') && document.querySelector('#notebook-status').textContent.includes('Unselected interests')");
  const invitedUrl=await evaluate("document.querySelector('#notebook-output input')?.value");
  if(typeof invitedUrl!=='string'||!invitedUrl.includes('#partner-view?data='))throw Error('After Dark selected invitation link missing');
  // Test the shared link in a same-origin iframe so the primary CDP
  // connection remains intact for subsequent After Dark regression checks.
  await evaluate("(()=>{const frame=document.createElement('iframe');frame.id='private-invite-test';frame.src="+JSON.stringify(invitedUrl)+";frame.hidden=true;document.body.append(frame)})()");
  let inviteReady=false;
  for(let attempt=0;attempt<45;attempt++){
    inviteReady=await evaluate("(()=>{const doc=document.getElementById('private-invite-test')?.contentDocument;return !!doc?.querySelector('#partner-view')?.classList.contains('visible') && !!doc?.querySelector('#partner-invitation')?.textContent.includes('I would like you to understand') && [...doc.querySelectorAll('#partner-invitation button')].some(b=>b.textContent.includes('listening'))})()");
    if(inviteReady)break;
    await delay(100);
  }
  if(!inviteReady)throw Error('Private partner invitation did not open with consent-based responses');
  await evaluate("document.querySelector('#private-invite-test')?.remove()");
  console.log('✓ After Dark notebook saves, creates selective share links, supports private PDF printing and opens a partner invitation.');

  await evaluate("document.querySelector('[data-tab=psych]').click()");
  await check('Psychology section renders all lenses',"document.querySelectorAll('#lenses .card').length>=10");
  await evaluate("document.querySelector('[data-tab=ideas]').click();document.querySelector('#drawIdea').click()");
  await check('Idea Lab has exactly one visible generate combination button',
    "(()=>{const controls=document.querySelector('.freak-picker-actions');return controls?.querySelectorAll('button').length===1&&document.querySelector('#drawIdea')?.textContent.includes('Random Combination')&&document.querySelectorAll('[data-idea-launch]').length===1})()");
  await check('Idea Lab draws usable cards',"document.querySelector('#ideaResult h3')?.textContent!=='Choose a theme, then draw a card.'");
  await check('Idea Lab uses 48 curated scenarios with every mood and intensity represented',"(()=>{const b=window.UnwrappedSpecificIdeaBank||[];const themes=['connection','power','story','sensory','toys','trust'];return b.length===48&&new Set(b.map(x=>x.id)).size===48&&themes.every(t=>[2,5,8,10].every(n=>b.filter(x=>x.theme===t&&x.tier===n).length===2))})()");
  await check('Idea Lab produces a named activity, specific preparation, timing and three usable steps',"(()=>{const r=document.querySelector('#ideaResult');return r.dataset.ideaType==='specific'&&!!r.querySelector('.freak-idea-time')&&!!r.querySelector('.freak-idea-act')&&r.querySelectorAll('.freak-idea-steps li').length===6&&r.textContent.includes('Prepare this')&&r.textContent.includes('Exactly what to do')&&r.textContent.includes('Boundaries and safer choices')})()");
  await evaluate("document.querySelector('#mood').value='toys';document.querySelector('#freak-level').value='8';document.querySelector('#freak-level').dispatchEvent(new Event('input',{bubbles:true}));window.UnwrappedFreakPicker.generate('toy')");
  await check('Higher Freak Level toy prompt integrates the chosen device into a precise action',"(()=>{const r=document.querySelector('#ideaResult'),pair=r.querySelector('.freak-idea-toys .freak-toy-pair');return !!pair&&!!pair.querySelector('.freak-toy-action')&&!!pair.querySelector('h5')&&pair.querySelector('.freak-toy-action').textContent.includes(pair.querySelector('h5').textContent)&&r.textContent.includes('Safety:')&&r.querySelectorAll('.freak-idea-steps li').length===6})()");
  await evaluate("window.UnwrappedFreakPicker.generate('full')");
  await check('Full Combination creates two complete, separate specific acts and two matching toy explanations',"(()=>{const r=document.querySelector('#ideaResult');return r.querySelectorAll('.freak-idea-act').length===2&&r.querySelectorAll('.freak-idea-steps li').length===6&&r.querySelectorAll('.freak-toy-pair').length===2&&r.textContent.includes('Act 1')&&r.textContent.includes('Act 2')})()");
  await evaluate("document.querySelector('#freak-level').value='10';document.querySelector('#freak-level').dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#mood').value='trust';window.UnwrappedFreakPicker.generate('idea')");
  await check('Highest Freak Level gives a concrete, advanced scenario rather than a generic discussion',"(()=>{const r=document.querySelector('#ideaResult');return r.dataset.ideaType==='specific'&&r.textContent.includes('FREAK LEVEL 10/10')&&r.querySelectorAll('.freak-idea-steps li').length===6&&!!r.querySelector('.freak-idea-time')})()");
  await evaluate("document.querySelector('#freak-no-penetration').checked=true;document.querySelector('#mood').value='toys';window.UnwrappedFreakPicker.generate('toy')");
  await check('No-penetration limit excludes harness scenarios and still returns an actionable idea',"(()=>{const r=document.querySelector('#ideaResult');return !!r.querySelector('.freak-idea-act')&&!/harness fitting|strap-on role-reversal/i.test(r.querySelector('h3').textContent)&&r.querySelectorAll('.freak-idea-steps li').length===6})()");
  await evaluate("document.querySelector('#freak-no-penetration').checked=false");

  await evaluate("document.querySelector('[data-tab=chat]').click();document.querySelector('[data-ask]').click()");
  await check('Ask Mira responds to suggestions',"document.querySelectorAll('#chatWindow .bubble').length>=3");
  const focusedAnswer=await evaluate("respond('I like being fucked by a strapon as a male. Why?')");
  if(!/strap-on penetration|prostate-area stimulation/i.test(focusedAnswer)||/exhibition|voyeurism/i.test(focusedAnswer))throw Error('Ask Mira returned irrelevant topic for the strap-on question');
  console.log('✓ Ask Mira explains strap-on preference without false exhibitionism matches.');

  await check('Expanded Atlas includes 190+ interests',"topics.length>=185 && !!topics.find(t=>t.name==='Aftercare planning') && !!topics.find(t=>t.name==='Edging and delayed gratification')");
  const fuzzyAnswers=await evaluate("JSON.stringify({typo:respond('why do I like peggin'),slang:respond('why am I into good girl'),context:respond('how to explain praise to my partner'),short:respond('stockings'),broad:respond('why does someone like receiving praise')})");
  const fuzzy=JSON.parse(fuzzyAnswers);
  if(!/strap-on|pegging/i.test(fuzzy.typo)||/could not match/i.test(fuzzy.typo))throw Error('Ask Mira failed typo-tolerant peggin search');
  if(!/praise/i.test(fuzzy.slang)||/could not match/i.test(fuzzy.slang))throw Error('Ask Mira failed everyday wording for praise');
  if(!/partner|listen|permission|participat/i.test(fuzzy.context)||!/praise/i.test(fuzzy.context))throw Error('Ask Mira failed context-aware partner guidance');
  if(!/stockings|hosiery/i.test(fuzzy.short))throw Error('Ask Mira failed keyword-only interest lookup');
  if(!/praise/i.test(fuzzy.broad))throw Error('Ask Mira failed psychology-focused why question');
  console.log('✓ Ask Mira tolerates typos, everyday phrases, short keywords, partner questions and expands its topic library.');
  const lightChat=await evaluate("JSON.stringify({random:respond('tell me something random'),greeting:respond('hello'),help:respond('what can you do'),joke:respond('tell me a joke'),another:respond('another')})");
  const light=JSON.parse(lightChat);
  if(!/random|octopus|wombat|Venus|berry|rain|tower/i.test(light.random)||!/hey|here|chat/i.test(light.greeting)||!/on-device|reference library/i.test(light.help)||!/why|calendar|elevator|spreadsheet|friend/i.test(light.joke)||!light.another||/I.m not sure|which topic/.test(light.another))
    throw Error('Mira everyday conversation or random request returned an unrelated library match');
  await evaluate("document.querySelector('#chatText').value='something random';document.querySelector('#askForm button').click();document.querySelector('#chatText').value='another';document.querySelector('#askForm button').click()");
  await check('Mira handles random messages and natural follow-ups without an unrelated topic',
    "(()=>{const bubbles=[...document.querySelectorAll('#chatWindow .bubble')];return bubbles.length>=7&&!/I'm not sure which topic|did you mean|exhibitionism/i.test(bubbles.slice(-2).map(x=>x.textContent).join(' '))})()");


  const unmatched=await evaluate("respond('Why am I interested in velociraptor-shaped pottery?')");
  if(!/could not match|not match|confidently|not sure|try saying it another way/i.test(unmatched)||/exhibition/i.test(unmatched))throw Error('Ask Mira guessed an irrelevant answer rather than asking for detail');
  console.log('✓ Ask Mira declines irrelevant lexical matches.');
  await evaluate("document.querySelector('#chatText').value='Why do I like receiving strap-on penetration?';document.querySelector('#askForm button').click()");
  await check('Ask Mira shows a relevant on-device answer',"document.querySelector('#chatWindow .bubble:last-child').textContent.includes('strap-on')");

  await evaluate("document.querySelector('[data-tab=guide]').click()");
  await check('Resources FAQ is interactive',"document.querySelectorAll('#faq details').length>=25");

  await evaluate("document.querySelector('[data-tab=howto]').click()");
  await check('Orgasm-only library opens with 18 guides',"document.querySelector('#howto')?.classList.contains('visible') && document.querySelectorAll('#howto-guide-grid .howto-guide-card').length===18 && document.querySelector('#howto-category option')?.textContent==='All guides'");
  await check('All guides are specifically about orgasm',"window.AfterDarkIntimacyGuides.guides.length===18 && window.AfterDarkIntimacyGuides.guides.every(g=>/orgasm/i.test(g.title+' '+g.subtitle+' '+g.facts)) && !window.AfterDarkIntimacyGuides.guides.some(g=>['squirting','communication','toys','sexual-health'].includes(g.id))");
  await check('Orgasm guides offer practical steps without repetitive partner scripts',"window.AfterDarkIntimacyGuides.guides.every(g=>g.steps.length===5 && !('partner' in g)) && document.querySelector('#howto .lead')?.textContent.includes('starting approach') && document.querySelector('#howto .note')?.textContent.includes('withdraws consent')");

  await evaluate("document.querySelector('#howto [data-guide-open=vaginal-orgasm]').click()");
  await check('Internal vaginal orgasm guide includes practical steps, nuance, sources and safety',"document.querySelector('#howto-guide-detail').hidden===false && document.querySelector('#howto-guide-detail h2')?.textContent.includes('vaginal') && document.querySelectorAll('#howto-guide-detail ol li').length>=4 && document.querySelectorAll('#howto-guide-detail .howto-guide-sources a[href^=https]').length>=2 && document.querySelector('#howto-guide-detail').textContent.includes('clitoral')");
  await check('Orgasm detail has a getting-started heading without scripted partner coaching',"document.querySelector('#howto-guide-detail .howto-guide-steps h3')?.textContent.includes('practical way to get started') && !document.querySelector('#howto-guide-detail .howto-guide-partner')");

  await evaluate("document.querySelector('#howto [data-guide-open=nipple-pleasure]').click()");
  await check('Nipple orgasm guide remains available',"document.querySelector('#howto-guide-detail h2')?.textContent.includes('Nipple') && document.querySelector('#howto-guide-detail').textContent.includes('scientifically established')");
  await evaluate("document.querySelector('#howto [data-guide-open=testicular-orgasm]').click()");
  await check('Testicular orgasm guide describes scrotal sensitivity and safe limits',"document.querySelector('#howto-guide-detail h2')?.textContent.includes('testicular') && document.querySelector('#howto-guide-detail').textContent.includes('testicles')");
  await evaluate("document.querySelector('#howto-search').value='pelvic';document.querySelector('#howto-search').dispatchEvent(new Event('input',{bubbles:true}))");
  await check('Orgasm guide search filters correctly',"document.querySelectorAll('#howto-guide-grid .howto-guide-card').length>=1 && document.querySelectorAll('#howto-guide-grid .howto-guide-card').length<18");
  await evaluate("document.querySelector('#howto-search').value='';document.querySelector('#howto-search').dispatchEvent(new Event('input',{bubbles:true}))");
  await check('Ask Mira answers orgasm questions with new guides',"respond('how do nipple orgasms work').includes('Nipple') && respond('how can vaginal orgasm work').includes('vaginal') && respond('how does testicular orgasm work').includes('testicular')");
  await evaluate("document.querySelector('.od-ribbon-nav [data-tab=home]').click();document.querySelector('.uw-nav-group-learn summary').click();document.querySelector('.uw-nav-group-learn [data-tab=howto]').click();document.querySelector('#howto [data-guide-open=vaginal-orgasm]').click()");
  await check('Ribbon guides link opens internal vaginal guide',"document.querySelector('#howto').classList.contains('visible') && !document.querySelector('#howto-guide-detail').hidden && document.querySelector('#howto-guide-detail h2')?.textContent.includes('vaginal')");
  await evaluate("document.querySelector('[data-tab=toys]').click()");
  await check('Unwrapped 68-category toy explorer highlights strap-ons and anatomical suitability',
    "(()=>{const lib=window.UnwrappedToyLibrary,types=lib?.types||[],cards=document.querySelectorAll('#toy-grid [data-toy-open]'),detail=document.querySelector('#toy-detail'),focus=document.querySelector('#toy-body-focus');if(!document.querySelector('#toys')?.classList.contains('visible')||types.length!==68||cards.length!==12||types.some(x=>x.uses.length<4)||!focus||types.some(x=>!lib.bodyUses(x.id)?.male?.note||!lib.bodyUses(x.id)?.female?.note))return false;focus.value='male';focus.dispatchEvent(new Event('change',{bubbles:true}));const male=document.querySelector('#toy-grid .toy-card-body-note')?.textContent.includes('Male anatomy');focus.value='female';focus.dispatchEvent(new Event('change',{bubbles:true}));const female=document.querySelector('#toy-grid .toy-card-body-note')?.textContent.includes('Female anatomy');focus.value='both';focus.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#toy-grid [data-toy-open]').click();return male&&female&&!detail.hidden&&detail.querySelectorAll('li').length>=4&&detail.querySelectorAll('.toy-body-cell').length===3&&detail.textContent.includes('Male anatomy')&&detail.textContent.includes('Female anatomy')&&detail.textContent.includes('partner')&&detail.textContent.includes('safety')})()");
  await check('Toy suggestions use direct interests and protect fantasy-only answers',
    "(()=>{const rec=window.UnwrappedToyLibrary?.recommend;if(!rec)return false;const none=rec({direct:{specificSelections:[]},interests:[{name:'Nipple interest',directSelection:0,specificSelected:false}]});const wish=rec({direct:{specificSelections:[{text:'Strap-on play',intent:'fantasy',questionNumber:1}]},interests:[{name:'Strap-on play',specificSelected:true,directSelection:0}]});const excluded=rec({direct:{specificSelections:[{text:'Anal play interests me',intent:'explore',questionNumber:1},{text:'Anal play is not for me',intent:'explore',questionNumber:2}]}});return none.length===0&&wish.some(x=>x.id==='harness')&&wish.every(x=>x.mode.includes('Fantasy-only'))&&!excluded.some(x=>x.id==='anal-plug')})()");
  await evaluate("document.querySelector('#toy-detail [data-toy-save]').click()");
  await check('A toy guide can be saved privately without changing quiz answers',"window.UnwrappedToyExplorer.saved().length===1&&!!document.querySelector('#toy-reading-list .toy-shelf-card')");
  await evaluate("document.querySelector('#toy-detail [data-toy-add-compare]').click()");
  await check('Selected toy types can be compared on anatomy, safety and care',"window.UnwrappedToyExplorer.comparison().length===1&&document.querySelector('#toy-comparison .toy-compare-table')?.textContent.includes('Safety')");
  await evaluate("document.querySelector('[data-toy-quick-group=\"Comfort & accessibility\"]').click()");
  await check('Accessible devices have a working beginner category filter',"document.querySelector('#toy-filter').value==='Comfort & accessibility'&&document.querySelectorAll('#toy-grid [data-toy-open]').length>=2");
  await evaluate("document.querySelector('[data-toy-quick-group=\"\"]').click();document.querySelector('#toy-show-all').click()");
  await check('The entire expanded sex toy library can be opened',"document.querySelectorAll('#toy-grid [data-toy-open]').length===68&&document.querySelectorAll('#toy-education-hub .toy-education-card').length>=6&&document.querySelectorAll('#toy-checklist input').length>=8");
  await evaluate("document.querySelector('#toy-show-all').click()");
  await check('Sixty-eight toy entries are navigable without forcing mobile users to scroll them all',"document.querySelectorAll('#toy-grid [data-toy-open]').length===12");
  await evaluate("document.querySelector('[data-toy-quick-group=\"Strap-ons & harnesses\"]').click()");
  await check('Strap-ons have a one-click category with eight distinct real devices',"(()=>{const list=[...document.querySelectorAll('#toy-grid [data-toy-open]')];return document.querySelector('#toy-filter').value==='Strap-ons & harnesses'&&list.length>=8&&list.some(x=>x.textContent.includes('Strap-on starter kit'))&&list.some(x=>x.textContent.includes('Hollow strap-on'))&&list.some(x=>x.textContent.includes('Harness-free'))})()");
  await evaluate("document.querySelector('#toy-search').value='strap-on';document.querySelector('#toy-search').dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#toy-filter').value='';document.querySelector('#toy-filter').dispatchEvent(new Event('change',{bubbles:true}))");
  await check('Searching strap-on reveals exact named types, not vague harness-only descriptions',"document.querySelector('#toy-grid').textContent.includes('Strap-on starter kit')&&document.querySelector('#toy-grid').textContent.includes('Hollow strap-on')");
  await evaluate("document.querySelector('[data-tab=ideas]').click()");
  await check('Idea Lab offers him/her/together selectors linked to real catalog',"(()=>{const api=window.UnwrappedToyIdeas;return !!api&&document.querySelector('#toy-idea-him').options.length>=15&&document.querySelector('#toy-idea-her').options.length>=15&&document.querySelectorAll('[data-toy-idea-mode]').length===3})()");
  await check('Standalone idea generator remains connected to the Freak Level engine',
    "(()=>{const button=document.querySelector('#drawIdea');if(!button||!window.UnwrappedFreakPicker)return false;document.querySelector('#mood').value='toys';document.querySelector('#freak-level').value='8';button.click();const result=document.querySelector('#ideaResult');return result?.dataset.ideaType==='specific'&&result.querySelectorAll('.freak-idea-steps li').length===6&&result.textContent.includes('FREAK LEVEL 8/10')})()");
  await evaluate("document.querySelector('#toy-idea-him').value='strap-starter';document.querySelector('#toy-idea-him').dispatchEvent(new Event('change',{bubbles:true}))");
  await check('Changing the Him toy selector immediately updates the result without a Generate click',
    "document.querySelector('#toy-idea-output')?.textContent.includes('Strap-on starter kit')&&document.querySelector('#toy-idea-output')?.textContent.includes('Body suitability')");
  await evaluate("document.querySelector('#toy-idea-him').value='strap-starter';document.querySelector('#toy-idea-her').value='strap-starter';document.querySelector('[data-toy-idea-mode=him]').click()");
  await check('For Him names the selected strap-on, fit and safe-use notes',"(()=>{const text=document.querySelector('#toy-idea-output').textContent;return text.includes('Strap-on starter kit')&&text.includes('Body suitability')&&text.includes('Safety, materials and compatibility')})()");
  await evaluate("document.querySelector('[data-toy-idea-mode=her]').click()");
  await check('For Her shows separately suitable strap-on guidance',"document.querySelector('#toy-idea-output').textContent.includes('Strap-on starter kit')&&document.querySelector('#toy-idea-output h4')?.textContent.includes('her')");
  await evaluate("document.querySelector('#toy-idea-her').value='grinding-pad';document.querySelector('#toy-idea-her').dispatchEvent(new Event('change',{bubbles:true}))");
  await check('Changing the Her toy selector updates the paired result automatically',
    "(()=>{const root=document.querySelector('#toy-idea-output');return root?.querySelectorAll('.unwrapped-toy-idea-recommendation').length===2&&root?.textContent.includes('Strap-on starter kit')&&root?.textContent.includes('External grinding')})()");
  await evaluate("document.querySelector('#toy-idea-her').value='grinding-pad';document.querySelector('[data-toy-idea-mode=together]').click()");
  await check('Combine Both builds two different, consent-based options, without assuming the same anatomy',"(()=>{const root=document.querySelector('#toy-idea-output');return root.querySelectorAll('.unwrapped-toy-idea-recommendation').length===2&&root.textContent.includes('Strap-on starter kit')&&root.textContent.includes('External grinding')&&root.textContent.includes('does not')&&root.querySelectorAll('.unwrapped-toy-idea-safety p').length===2})()");
  console.log('✓ Unwrapped 68 categories, eight strap-on styles, him/her/together toy ideas and explicit safe-use context passed.');
  console.log('✓ After Dark offers 18 orgasm-specific articles, practical steps, anatomy, sources and Ask Mira answers.');

  // Retired sample downloads must not be advertised; the guide links to real tools.
  const samples=await navigate(site+'/after-dark/report-samples/');
  const guideCheck=await samples.evaluate("(()=>{const s=document.body.innerText,links=[...document.querySelectorAll('a[href]')].map(x=>x.getAttribute('href'));return s.includes('Create or upload a report')&&s.includes('Private backup')&&s.includes('Selected report')&&links.includes('/after-dark/#notebook')&&!document.querySelector('[data-sample-download]')&&links.includes('/after-dark/report-samples/complete-rowan-current-partner-report.pdf')&&links.includes('/after-dark/report-samples/complete-rowan-prospective-partner-report.pdf')&&links.includes('/after-dark/report-samples/complete-rowan-ellis-comparison.pdf')&&!links.some(x=>/sample-pdf\.js/.test(x))})()");
  if(!guideCheck)throw Error('Fictional partner samples or report file guide are missing');
  console.log('✓ Genuine fictional partner and prospective-partner sample links alongside export/import guidance.');
  const generatedFullReports=await samples.evaluate("(async()=>{for(const name of ['rowan','ellis','rowan-current-partner','rowan-prospective-partner']){const filename=name==='rowan'||name==='ellis'?'complete-'+name+'-personal-report.pdf':'complete-'+name+'-report.pdf';const response=await fetch('/after-dark/report-samples/'+filename,{cache:'no-store'});if(!response.ok)return false;const file=await response.arrayBuffer();if(file.byteLength<6000||new TextDecoder().decode(file.slice(0,5))!=='%PDF-')return false;}return true})()");
  if(!generatedFullReports)throw Error('Both completed fictional-person PDFs must be present in the release');
  console.log('✓ Rowan and Ellis complete 101-question fictional-person PDFs are downloadable.');

  const lab=await navigate(site+'/after-dark/psychology-lab/');
  await checkLab(lab.evaluate);
  // The homepage nonsense button must generate a genuinely different result.
  const home=await navigate(site+'/');
  const trackingReady=await home.evaluate("window.dataLayer?.some(x=>x?.event==='gtm.js') && [...document.scripts].some(s=>s.src.includes('googletagmanager.com/gtm.js?id=GTM-TQRDB5KL'))");
  if(!trackingReady)throw Error('Homepage Google Tag Manager failed to initialize');
  console.log('✓ GTM initializes on both the homepage and After Dark.');
  // The older "check" helper is bound to the After Dark tab, which was closed
  // when we navigated to the homepage. Always query the CURRENT home tab.
  const checkHomepage=async (desc,js)=>{
    const result=await home.evaluate(js);
    if(!result)throw Error('Candy Land homepage regression: '+desc);
    console.log('✓',desc);
  };
  await checkHomepage('Homepage navigation leads to each directory section',
    "[...document.querySelectorAll('.main-nav a')].length === 4 && [...document.querySelectorAll('.main-nav a')].every(a => document.getElementById(a.hash.slice(1)))");
  await checkHomepage('Experiences and things have separate entry points and the FM-1 installer is linked',
    `!!document.querySelector('a[href="/freebies/?view=experiences"]') && !!document.querySelector('a[href="/freebies/?view=things"]') && !!document.querySelector('a[href="/liquid-wave/install/"]')`);
  const arnAudit=await home.evaluate("(()=>{const bar=document.querySelector('#nonsense.nonsense-report'),ticker=bar?.querySelector('.nonsense-report-ticker'),brand=bar?.querySelector('#nonsense-heading'),open=bar?.querySelector('.nonsense-report-open'),destination=document.querySelector('#absurder-report-destination'),detail=destination?.querySelector('#nonsense-story-detail');return {bar:!!bar,ticker:!!ticker,brand:brand?.textContent,openText:open?.textContent,read:!!open?.textContent.includes('Read full story'),destination:destination?.textContent?.slice(0,110),detailHidden:detail?.hidden,height:ticker?.getBoundingClientRect().height,viewport:bar?.querySelector('.nonsense-report-viewport')?.getBoundingClientRect().width}})()");
  console.log('ARN ticker audit:',JSON.stringify(arnAudit));
  await checkHomepage('Absurdity Report permanently open at the bottom; no ARN ticker branding',
    "(()=>{const bar=document.querySelector('#nonsense.nonsense-report'),ticker=bar?.querySelector('.nonsense-report-ticker'),brand=bar?.querySelector('#nonsense-heading'),open=bar?.querySelector('.nonsense-report-open'),destination=document.querySelector('#absurder-report-destination'),detail=destination?.querySelector('#nonsense-story-detail'),footer=document.querySelector('.home-footer');return !!bar&&!!ticker&&!bar.querySelector('.nonsense-report-brand')&&!brand?.textContent.includes('ARN NEWS')&&!!open?.textContent.includes('Read full story')&&!!destination?.textContent.includes('THE ABSURDITY REPORT')&&detail?.hidden===false&&!!detail.querySelector('h3')&&!!footer&&Boolean(destination.compareDocumentPosition(footer)&Node.DOCUMENT_POSITION_FOLLOWING)})()");
  await checkHomepage('ARN headline scroll is slow, legible and has an explicit pause button',
    "(()=>{const ticker=document.querySelector('#nonsense'),marquee=ticker?.querySelector('.nonsense-report-marquee'),text=marquee?.querySelector('span'),pause=ticker?.querySelector('.nonsense-report-pause');return !!pause&&!!marquee&&!!text&&parseFloat(getComputedStyle(text).fontSize)>=15&&parseFloat(getComputedStyle(marquee).animationDuration)>=40&&ticker.getAttribute('data-ticker-paused')==='false'&&pause.getAttribute('aria-pressed')==='false'})()");
  await home.evaluate("document.querySelector('#nonsense .nonsense-report-pause').click()");
  await delay(90);
  await checkHomepage('ARN pause button actually freezes the moving headline',
    "document.querySelector('#nonsense').dataset.tickerPaused==='true'&&document.querySelector('#nonsense .nonsense-report-pause').getAttribute('aria-pressed')==='true'&&getComputedStyle(document.querySelector('#nonsense .nonsense-report-marquee')).animationPlayState==='paused'");
  await home.evaluate("document.querySelector('#nonsense .nonsense-report-pause').click()");
  await delay(90);
  await home.command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const arnMobileAudit=await home.evaluate("(()=>{const ticker=document.querySelector('#nonsense'),bar=ticker?.querySelector('.nonsense-report-ticker'),h=ticker?.querySelector('.nonsense-report-open'),v=ticker?.querySelector('.nonsense-report-viewport'),txt=ticker?.querySelector('.nonsense-report-marquee>span'),brand=ticker?.querySelector('.nonsense-report-brand'),ctrl=ticker?.querySelector('.nonsense-report-pause');return {innerWidth,scrollWidth:document.documentElement.scrollWidth,tickerWidth:ticker?.getBoundingClientRect().width,tickerHeight:ticker?.getBoundingClientRect().height,barWidth:bar?.getBoundingClientRect().width,barHeight:bar?.getBoundingClientRect().height,headWidth:h?.getBoundingClientRect().width,headHeight:h?.getBoundingClientRect().height,viewportWidth:v?.getBoundingClientRect().width,headlineSize:txt?getComputedStyle(txt).fontSize:null,pause:!!ctrl,brandWidth:brand?.getBoundingClientRect().width,columns:bar?getComputedStyle(bar).gridTemplateColumns:null,overflowX:bar?getComputedStyle(bar).overflowX:null}})()");
  console.log('ARN mobile ticker audit:',JSON.stringify(arnMobileAudit));
  const tickerMobile=await home.evaluate("(()=>{const t=document.querySelector('#nonsense'),h=t?.querySelector('.nonsense-report-open'),v=t?.querySelector('.nonsense-report-viewport'),txt=t?.querySelector('.nonsense-report-marquee>span'),r=h?.getBoundingClientRect();return !!t&&!!h&&!!v&&!!txt&&r?.width>=315&&r?.height>=48&&v.getBoundingClientRect().width>=220&&parseFloat(getComputedStyle(txt).fontSize)>=15&&!!t.querySelector('.nonsense-report-pause')&&document.documentElement.scrollWidth<=innerWidth+4})()");
  await home.command('Emulation.clearDeviceMetricsOverride');
  if(!tickerMobile)throw Error('ARN headline strip is too cramped or clipped on a 390px phone');
  await home.evaluate("window.scrollTo(0,0);document.querySelector('#nonsense .nonsense-report-open').click()");
  await delay(220);
  const scrolledToArticle=await home.evaluate("(()=>{const target=document.querySelector('#absurder-report-destination');return !!target&&document.activeElement===target&&window.scrollY>0})()");
  if(!scrolledToArticle)throw Error('ARN ticker should scroll and focus the lower Absurdity Report destination');
  const storyOpen=await home.evaluate("(()=>{const destination=document.querySelector('#absurder-report-destination'),panel=destination?.querySelector('#nonsense-story-detail');return panel?.hidden===false&&!!panel.querySelector('h3')&&!!panel.querySelector('.nonsense-generate')&&destination.textContent.includes('THE ABSURDITY REPORT')})()");
  if(!storyOpen)throw Error('Ticker click must open the full article inside the lower Absurdity Report section');
  const beforeStory=await home.evaluate("document.querySelector('#absurder-report-destination .nonsense-news-article').textContent");
  await home.evaluate("document.querySelector('#absurder-report-destination .nonsense-generate').click()");
  const afterStory=await home.evaluate("document.querySelector('#absurder-report-destination .nonsense-news-article').textContent");
  if(beforeStory===afterStory)throw Error('Next Story must change the lower report article');
  const storyStillOpen=await home.evaluate("document.querySelector('#absurder-report-destination #nonsense-story-detail')?.hidden===false&&!document.querySelector('#absurder-report-destination .nonsense-report-close')");
  if(!storyStillOpen)throw Error('The Absurdity Report must remain open without a Close Story control');
  await checkHomepage('Trace opens from its own research card',
    "(()=>{const card=document.querySelector('#research a[href=\"/osint-academy/\"]');return !!card&&card.textContent.includes('TRACE')&&!card.querySelector('.candyland-unwrapped-feature-body')&&!card.querySelector('.candyland-multiplayer-tag')})()");
  await checkHomepage('Unwrapped is absent from homepage links, shelves and the app install directory',
    "(()=>{const links=[...document.querySelectorAll('a[href]')];return !links.some(link=>link.pathname.startsWith('/after-dark/')||link.hostname==='theunwrapping.com')&&!document.querySelector('.candyland-play-shelf-discovery,.candyland-unwrapped-feature-card,.candyland-unwrapped-promo')&&![...document.querySelectorAll('.candyland-install-card')].some(card=>/unwrapped/i.test(card.textContent))})()");
  console.log('✓ The Absurdity Report stays open with a working ticker.');

  // Wonder Index is deliberately brief on its landing page; ideas,
  // live research and real-data correlations each have a separate destination.
  const wonder=await navigate(site+'/curiosity/');
  const wonderReady=await wonder.evaluate("(()=>{const root=document.querySelector('main.wonder-landing'),doors=root?.querySelectorAll('.wonder-doorway'),links=[...doors||[]].map(x=>x.getAttribute('href'));return !!window.WonderIndexLanding&&!!root&&doors?.length===3&&links.includes('/curiosity/ideas/')&&links.includes('/curiosity/research/')&&links.includes('/curiosity/correlations/')&&root.querySelectorAll('.wonder-featured-story').length===1&&!root.querySelector('#ideas-grid')&&!root.querySelector('#corr-first')})()");
  if(!wonderReady)throw Error('Wonder Index landing must show one featured story and links to three independent pages, not a scroll wall');
  const featuredBefore=await wonder.evaluate("document.querySelector('#home-feature-heading').textContent");
  await wonder.evaluate("document.querySelector('#home-feature-next').click()");
  const rotated=await wonder.evaluate("document.querySelector('#home-feature-heading').textContent!=="+JSON.stringify(featuredBefore)+"&&document.querySelector('#home-feature-link').getAttribute('href').startsWith('/curiosity/ideas/?story=')");
  if(!rotated)throw Error('Wonder Index one-at-a-time story carousel does not rotate or open an individual article');
  await wonder.evaluate("document.querySelector('#home-feature-pause').click()");
  const wonderPaused=await wonder.evaluate("document.querySelector('#home-feature-pause').getAttribute('aria-pressed')==='true'");
  if(!wonderPaused)throw Error('Wonder Index rotating feature must have working Pause for reduced motion');
  await delay(1200);
  const wonderPreview=await wonder.evaluate("(()=>{const status=document.querySelector('#home-source-status').textContent,chart=document.querySelector('#home-correlation-feed svg'),research=document.querySelector('#home-research-feed');return {status,chart:!!chart,observationText:document.querySelector('#home-correlation-feed')?.textContent.includes('r = '),research:!!research?.querySelector('a[href^=\"https://doi.org/\"]'),researchFallback:research?.textContent.includes('unavailable')||!!research?.querySelector('a[href^=\"https://openalex.org/\"]')}})()");
  if(!wonderPreview?.chart||!wonderPreview?.observationText)throw Error('Wonder Index preview must show a chart and Pearson r from refreshed official World Bank data: '+JSON.stringify(wonderPreview));
  if(!wonderPreview.research&&!wonderPreview.researchFallback)throw Error('Wonder Index must show source-linked research or a specific upstream-unavailable fallback');
  await wonder.command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const wonderMobile=await wonder.evaluate("document.documentElement.scrollWidth<=innerWidth+4&&!!document.querySelector('.wonder-featured-story')&&document.querySelectorAll('.wonder-doorway').length===3");
  if(!wonderMobile)throw Error('Wonder Index landing overflows a 390px phone');
  await wonder.command('Emulation.clearDeviceMetricsOverride');

  const ideasPage=await navigate(site+'/curiosity/ideas/?story=goodhart');
  const ideasReady=await ideasPage.evaluate("(()=>{const cards=document.querySelectorAll('#ideas-grid .idea-card'),detail=document.querySelector('#idea-reading');return cards.length>=12&&detail?.textContent.includes('When a metric becomes the target')&&!!document.querySelector('#idea-search')&&!!document.querySelector('#surprise-idea')})()");
  if(!ideasReady)throw Error('Wonder Index dedicated ideas page must deep-link a rotating story to its complete original article');
  await ideasPage.evaluate("document.querySelector('#idea-search').value='Simpson';document.querySelector('#idea-search').dispatchEvent(new Event('input',{bubbles:true}))");
  const ideaFilter=await ideasPage.evaluate("document.querySelectorAll('#ideas-grid .idea-card').length===1&&document.querySelector('#ideas-grid .idea-card')?.dataset.idea==='simpson'");
  if(!ideaFilter)throw Error('Wonder Index dedicated ideas page must filter concepts by topic');

  const researchPage=await navigate(site+'/curiosity/research/');
  await delay(900);
  const researchReady=await researchPage.evaluate("(()=>{const grid=document.querySelector('#research-grid'),when=document.querySelector('#freshness');return !!grid?.querySelector('.research-card')&&!!when&&!when.textContent.includes('Checking latest cached update')&&!document.querySelector('#corr-first')})()");
  if(!researchReady)throw Error('Wonder Index research-only page failed to display source links/status');

  const correlationsPage=await navigate(site+'/curiosity/correlations/');
  await delay(900);
  const dataReady=await correlationsPage.evaluate("(()=>{const btn=document.querySelector('#generate-corr');return !!window.SpuriousCorrelationStudio&&!btn.disabled&&document.querySelector('#corr-first').options.length>=4})()");
  if(!dataReady)throw Error('Wonder Index correlation page is missing real indicator series');
  await correlationsPage.evaluate("document.querySelector('#generate-corr').click()");
  const generated=await correlationsPage.evaluate("(()=>{const res=window.SpuriousCorrelationStudio.getResult(),area=document.querySelector('#corr-result');return !!res&&Number.isFinite(res.r)&&res.pairs.length>=10&&!!area.querySelector('.corr-chart svg')&&!!area.querySelector('.corr-insight')&&!!area.querySelector('.corr-links a[href^=\"https://data.worldbank.org/\"]')})()");
  if(!generated)throw Error('Wonder Index spurious correlation generator must plot observed World Bank years and show source-backed caution, not fictional values');
  await correlationsPage.command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const correlationMobile=await correlationsPage.evaluate("document.documentElement.scrollWidth<=innerWidth+4&&document.querySelector('.corr-chart').getBoundingClientRect().width<=innerWidth");
  if(!correlationMobile)throw Error('Wonder Index interactive correlation charts overflow 390px phone viewport');
  await correlationsPage.command('Emulation.clearDeviceMetricsOverride');
  console.log('✓ Wonder Index compact landing, rotating featured stories, published research sources, real World Bank correlations and mobile pages passed.');
  
  // Candy Studio is an additional /studio/ section, never the new homepage.
  // Test actual browser controls without a paid model or customer credentials.
  const studio=await navigate(site+'/studio/');
  const studioLoaded=await studio.evaluate("!!document.querySelector('#view-chat.active') && document.querySelectorAll('.feature-card').length===4 && document.querySelector('a.brand')?.getAttribute('href')==='/'");
  if(!studioLoaded)throw Error('Candy Studio did not load as its own add-on section');
  await studio.evaluate(`document.querySelector('[data-view="tools"]').click()`);
  const studioTools=await studio.evaluate("document.querySelector('#view-tools.active')!==null && document.querySelectorAll('#toolsGrid .tool-card').length===24");
  if(!studioTools)throw Error('Candy Studio must show 24 working guided tools');
  await studio.evaluate("document.querySelector('#toolSearch').value='email';document.querySelector('#toolSearch').dispatchEvent(new Event('input',{bubbles:true}))");
  const studioSearch=await studio.evaluate("document.querySelectorAll('#toolsGrid .tool-card').length>=1 && [...document.querySelectorAll('#toolsGrid .tool-card')].every(x=>x.textContent.toLowerCase().includes('email'))");
  if(!studioSearch)throw Error('Candy Studio searchable tools filter did not work');
  await studio.evaluate(`document.querySelector('#toolsGrid [data-tool="professional-email"]').click()`);
  const studioPrompt=await studio.evaluate("!!document.querySelector('#view-chat.active') && document.querySelector('#chatInput').value.includes('Draft a polished professional email')");
  if(!studioPrompt)throw Error('Candy Studio guided tool did not open chat with a real prompt');
  await studio.evaluate(`document.querySelector('[data-view="visual"]').click();document.querySelector('#artPrompt').value='bright playful nebula';document.querySelector('#artGenerate').click()`);
  const studioArt=await studio.evaluate("document.querySelector('#view-visual.active')!==null && document.querySelector('#artCanvas').width===1024 && document.querySelector('#artCanvas').getContext('2d').getImageData(30,30,1,1).data[3]>0");
  if(!studioArt){const artDiagnostics=await studio.evaluate("(()=>{const c=document.querySelector('#artCanvas'),context=c?.getContext('2d');return {visible:!!document.querySelector('#view-visual.active'),canvasWidth:c?.width,canvasHeight:c?.height,context:!!context,pixel:context?[...context.getImageData(30,30,1,1).data]:null,generatedButton:!!document.querySelector('#artGenerate'),status:document.querySelector('#toast')?.textContent,selectedView:document.querySelector('.view.active')?.id}})()");console.error('Candy Studio art diagnostics:',JSON.stringify(artDiagnostics));throw Error('Candy Studio original artwork generator did not create pixels');}
  await studio.evaluate(`document.querySelector('[data-view="settings"]').click()`);
  const studioSettings=await studio.evaluate("!!document.querySelector('#view-settings.active') && !!document.querySelector('#modelSelect') && !!document.querySelector('#loadModel') && !!document.querySelector('#topModelSelect') && !!document.querySelector('#modelResults') && !!document.querySelector('#instantSetup') && !!document.querySelector('#instantSetupCheck') && !document.querySelector('#cloudKey') && !document.querySelector('#connectCloud') && !document.querySelector('#communityStatus')");
  if(!studioSettings)throw Error('Random AI must expose local and Instant AI setup without browser-side provider credentials');
  const savedModelControls=await studio.evaluate("(()=>{const m=window.RandomAIModelMemory;return !!m&&typeof m.register==='function'&&typeof m.isSaved==='function'&&typeof m.markLoaded==='function'&&!!document.querySelector('#savedModels #savedModelList')&&!!document.querySelector('#savedModelRefresh')&&!!document.querySelector('#savedModelKeep')&&!!document.querySelector('#savedModelHome')&&!!document.querySelector('#chatSavedModelHint')})()");
  if(!savedModelControls)throw Error('Random AI must rediscover and list downloaded models when reopened');

  const persistentProgress=await studio.evaluate("(()=>{const p=document.querySelector('#modelProgress'),bar=document.querySelector('#modelProgressBar');return !!p && !!bar && p.closest('.workspace') && !p.closest('#view-settings') && !!document.querySelector('#modelProgressPercent') && !!document.querySelector('#modelProgressText') && !!document.querySelector('#modelProgressClose') && document.querySelectorAll('#modelProgress').length===1})()");
  if(!persistentProgress)throw Error('Model download progress needs to be accessible outside Settings');
  await studio.evaluate("document.querySelector('[data-view=chat]').click();document.querySelector('#chatTransport').value='local';document.querySelector('#chatTransport').dispatchEvent(new Event('change',{bubbles:true}))");
  const localModeControl=await studio.evaluate("document.querySelector('#hostedChoice')?.hidden && !!document.querySelector('#chatModelHint')?.textContent.includes('device')");
  if(!localModeControl)throw Error('Local AI mode selection is not working');
  await studio.evaluate("document.querySelector('[data-view=home]').click()");
  const modelFirst=await studio.evaluate("(()=>{const home=document.querySelector('#view-home'),list=home?.querySelector('#topAiList'),uncensored=home?.querySelector('#uncensoredChoices'),picker=document.querySelector('#stackTaskChat');return !!window.RandomAITopModels&&!!list&&!!uncensored&&!!document.querySelector('#topAiRefresh')&&!!document.querySelector('#topAiDeviceSummary')&&!!document.querySelector('#uncensoredModels[open]')&&!!document.querySelector('#advancedModelCatalog:not([open])')&&!document.querySelector('#stackTaskHome')&&!document.querySelector('.stack-feature')&&!document.querySelector('.stack-chat-controls')&&!!picker?.closest('[hidden]')&&!!document.querySelector('#chatQuickSavedModels')})()");
  if(!modelFirst)throw Error('Random AI must replace task selectors with phone-aware top models and a distinct open-model section');
  const portableDownloads=await studio.evaluate("(()=>{const host=document.querySelector('#portablePhoneModels'),cards=[...host?.querySelectorAll('[data-portable-model]')||[]],links=[...host?.querySelectorAll('a[data-phone-file-info]')||[]];return !!host&&!!document.querySelector('#portableModelDevice')&&!!document.querySelector('#phoneGGUFPicker')&&!!window.RandomAIPhoneFiles&&cards.length===4&&links.length===4&&links.every(link=>{const u=new URL(link.href);return u.protocol==='https:'&&u.hostname==='huggingface.co'&&u.pathname.endsWith('.gguf')&&u.searchParams.get('download')==='true'&&link.target==='_blank'})&&host.textContent.includes('Lexi Uncensored')&&host.textContent.includes('WebLLM')})()");
  if(!portableDownloads)throw Error('Phone model list must have four approved downloadable GGUF models');
  const portablePicker=await studio.evaluate("(()=>{const input=document.querySelector('#phoneGGUFPicker'),selection=new DataTransfer();selection.items.add(new File(['GGUF'],'my-local-model.gguf',{type:'application/octet-stream'}));input.files=selection.files;input.dispatchEvent(new Event('change',{bubbles:true}));const text=document.querySelector('#phoneGGUFStatus').textContent;return text.includes('my-local-model.gguf')&&text.includes('never uploads')===false&&input.files.length===0})()");
  if(!portablePicker)throw Error('Phone GGUF picker must inspect files locally and not retain model bytes');
  await studio.evaluate("document.querySelector('[data-view=settings]').click();document.querySelector('[data-open-portable-files]').click()");
  const portableShortcut=await studio.evaluate("!!document.querySelector('#view-home.active')&&!!document.querySelector('#portablePhoneModels')");
  if(!portableShortcut)throw Error('Models & setup should open the portable model download section in one tap');
  console.log('✓ Four approved portable models are available alongside external photo apps.');

  // A beginner should have an obvious, working model selection route from chat and settings.
  // Test it at mobile, tablet and desktop viewport widths.
  for(const width of [390,820,1365]){
    await studio.command('Emulation.setDeviceMetricsOverride',{width,height:860,deviceScaleFactor:1,mobile:width<600});
    await studio.evaluate("document.querySelector('[data-view=chat]').click()");
    const chatChooser=await studio.evaluate("(()=>{const helper=document.querySelector('#view-chat .model-chooser-help'),button=helper?.querySelector('[data-open-top-models]');return !!helper&&!!button&&getComputedStyle(helper).display!=='none'&&button.getBoundingClientRect().width>0&&button.getBoundingClientRect().right<=window.innerWidth+2})()");
    if(!chatChooser)throw Error('Model chooser should be visible and usable across device widths '+width);
    await studio.evaluate("new Promise(done=>{document.querySelector('#view-chat [data-open-top-models]').click();requestAnimationFrame(()=>requestAnimationFrame(done))})");
    const arrived=await studio.evaluate("(()=>{const section=document.querySelector('#topAiModels');return !!document.querySelector('#view-home.active')&&!!section&&document.activeElement===section&&section.getAttribute('tabindex')==='-1'&&section.querySelector('h2')?.textContent.includes('your device')})()");
    if(!arrived)throw Error('Help me choose button must open and focus Top Models on viewport '+width);
    await studio.evaluate("document.querySelector('[data-view=settings]').click()");
    const settingsChooser=await studio.evaluate("(()=>{const helper=document.querySelector('#view-settings .model-chooser-help');return !!helper&&!!helper.querySelector('[data-open-top-models]')&&!!document.querySelector('.model-picker-help [data-open-top-models]')&&document.querySelector('.top-ai-settings h2')?.textContent.includes('your device')})()");
    if(!settingsChooser)throw Error('Settings must offer a Top Models guide rather than assuming a phone '+width);
  }
  await studio.command('Emulation.clearDeviceMetricsOverride');
  console.log('✓ Top Models beginner prompts work and are keyboard-focusable at phone, tablet and desktop viewports.');


  const capabilitiesTest=await studio.evaluate("(()=>{const area=document.querySelector('#topAiModels'),filter=area?.querySelectorAll('[data-capability-view]'),skills=area?.querySelector('.model-specialist-guide'),status=area?.querySelector('#topAiBenchmarkStatus'),code=document.querySelector('[data-portable-model=\"qwen-quality\"]'),vision=document.querySelector('[data-portable-model=\"qwen-balanced\"]'),images=document.querySelector('#phoneImageModels');return !!window.RandomAIModelBenchmark?.run&&filter?.length===6&&!!skills&&!!status&&!!code?.querySelector('.portable-model-capabilities')&&!!vision?.querySelector('.portable-model-capabilities')&&!!images?.textContent.includes('Stable Diffusion')&&!!images.textContent.includes('Draw Things')&&!!document.querySelector('.model-rating-legend')})()");
  if(!capabilitiesTest)throw Error('Random AI must explain six categories, coding/image models, performance ratings and real mini-test');

  const speedLab=await studio.evaluate("(()=>{const api=window.RandomAIDeviceLab,area=document.querySelector('#deviceSpeedLab'),m=document.querySelector('#deviceLabMode'),btn=document.querySelector('#deviceLabRun'),second=document.querySelector('#deviceLabSecond');if(!api||!area||!m||!btn||!second)return false;m.value='infusion';m.dispatchEvent(new Event('change',{bubbles:true}));const visible=document.querySelector('#deviceLabSecondWrap')?.hidden===false;m.value='model';m.dispatchEvent(new Event('change',{bubbles:true}));return visible&&document.querySelector('#deviceLabSecondWrap')?.hidden===true&&m.options.length===3&&typeof api.run==='function'})()");
  if(!speedLab)throw Error('Local hardware speed lab must expose honest model, stack and infusion choices');
  const noFakeBenchmark=await studio.evaluate("(async()=>{const r=await window.RandomAIDeviceLab.run({mode:'model'});return !!r.error&&/load a local/i.test(r.error)})()");
  if(!noFakeBenchmark)throw Error('Device lab must not invent results when no model is loaded');
  console.log('✓ Device speed lab: three modes, accessible secondary model choice and no fabricated unloaded-model measurements.');
  await studio.evaluate("document.querySelector('[data-capability-view=\"photos\"]').click()");
  const photoTabTest=await studio.evaluate("document.querySelector('#topAiCapabilityNote')?.textContent.includes('cannot generate')&&document.querySelector('[data-capability-view=\"photos\"]').getAttribute('aria-pressed')==='true'");
  if(!photoTabTest)throw Error('Photo capabilities must distinguish text prompts from true photo generation');
  await studio.evaluate("document.querySelector('[data-capability-view=\"all\"]').click()");
  const benchmarkNotFabricated=await studio.evaluate("(()=>{const b=document.querySelector('.model-rating-legend');return !!b?.textContent.includes('Four checks')&&!!document.querySelector('#topAiBenchmarkStatus')&&!!document.querySelector('[data-portable-model=\"qwen-quality\"] .portable-model-ratings')})()");
  if(!benchmarkNotFabricated)throw Error('Accuracy and response-time labels must be testable and honest');
  const modelEvaluate=await studio.evaluate("(()=>{const api=window.RandomAITopModels;const x=api.evaluate({id:'Hermes-3-Llama-3.1-8B-q4f16_1-MLC',vram:3950});return x&&typeof x.label==='string'&&typeof x.explanation==='string'&&Array.isArray(api.listed())})()");
  if(!modelEvaluate)throw Error('Random AI device assessment should be explicit and conservative');
  console.log('✓ Random AI top models, uncensored-compatible section, hidden task controls, and private local chat works.');

  // A separate-tab WebLLM transfer should not block using Random AI.
  const backgroundLink=await studio.evaluate("(()=>{const a=document.querySelector('#backgroundModelDownload');return !!a&&a.target==='_blank'&&a.rel.includes('noopener')&&a.href.includes('/studio/background-model-download.html')&&!!document.querySelector('#modelProgress')})()");
  if(!backgroundLink)throw Error('Random AI is missing its separate-tab download option');
  const backgroundPage=await navigate(site+'/studio/background-model-download.html');
  const backgroundInvalid=await backgroundPage.evaluate("(()=>{const label=document.querySelector('#downloadText'),retry=document.querySelector('#retryDownload');return !!document.querySelector('#downloadBar')&&!!label&&label.textContent.includes('No valid local model')&&!retry.hidden})()");
  if(!backgroundInvalid)throw Error('Random AI background download page must reject missing model IDs without downloading');
  console.log('✓ Random AI separate-tab progress, no-model error and cache-preserving page are present.');
  
  const freebies = await navigate(site+'/freebies/?view=experiences');
  await freebies.evaluate(`(async () => {
    const cards = () => [...document.querySelectorAll('#cards article, #aroundCards article')];
    for (let i = 0; i < 100 && !document.querySelector('#category option:nth-child(2)'); i++) await new Promise(r => setTimeout(r,50));
    document.querySelector('[data-quick="Comedy tickets"]').click();
    const catalog = await (await fetch('/freebies/offers.json')).json();
    const comedy = new Set(catalog.offers.filter(o => o.category === 'Comedy tickets').map(o => o.title));
    if (cards().some(c => !comedy.has(c.querySelector('h2')?.textContent)) ||
        Number.parseInt(document.querySelector('#count').textContent) !== cards().length) throw Error('Comedy filter leaked an unrelated activity');
    const search = document.querySelector('#search');
    search.value = 'intentionally-unmatched-result'; search.dispatchEvent(new Event('input'));
    if (cards().length || !document.querySelector('#cards').textContent.includes('No listings match')) throw Error('Unmatched filter leaked an activity');
  })()`);
  const traceDictionary = await navigate(site+'/osint-academy/');
  const traceSources = await traceDictionary.evaluate(`(() => {
    const form = document.querySelector('#source-search');
    if (!form || document.querySelector('#mission-stage,#tab-identity')) return false;
    form.elements.search.value = 'NPI Registry';
    form.requestSubmit();
    const cards = document.querySelectorAll('#source-results .source-card');
    return cards.length === 1 && cards[0].textContent.includes('NPI Registry') && cards[0].querySelector('details')?.textContent.includes('10-digit NPI');
  })()`);
  if (!traceSources) throw Error('Trace public source search failed.');
  const traceCameras = await navigate(site+'/osint-academy/#cameras');
  const cameraSearch = await traceCameras.evaluate(`(() => {
    const form = document.querySelector('#camera-search');
    if (!form) return false;
    form.elements.search.value = 'Santa Monica';
    form.requestSubmit();
    return [...document.querySelectorAll('.source-card h3')].some(heading => /santa monica/i.test(heading.textContent));
  })()`);
  if (!cameraSearch) throw Error('Trace camera index search failed.');
  console.log('✓ Trace source dictionary and camera search work.');

  const newsPage=await navigate(site+'/news/');
  await delay(450);
  const newsOverview=await newsPage.evaluate(`(()=>{const cards=[...document.querySelectorAll('#cards .story-card')];return{cards:cards.length,grouped:cards.filter(c=>/\\b[2-9]\\d* reports\\b/.test(c.querySelector('.meta')?.textContent||'')).length,analysisCount:(document.querySelector('#status')?.textContent.match(/(\\d+) AI analyses/)||[])[1]||'0',perspectiveLinks:cards.filter(c=>!!c.querySelector('a.perspective')).length}})()`);
  if(newsOverview.cards<10||newsOverview.grouped<8||Number(newsOverview.analysisCount)<8||newsOverview.perspectiveLinks<10)
    throw Error('News page did not load the grouped event library and AI perspective analyses: '+JSON.stringify(newsOverview));
  const newsPerspective=await newsPage.evaluate(`(()=>{const link=document.querySelector('#cards .story-card a.perspective');link?.click();const modal=document.querySelector('#perspectiveModal');return{opened:modal?.classList.contains('open'),hasAnalysis:!!modal?.querySelector('.analysis-block h3'),hasAgreement:modal?.textContent.includes('WHAT REPORTS AGREE ON'),sourceLinks:modal?.querySelectorAll('a[href^="https://"]').length||0,hasUnresolved:modal?.textContent.includes('WHAT REMAINS UNCLEAR')}})()`);
  if(!newsPerspective.opened||!newsPerspective.hasAnalysis||!newsPerspective.hasAgreement||newsPerspective.sourceLinks<3||!newsPerspective.hasUnresolved)
    throw Error('News perspective modal is missing the cross-source analysis or original article links: '+JSON.stringify(newsPerspective));
  console.log('✓ News in a Nutshell groups matching event coverage and displays source-grounded AI perspective analysis with direct article links.');
  if(testErrors.length)throw Error('Browser runtime errors: '+testErrors.join(' ; '));
  console.log('✓ All After Dark browser interaction tests passed.');
} finally{
  proc.kill('SIGTERM');server.close();
  // Chrome may still be flushing its profile; cleanup should never fail a passing site test.
  try { fs.rmSync(profile,{recursive:true,force:true,maxRetries:12,retryDelay:150}); }
  catch (error) { console.warn('Chrome test profile cleanup was skipped:',error.message); }
}
async function checkLab(evaluate){
  const enter=await evaluate("!!document.querySelector('#enter')");
  if(!enter)throw Error('Clue Compass adult entry missing');
  await evaluate("document.querySelector('#enter').click()");
  const gate=await evaluate("!document.querySelector('#gate')");
  if(!gate)throw Error('Clue Compass entry did not work');
  const q=await evaluate("document.querySelector('#startquiz')?.click();!!document.querySelector('#qbox')");
  if(!q)throw Error('Clue Compass quiz failed to start');
  console.log('✓ Clue Compass entry and quiz started.');
}

async function checkPetPresidentialStatus(evaluate) {
  const hasStatus=await evaluate("!!document.querySelector('[aria-label=\"Presidential Status and what Donald needs\"]') && !!document.querySelector('[aria-label=\"What Donald needs\"]') && !!document.querySelector('progress[aria-label=\"FOOD\"]')");
  if (!hasStatus) throw Error('Classic Trumpagotchi Presidential Status or care needs missing');
  const isLive=await evaluate("Number(document.querySelector('progress[aria-label=\"FOOD\"]')?.value)>=0 && document.querySelector('[aria-label=\"What Donald needs\"]')?.textContent.includes('Updates automatically')");
  if (!isLive) throw Error('Classic Trumpagotchi Presidential Status does not show live values');
  console.log('✓ Classic Trumpagotchi displays live Presidential Status and care needs.');
}
