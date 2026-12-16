/* Real-answer Unwrapped visual psychology cross-reference.
 * Derives every displayed link from the canonical combined 69+32 data object.
 * Never invents causal links, hidden desires, diagnoses, or preferences.
 */
(()=>{
'use strict';
const neg=/\b(?:none|neither|not interested|no interest|prefer not|rather skip|not for me|i don't|do not want)\b/i;
const make=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=String(value);return n};
const add=(to,tag,cls,value)=>{const x=make(tag,cls,value);to.append(x);return x};
const label=(d,key)=>d.lenses?.[key]?.label||key;
const chosen=item=>item.directSelection>0||item.specificSelected;
function collect(d,source){
 const questions=d[source]?.questions||[];
 const exclude=new Set((d.direct?.specificSelections||[])
   .filter(x=>x.context==='Adult media watched / imagined').map(x=>x.questionNumber));
 const rows=[];
 for(const q of questions){
  if(source==='direct'&&exclude.has(q.number))continue;
  for(const selection of q.selected||[]){
   if(source==='direct'&&neg.test(selection.text))continue;
   for(const tag of selection.axes||[])if(d.lenses?.[tag])rows.push({
    tag,question:q.question,number:q.number,answer:selection.text,
    intent:source==='direct'?q.intentLabel||'':null,source
   });
  }
 }
 return rows;
}
function evidenceFor(records,tag){return records.filter(x=>x.tag===tag)}
const fmt=x=>'Q'+x.number+' · '+x.answer;
function evidenceCell(to,records,kind,expanded=false){
 const box=make('div','report-cross-evidence');
 if(!records.length){add(box,'p','report-cross-missing',kind==='direct'?'No matching self-reported preference answer.':'No matching everyday-psychology answer.');to.append(box);return}
 const distinct=[...new Map(records.map(x=>[x.number+'|'+x.answer,x])).values()];
 add(box,'p','report-cross-mini',distinct.length+' relevant selected answer'+(distinct.length===1?'':'s'));
 for(const x of distinct.slice(0,2))add(box,'p','report-cross-response',fmt(x)+(x.intent&&x.intent!=='Not specified'?' · '+x.intent:''));
 if(distinct.length>2){
  const detail=add(box,'details','report-cross-more');
  if(expanded)detail.open=true;
  add(detail,'summary','', 'See '+(distinct.length-2)+' more answer links');
  const list=add(detail,'ol','report-cross-list');
  for(const x of distinct.slice(2))add(list,'li','',fmt(x)+(x.intent&&x.intent!=='Not specified'?' · '+x.intent:''));
 }
 to.append(box);
}
function pairCounts(direct,psych){
 const map=new Map();
 for(const [source,questions] of [['direct',direct],['psych',psych]]){
  const indexed=new Map();
  for(const row of questions){const set=indexed.get(row.number)||new Set();set.add(row.tag);indexed.set(row.number,set)}
  for(const tags of indexed.values()){
   const a=[...tags].sort();
   for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
    const key=a[i]+'|'+a[j],p=map.get(key)||{a:a[i],b:a[j],direct:0,psych:0};
    p[source]++;map.set(key,p);
   }
  }
 }
 return [...map.values()].sort((a,b)=>Number(b.direct>0&&b.psych>0)-Number(a.direct>0&&a.psych>0)||
  b.direct+b.psych-a.direct-a.psych||a.a.localeCompare(b.a));
}
function build(d){
 const sec=make('section','report-section report-deep-connections');
 sec.dataset.reportConnections='complete';
 add(sec,'p','report-kicker','THE CONNECTION MAP · EVIDENCE, NOT INFERENCE');
 add(sec,'h2','','The connections behind your answers');
 add(sec,'p','report-cross-lead','Follow the actual answer in each quiz to its coded psychological theme, then to the selected interests and smaller related patterns. A shared label describes a possible association for reflection. It does not prove a cause, diagnose a trait, or discover an interest you did not select.');
 const direct=collect(d,'direct'),psych=collect(d,'psych');
 const active=Object.keys(d.lenses||{}).filter(tag=>direct.some(x=>x.tag===tag)||psych.some(x=>x.tag===tag));
 const shared=active.filter(tag=>direct.some(x=>x.tag===tag)&&psych.some(x=>x.tag===tag));
 const confirmed=(d.interests||[]).filter(chosen);
 const stats=add(sec,'div','report-cross-summary');
 for(const [val,title,detail] of [
  [active.length,'themes in your selected answers','Coded reflection categories'],
  [shared.length,'themes appearing in both quizzes','Descriptive overlap, not validation'],
  [confirmed.length,'directly selected or named topics','Unconfirmed ideas kept separate']
 ]){
  const card=add(stats,'article','report-cross-stat');
  add(card,'strong','',String(val));add(card,'span','',title);add(card,'small','',detail);
 }
 const matrix=add(sec,'div','report-cross-matrix');
 add(matrix,'h3','','1. Full connection matrix');
 add(matrix,'p','report-muted','Every theme supported by a saved answer appears below, not just the top five. Expand a cell to see all contributing question-and-answer links. An answer about adult-media viewing is not counted as an intimate preference.');
 const table=add(matrix,'table','report-cross-table');
 add(table,'caption','','Answer-linked themes across both questionnaires');
 const header=add(add(table,'thead'),'tr');
 for(const name of ['Psychological theme','Intimate preference answers','Everyday psychology answers','Link status'])add(header,'th','',name).scope='col';
 const tbody=add(table,'tbody');
 for(const tag of active){
  const row=add(tbody,'tr');
  const l=add(row,'th','report-cross-theme',label(d,tag));l.scope='row';
  evidenceCell(add(row,'td'),evidenceFor(direct,tag),'direct');
  evidenceCell(add(row,'td'),evidenceFor(psych,tag),'psych');
  add(row,'td','report-cross-status',shared.includes(tag)?'Both quizzes · thematic overlap':direct.some(x=>x.tag===tag)?'Intimate responses only':'Everyday responses only');
 }
 if(!active.length)add(matrix,'p','report-muted','Answer the questionnaires to populate the evidence matrix.');
 const sub=add(sec,'div','report-cross-subpatterns');
 add(sub,'h3','','2. Smaller patterns that travel together');
 add(sub,'p','report-muted','A sub-connection is a pair of themes occurring in the same selected answer. These are not proof of a psychological relationship, cause, or new preference.');
 const pairs=pairCounts(direct,psych);
 const top=pairs.slice(0,45);
 const pairTable=add(sub,'table','report-cross-table report-cross-pair-table');
 const hp=add(add(pairTable,'thead'),'tr');
 for(const name of ['Theme pair','Intimate answers','Everyday answers','Evidence'])add(hp,'th','',name).scope='col';
 const tb=add(pairTable,'tbody');
 for(const p of top){
  const row=add(tb,'tr');
  const th=add(row,'th','',label(d,p.a)+' + '+label(d,p.b));th.scope='row';
  add(row,'td','',p.direct+' question'+(p.direct===1?'':'s'));
  add(row,'td','',p.psych+' question'+(p.psych===1?'':'s'));
  add(row,'td','',p.direct&&p.psych?'Occurs in both kinds of answer':'Appears in one questionnaire only');
 }
 if(pairs.length>top.length)add(sub,'p','report-muted', 'Showing '+top.length+' of '+pairs.length+' theme pairs to keep the export readable.');
 const chosenSection=add(sec,'div','report-cross-topics');
 add(chosenSection,'h3','','3. Interest-by-interest connection paths');
 add(chosenSection,'p','report-muted','Only your actual Interested / Curious marks or specifically named quiz topics appear as personal profiles below. Each pathway shows every relevant theme, supporting questions on both sides, and other *selected* topics that share the theme.');
 if(!confirmed.length)add(chosenSection,'p','report-muted','No directly confirmed or specifically named topics are available yet. Complete or mark some questions to populate this section.');
 for(const item of confirmed){
  const art=add(chosenSection,'article','report-cross-topic');
  const status=item.directSelection===2?'You marked Interested':item.directSelection===1?'You marked Curious':'Specifically named in your answers';
  add(art,'p','report-kicker',status+' · '+item.category);
  add(art,'h4','',item.name);
  add(art,'p','report-cross-small','This is your selected topic. Its connections below are interpretations of answer categories, not an explanation of its origin.');
  const relevant=[...new Set(item.themeTags||[])].filter(tag=>d.lenses?.[tag]);
  for(const tag of relevant){
   const block=add(art,'div','report-cross-topic-lens');
   add(block,'h5','',label(d,tag));
   const questions=add(block,'div','report-cross-two-sides');
   const a=add(questions,'div','report-cross-side');add(a,'h6','','Intimate questionnaire');
   evidenceCell(a,evidenceFor(direct,tag),'direct');
   const b=add(questions,'div','report-cross-side');add(b,'h6','','Everyday psychology');
   evidenceCell(b,evidenceFor(psych,tag),'psych');
   add(block,'p','report-cross-interpret','Reflection: '+(d.lenses[tag].detail||'Consider whether this theme feels relevant in your own words.'));
   const neighbors=confirmed.filter(other=>other.id!==item.id&&(other.themeTags||[]).includes(tag));
   if(neighbors.length)add(block,'p','report-cross-neighbor','Other selected topics sharing this theme: '+neighbors.map(x=>x.name).slice(0,8).join(' · '));
  }
  if(!relevant.length)add(art,'p','report-muted','No shared coded theme was identified for this named interest.');
 }
 const caution=add(sec,'p','report-cross-caution','Read this as a map of your answers, not a map of hidden desires. Explicit boundaries and fantasy-only choices take priority; they never become inferred real-world intentions. The psychology quiz is not a second independent measure of intimate preference.');
 return sec;
}
// The readable PDF keeps every original questionnaire answer in its appendices,
// but does not print the same evidence dozens of times in multiple themed maps.
// Expanded evidence remains available through the full-detail report choice.
function compactReport(root){
 if(!root||root.dataset.readableReport==='true')return root;
 root.dataset.readableReport='true';
 // The interest profiles below already contain dedicated, source-linked analysis.
 // Reprinting the cross-map once per theme for every interest adds enormous duplication.
 const duplicated=root.querySelector('.report-deep-connections .report-cross-topics');
 if(duplicated)duplicated.remove();
 root.querySelectorAll('.report-cross-more').forEach(detail=>detail.remove());
 const pairs=[...root.querySelectorAll('.report-cross-pair-table tbody tr')];
 for(const row of pairs.slice(12))row.remove();
 // Main summary needs only the most useful themes; the expanded edition
 // includes every thread and sub-pattern with supporting evidence.
 for(const item of [...root.querySelectorAll('.report-whole-person .report-person-thread')].slice(3))item.remove();
 for(const item of [...root.querySelectorAll('.report-whole-person .report-person-weave')].slice(3))item.remove();
 const sections=[...root.querySelectorAll('section.report-section')];
 const activities=sections.find(el=>el.querySelector('h2')?.textContent.startsWith('Your selected activities and how they intersect'));
 if(activities){
  const answers=[...activities.querySelectorAll('article.report-answer')];
  for(const card of answers.slice(5))card.remove();
  if(answers.length>5){
   const note=make('p','report-muted','Showing five representative selections here to prevent repetition. All original question responses remain in Appendices A and B.');
   activities.append(note);
  }
 }
 const interests=sections.find(el=>el.querySelector('h2')?.textContent.startsWith('04 ·'));
 if(interests){
  const profiles=[...interests.querySelectorAll('article.report-interest')];
  const extra=profiles.slice(8);
  // One readable, answer-linked profile instead of repeating an entire
  // multi-page chapter for each interest. Full evidence is still in the
  // separately available expanded edition and original-answer appendices.
  for(const original of profiles.slice(0,8)){
   const card=make('article','report-interest report-interest-readable');
   const title=original.querySelector('h3')?.textContent||'Selected interest';
   add(card,'p','report-kicker','PERSONAL INTEREST · READABLE PROFILE');
   add(card,'h3','',title);
   const status=original.querySelector('.report-status')?.textContent;
   if(status)add(card,'p','report-status',status);
   const lead=original.querySelector('.report-lead')?.textContent;
   if(lead)add(card,'p','',lead);
   const sections=[...original.querySelectorAll(':scope > h4')];
   const following=label=>sections.find(x=>x.textContent.includes(label))?.nextElementSibling?.textContent||'';
   const reason=following('Why this topic appears')||following('What the results actually indicate');
   const psychology=following('Psychology and possible associations')||following('The psychology tied');
   if(reason)add(card,'p','',reason);
   if(psychology)add(card,'p','',psychology);
   const proof=[...original.querySelectorAll('.report-evidence li')].slice(0,2);
   if(proof.length){
    add(card,'strong','','Examples from my actual answers');
    const list=add(card,'ul','report-evidence');
    for(const item of proof)add(list,'li','',(item.innerText||item.textContent).trim().replace(/\s+/g,' ').slice(0,360));
   }
   const script=original.querySelector('.report-script')?.textContent;
   if(script)add(card,'p','report-script',script);
   add(card,'p','report-muted','For further evidence, original answers and personal notes, see the appendices or select the expanded report. Curiosity and fantasy are not consent.');
   original.replaceWith(card);
  }
  for(const item of extra)item.remove();
  for(const cluster of interests.querySelectorAll('.report-cluster'))if(!cluster.querySelector('article.report-interest'))cluster.remove();
  if(extra.length){
   const summary=make('div','report-readable-remaining');
   add(summary,'h3','','Other topics included in my results');
   add(summary,'p','report-muted','These topics remain recorded in my selected-interest overview and original answers. The expanded report offers an individual deep-dive for every topic.');
   const list=add(summary,'ul','');
   for(const item of extra){
    const title=item.querySelector('h3')?.textContent||'Selected topic';
    add(list,'li','',title);
   }
   interests.append(summary);
  }
 }
 const unconfirmed=sections.find(el=>el.querySelector('h2')?.textContent.startsWith('05'));
 if(unconfirmed){
  const grouped=unconfirmed.querySelector('.report-unconfirmed-collection');
  if(grouped){
   const detailed=[...grouped.querySelectorAll('article.report-interest')];
   if(detailed.length){
    const brief=make('div','report-readable-remaining');
    add(brief,'h4','','Unconfirmed possibilities for reading');
    add(brief,'p','report-muted','These are not declared preferences. The expanded report contains their individual analyses.');
    const list=add(brief,'ul','');
    for(const original of detailed){
     add(list,'li','',(original.querySelector('h3')?.textContent||'Unconfirmed topic')+' · unconfirmed');
     original.remove();
    }
    grouped.append(brief);
   }
  }
  const discover=[...unconfirmed.querySelectorAll('article.report-discover-card')];
  if(discover.length){
   const brief=make('div','report-readable-remaining');
   add(brief,'h4','','Other optional topics to consider');
   const list=add(brief,'ul','');
   for(const original of discover){
    add(list,'li','',(original.querySelector('h5')?.textContent||'Optional topic')+' · not a declared interest');
    original.remove();
   }
   const rootList=unconfirmed.querySelector('.report-discover')||unconfirmed;
   rootList.append(brief);
  }
 }
 const note=make('p','report-muted','READABLE EDITION · Prioritizes practical insights and key supporting examples. Full questionnaire responses remain in the appendices; an expanded evidence edition is available separately.');
 const first=root.querySelector('.report-visual-dashboard');
 if(first)first.prepend(note);else root.prepend(note);
 return root;
}
function enhancePersonal(root,d){
 if(!root||root.querySelector('.report-deep-connections')||!d)return root;
 const child=build(d);
 const overview=[...root.children].find(el=>el.matches?.('section')&&el.querySelector('h2')?.textContent.startsWith('01'));
 if(overview?.nextSibling)root.insertBefore(child,overview.nextSibling);
 else root.append(child);
 return root;
}
/* Short edition, leaving existing detailed and expanded editions available. */
function highlightsReport(root){
 if(!root||root.dataset.highlightsReport==='true')return root;
 compactReport(root);root.dataset.highlightsReport='true';root.classList.add('report-highlights-edition');
 const cover=root.querySelector('.report-cover'),title=cover?.querySelector('h1');if(title)title.textContent='My Personal Insights';
 const roadmap=cover?.querySelector('.report-roadmap');if(roadmap)roadmap.replaceChildren(make('strong','','YOUR HIGHLIGHTS EDITION'),make('p','','Main themes, selected interests, boundaries and next steps. Original responses and full evidence are available in the detailed and expanded reports.'));
 const overview=[...root.children].find(el=>el.querySelector(':scope > h2')?.textContent.startsWith('01 ·'));
 if(overview){const d=window.AfterDarkCanonicalReport?.buildData?.();const top=Object.entries(d?.axes?.combined||{}).filter(([k,v])=>v>0&&d.lenses?.[k]).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>d.lenses[k].label);const block=make('div','report-highlights-summary');add(block,'h3','','Start here');add(block,'p','','Most represented themes in your selected answers: '+(top.join(' · ')||'More answers are needed')+'. These are descriptive patterns, not personality diagnoses.');add(block,'p','','Your stated interests and boundaries take priority over suggestions. Start with one theme that feels meaningful and one optional conversation or reflection.');overview.prepend(block);}
 root.querySelectorAll('.report-appendix').forEach(el=>el.remove());
 for(const n of root.querySelectorAll('p'))if(!n.children.length&&/appendices/i.test(n.textContent))n.textContent=n.textContent.replace(/Appendices A and B|the appendices|appendices/gi,'the separately available detailed report');
 root.querySelectorAll('.report-comparison-pair').forEach((el,i)=>{if(i>=4)el.remove()});
 root.querySelectorAll('.report-cross-pair-table tbody tr').forEach((el,i)=>{if(i>=6)el.remove()});
 root.querySelectorAll('.report-person-thread').forEach((el,i)=>{if(i>=2)el.remove()});
 root.querySelectorAll('.report-person-weave').forEach((el,i)=>{if(i>=2)el.remove()});
 return root;
}
// Remove duplicate general guidance, while retaining every original answer in the appendices
// and every topic's own specific meaning, evidence links and boundary information.
function consolidateFull(root){
 const repeated=/^(Some possibilities include sensation, attention, trust, novelty|An interest can be part of healthy adult sexuality|Partner responses are independent\.|Reconsider or seek professional support if it involves pressure|This interest was specifically named in an answer you selected|These are optional, named possibilities inspired by the interest)/;
 for(const card of root.querySelectorAll('article.report-interest')){
  for(const p of card.querySelectorAll(':scope > p'))if(repeated.test(p.textContent)){
   const heading=p.previousElementSibling;if(heading?.tagName==='H4'&&/Possible origins|Comfort, safety and limits/.test(heading.textContent)&&p.nextElementSibling?.tagName!=='P')heading.remove();
   p.remove();
  }
  // These general questions and the generic opener are shared by all profiles.
  // Keep the topic-specific reflection question, meaningful theme-specific prompts,
  // and individual safety / fantasy-only guidance on each card.
  for(const sentence of card.querySelectorAll(':scope > .report-script'))if(/I learned about .*I don.t expect you/.test(sentence.textContent))sentence.remove();
  for(const li of card.querySelectorAll(':scope > ul:not(.report-evidence):not(.report-lenses):not(.report-related):not(.report-idea-list) > li')){
   if(/^(What would help you feel safe saying yes|Would this be enjoyable only as imagination|What is an unambiguous no)/.test(li.textContent))li.remove();
  }
  for(const list of card.querySelectorAll('.report-evidence')){
   const entries=[...list.querySelectorAll(':scope > li')];if(entries.length<3)continue;
   const remaining=entries.slice(2);const refs=remaining.map(x=>x.querySelector('strong')?.textContent?.match(/Q\d+/)?.[0]).filter(Boolean);
   if(refs.length!==remaining.length)continue;
   remaining.forEach(x=>x.remove());add(list,'li','report-muted','Additional linked questions: '+refs.join(', ')+'. Read the complete response record in the appendices.');
  }
 }
 // Keep all named/unconfirmed topics, but remove duplicate full profile paragraphs for unconfirmed suggestions.
 for(const card of root.querySelectorAll('.report-unconfirmed-collection article.report-interest')){
  const keep=new Set([...card.children].filter(x=>x.matches('h3,.report-kicker,.report-status,.report-intent-label,.report-lead,.report-lenses,.report-evidence,.report-scoring-caption')));
  const headings=[...card.querySelectorAll(':scope > h4')];for(const h of headings){if(/Why this topic appears|Psychology and possible associations|Evidence from your answers/.test(h.textContent)){keep.add(h);let n=h.nextElementSibling;while(n&&n.tagName!=='H4'){keep.add(n);n=n.nextElementSibling;}}}
  for(const child of [...card.children])if(!keep.has(child))child.remove();
  add(card,'p','report-muted','This is an unconfirmed connection for reflection, not a declared interest. See the report’s shared guidance and original answers.');
 }
 // Cross-topic paths need not repeat entire theme-wide answer lists.
 for(const path of root.querySelectorAll('.report-cross-topic')){
  for(const details of path.querySelectorAll('.report-cross-more'))details.remove();
 }
 // The full cross-theme matrix and the original answer appendices are the reference.
 // Topic paths retain the theme names, explanatory paragraphs and question IDs.
 for(const path of root.querySelectorAll('.report-cross-topic')){
  for(const box of path.querySelectorAll('.report-cross-evidence')){
   const answers=[...box.querySelectorAll('.report-cross-response')];
   if(!answers.length)continue;
   const refs=answers.map(x=>x.textContent.match(/^Q\d+/)?.[0]).filter(Boolean);
   if(!refs.length)continue;
   answers.forEach(x=>x.remove());
   add(box,'p','report-cross-small','Example question links: '+refs.join(', ')+'. See the full connection matrix and answer appendices for their wording.');
  }
 }
 const limits=[...root.querySelectorAll(':scope > section')].find(x=>x.querySelector(':scope > h2')?.textContent.startsWith('07 ·'));
 if(limits){
  add(limits,'p','report-muted','Common guidance applies to every profile: a directly named choice is stronger evidence than broad theme matching, but neither choice establishes willingness to act. Ideas are optional. Possible influences are not verified causes. Respect freely given consent, safety, boundaries and fantasy-only choices; seek qualified support for distress, impairment or risk. All saved answers remain in the appendices.');
  add(limits,'p','report-muted','For any topic you want to discuss, try: “I’m reflecting on this topic. I don’t expect you to agree or participate. Would you be comfortable talking about it?” Ask what would help both people say yes, maybe, or no without pressure; what belongs only in imagination; and what information is needed before deciding anything.');
 }
}
// Evidence cards are built exclusively from saved selections, not inferred traits.
function discovery(d,interactive=false){
 const root=make('div','report-discovery');
 add(root,'h3','','Your answers at a glance');
 add(root,'p','report-muted','These are recurring coded themes, not personality scores or clinical findings. One answer can support several themes.');
 const direct=collect(d,'direct'),psych=collect(d,'psych');
 const rows=Object.keys(d.lenses||{}).map(tag=>({tag,a:evidenceFor(direct,tag),b:evidenceFor(psych,tag)})).filter(t=>t.a.length||t.b.length);
 const count=items=>new Set(items.map(x=>x.number)).size;
 rows.sort((a,b)=>Number(!!b.a.length&&!!b.b.length)-Number(!!a.a.length&&!!a.b.length)||Math.min(count(b.a),count(b.b))-Math.min(count(a.a),count(a.b))||count(b.a)+count(b.b)-count(a.a)-count(a.b));
 if(!rows.length)add(root,'p','','No coded themes yet. Complete either questionnaire to populate this view.');
 for(const row of rows.slice(0,5)){
  const c=make(interactive?'details':'article','report-discovery-card');
  const head=add(c,interactive?'summary':'h4','',label(d,row.tag));
  const ac=count(row.a),bc=count(row.b);
  add(c,'p','report-discovery-count',ac+' Sexual Psychology question'+(ac===1?'':'s')+' · '+bc+' Personality & Relationship Psychology question'+(bc===1?'':'s'));
  add(c,'p','',ac&&bc?'This theme occurs in both sets of answers. Consider whether the meaning is similar across contexts or simply uses a shared category.':'This theme occurs in one questionnaire only. The other questionnaire does not provide corresponding evidence.');
  const evidence=add(c,'div','report-discovery-evidence');
  for(const [title,items] of [['Sexual Psychology',row.a],['Personality & Relationship Psychology',row.b]])if(items.length){
   const witness=items[0];const entry=add(evidence,'p','');add(entry,'strong','',title+' Q'+witness.number+': ');entry.append(document.createTextNode(witness.answer+(witness.intent&&witness.intent!=='Not specified'?' ('+witness.intent+')':'')));
  }
  add(c,'p','report-discovery-prompt','Reflect: When does '+label(d,row.tag).toLowerCase()+' matter to me, and when might the same answer mean something different?');
  root.append(c);
 }
 const omitted=[];for(const [key,title] of [['direct','Sexual Psychology'],['psych','Personality & Relationship Psychology']]){
  const qs=d[key]?.questions||[],unanswered=qs.filter(q=>!q.selected?.length);
  if(unanswered.length)omitted.push(title+': '+unanswered.length+' questions without selected answers');
 }
 if(omitted.length)add(root,'p','report-muted','Still unexplored: '+omitted.join(' · ')+'. Missing answers are unknown, not negative responses.');
 return root;
}
function mountDiscovery(){
 const button=document.getElementById('uw-discover-preview'),area=document.getElementById('uw-discover-content');
 if(!button||!area)return;
 button.onclick=()=>{if(!area.hidden){area.hidden=true;area.replaceChildren();button.setAttribute('aria-expanded','false');return;}
 const d=window.AfterDarkCanonicalReport?.buildData?.();area.replaceChildren(d?discovery(d,true):make('p','','Complete a questionnaire first.'));area.hidden=false;button.setAttribute('aria-expanded','true');};
 // Do not retain a private preview after navigating away from its report center.
 document.addEventListener('click',e=>{const tab=e.target.closest('[data-tab]');if(tab&&tab.dataset.tab!=='notebook'){area.hidden=true;area.replaceChildren();button.setAttribute('aria-expanded','false');}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountDiscovery,{once:true});else mountDiscovery();
// Keep the complete response record and every named topic in Comprehensive.
 // A reference index replaces repeated copies of the same question and theme paragraphs.
function editorialReference(root,d){
 if(!d)return;
 const paths=root.querySelector('.report-cross-topics');
 if(paths){
  const selected=(d.interests||[]).filter(chosen),direct=collect(d,'direct'),psych=collect(d,'psych');
  const table=make('table','report-cross-table report-editorial-index');
  const head=add(add(table,'thead'),'tr');for(const title of ['Topic and status','Related themes','Question references'])add(head,'th','',title);
  const body=add(table,'tbody');
  for(const item of selected){
   const row=add(body,'tr');const name=add(row,'th','',item.name);name.scope='row';
   add(name,'small','',item.directSelection===2?'Interested':item.directSelection===1?'Curious':'Named in a selected answer');
   const tags=[...new Set(item.themeTags||[])].filter(t=>d.lenses?.[t]);
   add(row,'td','',tags.map(t=>label(d,t)).join(' · ')||'No coded theme');
   const cell=add(row,'td','');
   for(const [kind,records] of [['A',direct],['B',psych]]){
    const refs=[...new Set(records.filter(r=>tags.includes(r.tag)).map(r=>r.number))].sort((a,b)=>a-b);
    if(refs.length)add(cell,'p','',kind+': '+refs.join(', '));
   }
  }
  paths.replaceChildren(make('h3','','3. Selected-topic evidence index'),make('p','report-muted','A = Sexual Psychology; B = Personality & Relationship Psychology. The question numbers link each topic to coded evidence in the full connection matrix and original answer appendices. Shared themes do not establish a cause or a preference.'),table);
 }
 const profiles=[...root.querySelectorAll('article.report-interest')];
 for(const card of profiles){
  const item=(d.interests||[]).find(x=>x.id===card.dataset.reportInterest);
  if(!item)continue;
  // Theme explanations are already printed in the theme dictionary, not repeated in every card.
  const lenses=card.querySelector('.report-lenses');
  if(lenses){const labels=[...lenses.querySelectorAll('li strong')].map(x=>x.textContent.replace(/:\s*$/,''));if(labels.length)lenses.replaceWith(make('p','report-muted','Related themes: '+labels.join(' · ')+'. See the theme explanations and evidence index.'));}
  const references=[];
  for(const list of card.querySelectorAll('.report-evidence')){
   const prev=list.previousElementSibling;const title=prev?.textContent||'';
   const refs=[...new Set([...list.textContent.matchAll(/Q(\d+)/g)].map(x=>Number(x[1])))].sort((a,b)=>a-b);
   if(!refs.length)continue;
   const kind=/psychology/i.test(title)?'B':/sexual|preference/i.test(title)?'A':'Question';
   references.push(kind+': '+refs.join(', '));
   list.replaceWith(make('p','report-muted','Evidence references — '+kind+': '+refs.join(', ')+'. Full wording appears in the answer appendices.'));
  }
  // Generic partner prompts repeat across profiles; keep the topic-specific opener,
  // specific interpretation, options, related topics and explicit safety limits.
  for(const p of card.querySelectorAll(':scope > p')){
   if(/^If both people want to explore anything in real life, agree on a low-pressure option/.test(p.textContent))p.remove();
  }
  if(!chosen(item)){
   const title=card.querySelector('h3')?.textContent||item.name;
   const intro=card.querySelector('.report-lead')?.textContent||item.description||'';
   const unique=item.psychology||item.psych||'';
   const simple=make('article','report-reference-card');simple.dataset.reportInterest=item.id;
   add(simple,'h4','',title);add(simple,'p','report-muted','Unconfirmed suggestion — not a stated preference');
   if(intro)add(simple,'p','',intro);
   if(unique&&unique!==intro)add(simple,'p','',unique);
   add(simple,'p','report-muted','Themes: '+(item.themeTags||[]).map(t=>label(d,t)).join(' · '));
   if(references.length)add(simple,'p','report-muted','Evidence: '+references.join(' | '));
   card.replaceWith(simple);
  }
 }
 // The matrix preserves every question reference and one concrete answer per cell.
 // Avoid printing identical full response sentences in several rows; the original
 // selected answer text, notes and stated intentions remain in the appendices.
 for(const box of root.querySelectorAll('.report-cross-matrix .report-cross-evidence')){
  const details=box.querySelector('.report-cross-more');
  const answers=[...box.querySelectorAll('.report-cross-response')];
  const all=[...answers,...(details?.querySelectorAll('li')||[])];
  const refs=[...new Set(all.map(x=>x.textContent.match(/^Q(\d+)/)?.[1]).filter(Boolean).map(Number))].sort((a,b)=>a-b);
  if(!refs.length)continue;
  answers.slice(1).forEach(x=>x.remove());details?.remove();
  add(box,'p','report-cross-small','Question references: '+refs.join(', ')+'. See the corresponding answer appendix.');
 }
 const matrixIntro=root.querySelector('.report-cross-matrix > p.report-muted');
 if(matrixIntro)matrixIntro.textContent='Every supported theme appears below. Each cell retains one answer example and all contributing question numbers. Full answer wording appears in the matching appendices.';
 // The separate optional-topic module has names, specific descriptions and thematic
 // explanations. Its repeated raw answer quotes and repeated disclaimers are
 // already carried by the connection matrix and module introduction.
 for(const card of root.querySelectorAll('.report-discover-card')){
  card.querySelectorAll('.report-discover-answer,.report-discover-eyebrow').forEach(x=>x.remove());
  for(const p of card.querySelectorAll('p.report-muted'))if(p.textContent.startsWith('Why explore it?'))p.remove();
  card.classList.add('report-discover-compact');
 }
 // Consolidate repeated activity evidence by retaining the actual original selections
 // in the appendices and the theme links in a compact index.
 const activities=[...root.querySelectorAll(':scope > section')].find(x=>x.querySelector('h2')?.textContent.startsWith('Your selected activities and how they intersect'));
 if(activities){
  const cards=[...activities.querySelectorAll('article.report-answer')];
  for(const card of cards){const heading=card.querySelector('h3,h4,strong')?.textContent;const theme=[...card.querySelectorAll('p')].find(p=>/^Themes:/.test(p.textContent));if(heading&&theme){const line=make('div','report-reference-card');add(line,'strong','',heading);add(line,'p','',theme.textContent);card.replaceWith(line);}}
 }
}
function editorialFlow(root,mode){
 if(mode==='full')return;
 // The whole-person section, discovery summary and main visual map carry the
 // integrated story. Avoid printing the second map and repeated activity catalogs.
 root.querySelectorAll('.unwrapped-web-section').forEach(x=>x.remove());
 if(mode==='highlights'){
  const sections=[...root.querySelectorAll(':scope > section')];
  const comm=sections.find(x=>x.querySelector('h2')?.textContent.startsWith('06 ·'));
  // Whole-person retains the conversation script and practical week.
  if(comm&&root.querySelector('.report-person-communication'))comm.remove();
  root.querySelectorAll('.report-visual-dashboard .report-connection-map').forEach(x=>x.remove());
 }else{
  const matrix=root.querySelector('.report-deep-connections .report-cross-matrix');
  if(matrix){
   // Preserve the counts, theme and explicit evidence references in the Detailed edition.
   for(const box of matrix.querySelectorAll('.report-cross-evidence')){
    const responses=[...box.querySelectorAll('.report-cross-response')];
    if(responses.length>1)responses.slice(1).forEach(x=>x.remove());
   }
  }
  // The duplicated theme comparison appears in the discovery summary and connection matrix.
  const extra=[...root.querySelectorAll(':scope > section')].find(x=>x.querySelector('h2')?.textContent.startsWith('03 ·'));
  if(extra&&matrix)extra.remove();
 }
}
function edition(root,mode='readable'){
 if(!root)return root;
 const title=root.querySelector('.report-cover h1'),roadmap=root.querySelector('.report-roadmap');
 if(mode==='highlights'){
  highlightsReport(root);
  // Focus on the interpretation, a small number of answer-linked examples and practical guidance.
  for(const section of [...root.querySelectorAll(':scope > section.report-section')]){
   const heading=section.querySelector(':scope > h2')?.textContent||'';
   if(/^(02 ·|03 ·|05 ·|Your selected activities|Understanding how associations|Sex toy guide|Selected adult-media interests)/.test(heading))section.remove();
   if(heading.startsWith('04 ·')){
    [...section.querySelectorAll('article.report-interest')].slice(2).forEach(x=>x.remove());
    section.querySelectorAll('.report-cluster').forEach(x=>{if(!x.querySelector('article.report-interest'))x.remove()});
    section.querySelectorAll('.report-readable-remaining').forEach(x=>x.remove());
   }
  }
  root.querySelectorAll('.report-deep-connections').forEach(x=>x.remove());
  root.querySelectorAll('.report-glance,.report-quick-map,.report-web-section').forEach(x=>x.remove());
  const dashboard=root.querySelector('.report-visual-dashboard');if(dashboard){dashboard.querySelectorAll('.report-visual-classification,.report-visual-matrix-wrap').forEach(x=>x.remove());}
  const boundary=[...root.querySelectorAll(':scope > section.report-section')].find(x=>x.querySelector('h2')?.textContent.startsWith('Confirmed selections'));if(boundary){const heading=[...boundary.querySelectorAll(':scope > h3')].find(x=>x.textContent.startsWith('Suggestions for reading'));if(heading){const next=heading.nextElementSibling;if(next?.tagName==='UL')next.remove();heading.remove();}}
  root.querySelectorAll('.report-whole-person .report-person-chapter').forEach(x=>{
   const h=x.querySelector('h3')?.textContent||'';
   if(/^(1\.|7\.)/.test(h))x.remove();
   if(h.startsWith('3.'))[...x.querySelectorAll('.report-person-contrast')].slice(1).forEach(y=>y.remove());
   if(h.startsWith('5.'))[...x.querySelectorAll('.report-person-step')].slice(2).forEach(y=>y.remove());
  });
  root.querySelectorAll('.report-appendix').forEach(x=>x.remove());
  root.querySelectorAll('.report-visual-dashboard .unwrapped-web').forEach(x=>x.remove());
 }else if(mode==='full'){
  root.classList.add('report-comprehensive-edition');consolidateFull(root);editorialReference(root,window.AfterDarkCanonicalReport?.buildData?.());
  if(title)title.textContent='My Comprehensive Personal Report';
 }else{
  compactReport(root);
  root.classList.add('report-detailed-edition');
  root.querySelectorAll('.report-glance,.report-quick-map,.report-cross-more').forEach(x=>x.remove());
  const profiles=[...root.querySelectorAll('.report-interest-readable')];for(const card of profiles){const list=card.querySelector('.report-evidence');if(list){const items=[...list.querySelectorAll('li')];items.slice(2).forEach(x=>x.remove());}}
  if(title)title.textContent='My Detailed Personal Report';
  root.querySelectorAll('.report-appendix').forEach(x=>x.remove());
  // Extensive catalogs and full background discussions remain in Comprehensive.
  for(const section of [...root.querySelectorAll(':scope > section.report-section')]){
   const heading=section.querySelector(':scope > h2')?.textContent||'';
   if(/^(05 ·|Understanding how associations|Sex toy guide|Selected adult-media interests)/.test(heading))section.remove();
  }
 }
 if(mode!=='full')for(const n of root.querySelectorAll('p,li'))if(!n.children.length&&/appendix|appendices|the separately available detailed report/i.test(n.textContent))n.textContent=n.textContent.replace(/(?:Appendices A and B|Appendix A|Appendix B|the appendices|appendices|the separately available detailed report)/gi,'the comprehensive report');
 const label=mode==='highlights'?'PERSONAL HIGHLIGHTS':mode==='full'?'PERSONAL COMPREHENSIVE':'PERSONAL DETAILED';
 if(roadmap)roadmap.replaceChildren(make('strong','',label),make('p','',mode==='full'?'Expanded topic profiles, linked evidence and all original questionnaire answers; repeated general guidance is consolidated.':mode==='highlights'?'Key discoveries, selected evidence, boundaries and practical next steps. Full answers and background material are in the comprehensive edition.':'A deeper reading of your patterns, selected evidence, personal profiles and practical guidance. Complete original answers, catalogs and expanded evidence are in the comprehensive edition.'));
 if(mode!=='full')for(const n of root.querySelectorAll('p'))if(!n.children.length)n.textContent=n.textContent.replace(/Unconfirmed ideas appear separately in Section 05\./g,'Unconfirmed ideas are included in the comprehensive edition.');
 const d=window.AfterDarkCanonicalReport?.buildData?.();
 const overview=[...root.children].find(x=>x.querySelector(':scope > h2')?.textContent.startsWith('01 ·'));
 if(d&&overview){
  const old=overview.querySelector('.report-highlights-summary');if(old)old.remove();
  const insight=overview.querySelector('.report-insight');if(insight)insight.remove();
  const summary=discovery(d,false);overview.prepend(summary);
  if(mode==='highlights'){
   // Concise edition includes the three best-supported discovery cards.
   [...summary.querySelectorAll('.report-discovery-card')].slice(3).forEach(x=>x.remove());
   [...root.querySelectorAll('.report-whole-person .report-person-weave')].slice(1).forEach(x=>x.remove());
  }
 }
 editorialFlow(root,mode);
 const toc=make('nav','report-linked-contents');toc.setAttribute('aria-label','Report contents');
 add(toc,'h3','','Find your way through this report');
 const list=add(toc,'ol','');
 [...root.children].filter(x=>x.matches('section')&&x.querySelector(':scope > h2')).forEach((section,i)=>{
  section.id='uw-pdf-section-'+(i+1);
  const link=make('a','',section.querySelector(':scope > h2').textContent);link.href='#'+section.id;
  add(list,'li','').append(link);
 });
 const cover=root.querySelector('.report-cover');if(cover)cover.append(toc);
 return root;
}
window.UnwrappedReportConnections=Object.freeze({build,enhancePersonal,compactReport,highlightsReport,edition,discovery});
})();
