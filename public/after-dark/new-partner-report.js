/* Unwrapped — quiz-derived new-partner introduction.\n * No additional profile fields; only disclosure choices are editable.\n * Nothing is uploaded or shared automatically. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const make=(tag,str,cls)=>{const x=document.createElement(tag);if(str!==undefined)x.textContent=String(str);if(cls)x.className=cls;return x};
const add=(node,tag,str,cls)=>{const x=make(tag,str,cls);node.append(x);return x};
const btn=(label,cb,cls='btn')=>{const b=make('button',label,cls);b.type='button';b.addEventListener('click',cb);return b};
const selectedPsych=new Set(),selectedSex=new Set(),knownPsych=new Set();
let showPsych=true,showSex=false,showToys=false,panel=null,preview=null,message=null,reviewedText=null;
let refreshQuizChoices=()=>{};
let autoSelectPsych=true;
function summaryData(){return window.AfterDarkCanonicalReport?.buildData?.()||null;}
function selectedQuestions(data){return(data?.psych?.questions||[]).filter(q=>q.selected?.length).map(q=>({
 id:'p'+q.number,heading:q.question,answer:q.selected.map(x=>x.text).join(' / ').slice(0,320),axes:[...new Set(q.selected.flatMap(x=>x.axes))],number:q.number,options:q.selected
 }));}
// Use explicit, topic-relevant answers from different shared questions. A catch-all
// option is still shown in the selected-answer record, but cannot support a positive inference.
const vague=/^(?:none of these|neither\b|all three|no particular\b|either, depending|something less intense|a calm or different kind of energy|i would rather skip)/i;
const strongest={
 trust:[19,28,29,6,2,27,32],attachment:[20,25,23,9,24,3],
 affirmation:[3,7,12,15,17,23,24,31],anticipation:[5,6,32,27,4,18,31],
 sensation:[9,10,13,20,25,27,31],control:[2,16,4,7,19,28],
 novelty:[26,6,32,2,16,17],narrative:[27,19,7,21,26,29],
 aesthetics:[12,23,4],ritual:[4,28,23,24,32]
};
function evidenceChoices(permitted, themes, limit=4){
 const ranked=Object.keys(themes).map(axis=>{
  const priorities=strongest[axis]||[];
  const choices=permitted.flatMap(q=>{
   const evidence=(q.options||[]).filter(x=>x.axes?.includes(axis)&&!vague.test(x.text.trim()));
   if(!evidence.length)return [];
   const priority=priorities.indexOf(q.number);
   // Prefer questions actually asking about this topic, rather than broad incidental co-tags.
   const score=(priority<0?0:100-priority*8)+Math.min(3,evidence.length);
   return [{axis,q,evidence,score}];
  }).sort((a,b)=>b.score-a.score||a.q.number-b.q.number);
  return {axis,choices,quality:choices[0]?.score||0,count:choices.length};
 }).filter(x=>x.count).sort((a,b)=>b.quality-a.quality||b.count-a.count||a.axis.localeCompare(b.axis));
 const used=new Set(),picked=[];
 for(const theme of ranked){
  const match=theme.choices.find(x=>!used.has(x.q.number));
  if(!match)continue;
  used.add(match.q.number);picked.push({...match,count:theme.count});
  if(picked.length===limit)break;
 }
 return picked;
}
function sexualInterests(data){
 // Only preferences explicitly named by the direct quiz may appear as optional partner disclosures.
 // A separate Curiosity Cabinet mark is never treated as a quiz answer.
 return(data?.interests||[]).filter(t=>t.specificSelected&&!t.warn).map(t=>({
  id:'s'+t.id,title:t.name,
  label:'Named in my sexual preferences quiz',
  description:t.description||''
 })).sort((a,b)=>a.title.localeCompare(b.title));
}
function choiceList(parent,items,which,onChange=()=>{}){
 parent.replaceChildren();
 if(!items.length){add(parent,'p','Complete the corresponding quiz to see choices here.','new-partner-muted');return;}
 for(const item of items){
  const line=make('label',undefined,'new-partner-choice');
  const input=document.createElement('input');input.type='checkbox';input.checked=which.has(item.id);
  input.addEventListener('change',()=>{if(input.checked)which.add(item.id);else which.delete(item.id);onChange();if(preview)preview.hidden=true;});
  const label=make('span');add(label,'strong',item.title||item.heading);
  add(label,'small',item.label||item.answer);
  line.append(input,label);parent.append(line);
 }
}
function content(){
 const data=summaryData(),root=make('div',undefined,'partner-pdf-report new-partner-report');
 const cover=make('header',undefined,'partner-report-cover new-partner-cover');
 {const mark=document.createElement('img');mark.src='/tool-icons/unwrapped.svg?v=4';mark.className='uw-report-mark';mark.alt='Unwrapped';mark.width=48;mark.height=48;cover.append(mark);}
 add(cover,'p','UNWRAPPED · GETTING TO KNOW THE PERSON','partner-report-eyebrow');
 add(cover,'h1','Getting to know me.');
 add(cover,'p','The person, the little things, and what connection looks like to me.','partner-report-subtitle');
 const answered=selectedQuestions(data).filter(x=>showPsych&&selectedPsych.has(x.id));
 const intro=answered.length
  ? 'My psychology quiz responses suggest some starting points for understanding how I think, connect and communicate.'
  : 'This introduction is generated entirely from the quiz answers I chose to share.';
 add(cover,'p',intro);
 add(cover,'p','This is an invitation to get to know me, not a test or a request for agreement.','partner-pdf-muted');
 root.append(cover);
 let included=0;
 const section=(title,subtitle)=>{
  const s=make('section',undefined,'partner-report-section');add(s,'h2',title);
  if(subtitle)add(s,'p',subtitle,'partner-pdf-muted');root.append(s);return s;
 };
 if(!answered.length){const everyday=section('A few things worth knowing');add(everyday,'p','I have not chosen a psychology answer to include in this copy.','partner-pdf-muted');}
 // A short, answer-linked, practical opener before the detailed questions.
 // Nothing in this section reads undisclosed responses.
 if(showPsych&&selectedPsych.size){
  const permitted=selectedQuestions(data).filter(x=>selectedPsych.has(x.id));
  const byTheme={
   trust:['Respect & trust','Make agreements explicit, and give each other permission to revisit them.','Ask me what reliability looks like in ordinary situations.'],
   attachment:['Closeness & independence','Find a pace that leaves room for affection and personal space.','Ask when I prefer closeness, a quiet moment, or a little time to reset.'],
   affirmation:['Feeling appreciated','Specific, sincere appreciation may make connection easier to understand.','Ask what gestures or words of appreciation feel genuine to me.'],
   anticipation:['Planning & spontaneity','Compare how much advance notice makes an experience comfortable.','Ask whether I prefer a plan, an invitation or a spontaneous choice.'],
   sensation:['Comfort & sensory preferences','Small environmental details can shape how enjoyable time together feels.','Ask what helps a place or activity feel comfortable.'],
   control:['Sharing decisions','Notice how we each prefer to make everyday decisions.','Ask when I like to lead, collaborate, or let someone else choose.'],
   novelty:['Curiosity & routine','Balance a familiar foundation with small opportunities for discovery.','Ask what new experience feels fun without making it a demand.'],
   narrative:['Imagination & conversation','Stories and hypotheticals can be a low-pressure way to explore ideas.','Ask which imagined scenario is interesting simply to discuss.'],
   aesthetics:['Atmosphere & preferences','Attention to surroundings may help us choose experiences we both enjoy.','Ask what kind of setting feels most inviting.'],
   ritual:['Small meaningful habits','Simple routines can become opportunities for connection when both want them.','Ask which everyday gesture would feel worth repeating.']
  };
  const witnesses=evidenceChoices(permitted,byTheme);
  if(witnesses.length){
   const overview=section('The quick guide to getting to know me','A few starting points drawn only from the answers I chose to share. They are possible conversation themes, not claims about my hidden personality.');
   const grid=make('div',undefined,'new-partner-insight-grid');
   for(const {axis,q,evidence,count} of witnesses){
    const [title,implication,question]=byTheme[axis],card=make('article',undefined,'partner-report-card new-partner-insight');
    add(card,'h3',title);
    add(card,'p',implication);
    add(card,'strong','Something we could try');
    add(card,'p',question);
    add(card,'small','Why it appears: psychology question '+q.number+' · '+q.heading,'partner-pdf-muted');
    add(card,'p','My relevant answer: '+evidence.map(x=>x.text).join(' / '));
    add(card,'small',count+' shared question'+(count===1?'':'s')+' with this coded theme. These are conversation cues, not a strength score.','partner-pdf-muted');
    grid.append(card);
   }
   overview.append(grid);
   const nuance=make('article',undefined,'partner-report-card');
   add(nuance,'h3','What these answers cannot tell you');
   add(nuance,'p','My answers are a starting point, not a compatibility score. Asking, listening, noticing context, and respecting a different answer matter more than matching a label.');
   overview.append(nuance);

  }
 }
 if(showPsych&&selectedPsych.size){
  const psy=section('Selected answers behind this introduction','Actual responses I selected in the Personality & Relationship Psychology questionnaire. These are reflections, not a personality diagnosis.');
  const permitted=selectedQuestions(data).filter(x=>selectedPsych.has(x.id));
  for(const q of permitted){
   const c=make('article',undefined,'partner-report-card');
   add(c,'h3',q.heading);add(c,'p',q.answer);psy.append(c);included++;
  }
  // The quick guide already contains grounded conversation starters; the answer
  // record is preserved directly below it without repeating those same prompts.

 }
 if(showSex){
  const selected=sexualInterests(data).filter(x=>selectedSex.has(x.id));
  if(selected.length){
   const sex=section('03 · Intimacy and what I choose to share','Only interests I specifically selected from the quiz. Curiosity and fantasy are not consent or plans.');
   for(const x of selected){const c=make('article',undefined,'partner-report-card');
    add(c,'p',x.label,'partner-report-status');add(c,'h3',x.title);if(x.description)add(c,'p',x.description);sex.append(c);included++;}
  }
  // A SECOND opt-in beyond the broader intimate-content switch.
  // A general sexual disclosure cannot silently reveal toy suggestions.
  if(showToys){
   const toyIdeas=window.UnwrappedToyLibrary?.recommend?.(data)||[];
   if(toyIdeas.length){
    const toys=section('03A · Specific toy topics I elected to share',
     'Only directly supported interests appear, with anatomy-specific and partner-use guidance. Fantasy-only remains reading-only. This is not an invitation to use anything.');
    const fit=window.UnwrappedToyLibrary?.fitLabels||{};
    for(const item of toyIdeas){
     const c=make('article',undefined,'partner-report-card toy-report-rec');
     add(c,'p',item.mode,'partner-report-status');
     add(c,'h3',item.name);
     add(c,'p',item.why);
     if(item.evidence?.length)add(c,'p','Relevant quiz selection: '+item.evidence[0],'partner-pdf-muted');
     if(item.bodyUses){
      add(c,'p','Male anatomy: '+(fit[item.bodyUses.male.fit]||item.bodyUses.male.fit)+' — '+item.bodyUses.male.note,'partner-pdf-muted');
      add(c,'p','Female anatomy: '+(fit[item.bodyUses.female.fit]||item.bodyUses.female.fit)+' — '+item.bodyUses.female.note,'partner-pdf-muted');
      add(c,'p','With a partner: '+item.bodyUses.together,'partner-pdf-muted');
     }
     add(c,'p','Safety and comfort: '+item.safety,'partner-pdf-muted');
     toys.append(c);included++;
    }
   }
  }
 }
 const conversation=section('A conversation we could have','Suggested questions, not assumptions.');
 const prompts=[
  'What kinds of little gestures help you feel cared for?',
  'How do we each like to handle a misunderstanding or request for space?',
  'What is something you love that another person might not immediately guess?',
  'What are the boundaries and privacy expectations we should respect?',
  'What would a relaxed, enjoyable day together look like?',
   'When is a sincere apology most helpful, and what comes after it?',
   'How do we each balance personal space with closeness?',
   'What is a small habit or sensory preference you would like me to know?',
 ];
 if(showSex&&selectedSex.size)
  prompts.push('Is there anything about intimacy you would like to discuss, leave as fantasy, or keep private?');
 const ul=make('ul',undefined,'partner-report-list');for(const q of prompts)add(ul,'li',q);conversation.append(ul);
 add(root,'footer','Created from selected quiz responses. Intimate topics and toy suggestions require separate permission. Review the finished report before sharing.','report-footer');
 if(window.AfterDarkReportQR?.create)root.append(window.AfterDarkReportQR.create());
 if(!included)throw Error('Complete a quiz and select at least one response to include. No separate writing is needed.');
 return root;
}
function doPreview(){
 try{refreshQuizChoices();const report=content();preview.replaceChildren(report);preview.hidden=false;reviewedText=report.textContent;message.textContent='Preview ready. Review everything before sharing.'}
 catch(e){message.textContent=e.message;preview.hidden=true}
}
function print(){
 try{
  refreshQuizChoices();
  const report=content();
  if(preview.hidden||reviewedText!==report.textContent){doPreview();message.textContent='Review this exact preview, then select Save my report as PDF again.';return;}
  let doc=$('print-document');if(!doc){doc=make('div');doc.id='print-document';document.body.append(doc);}
  doc.replaceChildren(report);
  document.body.classList.add('print-notebook','print-detailed-report','print-partner-report');
  message.textContent='Use your browser’s Print menu to save this preview as a PDF.';
  requestAnimationFrame(()=>window.print());
 }catch(e){message.textContent=e.message;}
}
function mount(){
 const host=$('new-partner-report');if(!host||host.dataset.ready)return;
 host.dataset.ready='yes';
 panel=make('div',undefined,'new-partner-editor');
 add(panel,'span','AUTOMATIC · QUIZ-BASED REPORT','eyebrow');
 add(panel,'h2','Getting to know me.');
 add(panel,'p','Your quiz answers create the introduction and conversation ideas automatically. No profile, essays, or extra report questions. Nothing is sent or shared without your action.','new-partner-lead');
 const psy=make('details',undefined,'new-partner-options');psy.open=false;
 add(psy,'summary','Included automatically · everyday personality and communication (tap to customize)');
 const togglePsych=make('label',undefined,'new-partner-toggle');
 const pc=document.createElement('input');pc.type='checkbox';pc.checked=true;
 pc.addEventListener('change',()=>{showPsych=pc.checked;updateCount();if(preview)preview.hidden=true;});
 togglePsych.append(pc,make('span','Include the nonsexual quiz answers I select below'));psy.append(togglePsych);
 add(psy,'p','Answers are preselected so the report is ready automatically. Uncheck anything you prefer not to share.','new-partner-muted');
 const tools=make('div',undefined,'new-partner-actions new-partner-quick-select');
 const selectedCount=make('p',undefined,'new-partner-status');
 selectedCount.setAttribute('role','status');selectedCount.setAttribute('aria-live','polite');
 function selectEveryday(all){
  autoSelectPsych=false;
  selectedPsych.clear();
  if(all)for(const item of selectedQuestions(summaryData()))selectedPsych.add(item.id);
  refreshChoices();preview.hidden=true;
 }
 tools.append(btn('Select all everyday answers',()=>selectEveryday(true),'btn alt'),btn('Select none',()=>selectEveryday(false),'btn alt'));
 psy.append(tools,selectedCount);
 const ps=make('div',undefined,'new-partner-choices');psy.append(ps);panel.append(psy);
 const sexual=make('details',undefined,'new-partner-options');
 add(sexual,'summary','Optional · Include specific intimate quiz results');
 const toggleSex=make('label',undefined,'new-partner-toggle');
 const sc=document.createElement('input');sc.type='checkbox';sc.checked=false;
 sc.addEventListener('change',()=>{showSex=sc.checked;if(!showSex){showToys=false;toyChoice.checked=false}if(preview)preview.hidden=true;});
 toggleSex.append(sc,make('span','Include only intimate quiz interests I explicitly select below'));sexual.append(toggleSex);
 add(sexual,'p','OFF by default. Select specific interests to share; fantasy-only is never permission to act.','new-partner-muted');
 const st=make('div',undefined,'new-partner-choices');sexual.append(st);
 const toyDisclosure=make('div',undefined,'new-partner-toy-choice'),toyLabel=make('label',undefined,'new-partner-toggle');
 const toyChoice=document.createElement('input');toyChoice.type='checkbox';toyChoice.checked=false;toyChoice.id='new-partner-share-toys';
 toyChoice.addEventListener('change',()=>{
  if(toyChoice.checked&&!sc.checked){sc.checked=true;showSex=true}
  showToys=toyChoice.checked;if(preview)preview.hidden=true;
 });
 toyLabel.append(toyChoice,make('span','Separately include toy suggestions supported by directly selected quiz interests'));
 toyDisclosure.append(toyLabel);
 add(toyDisclosure,'p','OFF by default. Uses only directly selected quiz interests, with anatomy-specific and safety guidance.','new-partner-muted');
 sexual.append(toyDisclosure);panel.append(sexual);
 const actions=make('div',undefined,'new-partner-actions');
 actions.append(btn('Generate my introduction',doPreview,'btn'),
  btn('Save my report as PDF',print,'btn'),
  btn('Refresh from quiz answers',()=>{refreshChoices();message.textContent='Responses refreshed from the quiz. No extra writing needed.'},'btn alt'));
 panel.append(actions);
 message=make('p','No manual report writing. Nonsexual responses preselected; intimate topics and toys off by default.','new-partner-status');
 message.setAttribute('role','status');panel.append(message);
 preview=make('div',undefined,'new-partner-preview');preview.hidden=true;panel.append(preview);host.append(panel);
 function updateCount(){
  const available=selectedQuestions(summaryData()),count=available.filter(q=>selectedPsych.has(q.id)).length;
  selectedCount.textContent=count+' of '+available.length+' everyday answers selected'+(!showPsych?' · everyday section off':'')+'.';
 }
 function refreshChoices(){
  const data=summaryData(),available=selectedQuestions(data),availableIds=new Set(available.map(q=>q.id));
  for(const id of [...selectedPsych])if(!availableIds.has(id))selectedPsych.delete(id);
  for(const q of available){if(!knownPsych.has(q.id)){if(autoSelectPsych)selectedPsych.add(q.id);knownPsych.add(q.id)}}
  choiceList(ps,available,selectedPsych,()=>{autoSelectPsych=false;updateCount()});
  updateCount();
  choiceList(st,sexualInterests(data),selectedSex);
 }
 refreshQuizChoices=refreshChoices;
 refreshChoices();
 document.addEventListener('click',event=>{
  if(event.target.closest('[data-tab="notebook"],[data-new-partner]'))setTimeout(refreshChoices,70);
 });
 document.querySelectorAll('[data-new-partner]').forEach(button=>button.addEventListener('click',()=>{
  requestAnimationFrame(()=>requestAnimationFrame(()=>host.scrollIntoView({block:'start',behavior:'smooth'})));
 }));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
window.AfterDarkNewPartnerReport=Object.freeze({mount,build:content,preview:doPreview,exportPDF:print,refreshFromQuiz:()=>{mount();refreshQuizChoices()},sexualChoices:()=>sexualInterests(summaryData()).map(x=>x.title)});
})();
