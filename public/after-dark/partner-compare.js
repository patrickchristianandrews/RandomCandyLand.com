/* Unwrapped: consent-based, on-device two-person report comparison.
   Individual selected-report files only. Never loads or overwrites full quiz state. */
(()=>{'use strict';
const FORMAT='unwrapped-shared-comparison-v1', $=id=>document.getElementById(id);
const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n};
const cap=(s,n=180)=>String(s||'').slice(0,n);
const cleanLabel=s=>cap(s,110).trim().toLocaleLowerCase();
const status=msg=>{const n=$('uc-status');if(n)n.textContent=msg};
const canBuild=()=>window.AfterDarkCanonicalReport?.buildData?.();
let selection={interest:new Set(),theme:new Set(),answers:new Set(),toys:new Set()};
let selectionVersion='';
const interesting=d=>d.interests||[];
const isNamed=i=>Boolean(i.directSelection>0||i.specificSelected);
const isConfirmed=i=>/^(?:marked interested|marked curious|interested|curious|named in (?:selected )?sexual[- ]quiz (?:selections|answers?|response)|named in a selected answer|specifically selected)$/i.test(String(i.status||'').trim());
// Preserve deliberately selected choices while reviewing the same response set;
// a new or edited response set requires fresh disclosure decisions.
function prepareSelection(d){
 const fingerprint=JSON.stringify([interesting(d).map(x=>[x.id,x.confidenceType]),
   d.axes?.combined||{},...['direct','psych'].map(k=>(d[k]?.questions||[]).map(q=>[q.number,q.selected?.map(x=>x.text),q.intentLabel]))]);
 if(selectionVersion!==fingerprint){Object.values(selection).forEach(set=>set.clear());selectionVersion=fingerprint;}
}
function exportChoices(){
 const d=canBuild(),root=$('uc-select');if(!root)return;
 root.replaceChildren();
 if(!d){root.append(E('p','Take one or both quizzes to create a selected report.'));return}
 prepareSelection(d);
 const intro=E('p','Everything starts OFF. Choose what you want to disclose. Optional suggested topics and toy guidance require separate, individual selection. Sharing a topic never means agreeing to it.','uc-note');root.append(intro);
 const everyday=E('button','Select everyday psychology highlights','btn alt');everyday.type='button';
 everyday.onclick=()=>{
  for(const [key,value] of Object.entries(d.axes?.psych||{}))if(Number(value)>0&&d.lenses?.[key])selection.theme.add(key);
  for(const q of d.psych?.questions||[])if(q.selected?.length)selection.answers.add('psych:'+q.number);
  exportChoices();root.dispatchEvent(new Event('change',{bubbles:true}));
 };root.append(everyday);
 const all=E('label',undefined,'uc-check');const allBox=E('input');allBox.type='checkbox';
 all.append(allBox,document.createTextNode(' Include all named topics, themes and answered questions'));
 root.append(all); 
 const entries=[];
 function add(kind,key,text,bulk=true){
  const label=E('label',undefined,'uc-check'),box=E('input');box.type='checkbox';box.checked=selection[kind].has(key);
  box.onchange=()=>{box.checked?selection[kind].add(key):selection[kind].delete(key);allBox.checked=entries.every(e=>e.checked)};
  label.append(box,document.createTextNode(cap(text,180)));root.append(label);if(bulk)entries.push(box);
 }
 root.append(E('h4','Intimate interests and optional reading topics'));
 root.append(E('p','Named topics and optional suggestions are different. You can share a suggestion as a reading topic, but it will not be counted as a stated preference. Suggested topics stay OFF when selecting all.','uc-note'));
 interesting(d).forEach(x=>add('interest',x.id,x.name+(isNamed(x)?' · named in your selections':' · OPTIONAL SUGGESTION, not a stated interest'),isNamed(x)));
 root.append(E('h4','Broader psychology'));
 Object.entries(d.axes?.combined||{}).filter(([k,v])=>v>0&&d.lenses?.[k]).sort((a,b)=>b[1]-a[1]).forEach(([key])=>add('theme',key,d.lenses[key].label));
 const answered=['direct','psych'].flatMap(kind=>(d[kind]?.questions||[]).filter(q=>q.selected?.length).map(q=>({kind,q})));
 if(answered.length){const more=E('details');more.append(E('summary','Optional: choose individual answers'));const body=E('div',undefined,'uc-answer-list');
  answered.forEach(({kind,q})=>{const key=kind+':'+q.number,label=E('label',undefined,'uc-check'),box=E('input');box.type='checkbox';box.checked=selection.answers.has(key);
   box.onchange=()=>{box.checked?selection.answers.add(key):selection.answers.delete(key);allBox.checked=entries.every(e=>e.checked)};
   label.append(box,document.createTextNode(cap((kind==='direct'?'Intimate':'Psychology')+' · '+q.question,170)));body.append(label);entries.push(box)});
  more.append(body);root.append(more)}
 const candidates=window.UnwrappedToyLibrary?.recommend?.(d)||[];
 const toySection=E('details');toySection.append(E('summary','Optional toy information · extra permission required'));
 const body=E('div',undefined,'uc-answer-list');
 body.append(E('p','OFF by default. These contain male, female and partner-use compatibility, safety and fantasy-only labels. Even Include all report highlights does not select them.','uc-note'));
 if(!candidates.length)body.append(E('p','No directly supported toy categories from your quiz choices.','uc-note'));
 for(const item of candidates){
  const label=E('label',undefined,'uc-check'),box=E('input');box.type='checkbox';box.checked=selection.toys.has(item.id);
  box.onchange=()=>{
   if(box.checked&&selection.toys.size>=2){box.checked=false;status('Choose up to two toy categories.');return}
   box.checked?selection.toys.add(item.id):selection.toys.delete(item.id);
  };
  label.append(box,document.createTextNode(item.name+' · '+item.mode));body.append(label);
 }
 toySection.append(body);root.append(toySection);
 allBox.onchange=()=>{
  for(const item of interesting(d))if(isNamed(item))selection.interest.delete(item.id);
  for(const kind of ['theme','answers'])selection[kind].clear();
  if(allBox.checked){interesting(d).filter(isNamed).forEach(x=>selection.interest.add(x.id));Object.entries(d.axes?.combined||{}).filter(([k,v])=>v>0&&d.lenses?.[k]).forEach(([k])=>selection.theme.add(k));answered.forEach(({kind,q})=>selection.answers.add(kind+':'+q.number))}
  entries.forEach(box=>box.checked=allBox.checked)};
 allBox.checked=entries.length>0&&entries.every(e=>e.checked);
}
function build(){
 const d=canBuild();if(!d)return null;prepareSelection(d);
 const interests=interesting(d).filter(x=>selection.interest.has(x.id)).map(x=>({title:cap(x.name,110),category:cap(x.category,80),status:cap(x.confidenceType,105),description:cap(x.description,330),themes:(x.themeTags||[]).slice(0,8).map(k=>cap(d.lenses?.[k]?.label||k,100))}));
 const themes=Object.entries(d.axes?.combined||{}).filter(([k,v])=>v>0&&selection.theme.has(k)&&d.lenses?.[k]).map(([k])=>({label:cap(d.lenses[k].label,110),description:cap(d.lenses[k].detail,330)}));
 const answers=['direct','psych'].flatMap(kind=>(d[kind]?.questions||[]).filter(q=>selection.answers.has(kind+':'+q.number)&&q.selected?.length).map(q=>({quiz:kind,question:cap(q.question,230),selection:q.selected.map(x=>cap(x.text,160)).slice(0,60),intentLabel:kind==='direct'?cap(q.intentLabel,80):''})));
 const toys=(window.UnwrappedToyLibrary?.recommend?.(d)||[]).filter(x=>selection.toys.has(x.id)).slice(0,2)
  .map(x=>({title:cap(x.name,80),mode:cap(x.mode,60),
   male:cap(x.bodyUses?.male?.note,260),female:cap(x.bodyUses?.female?.note,260),
   shared:cap(x.bodyUses?.together,260),safety:cap(x.safety,300)}));
 if(!interests.length&&!themes.length&&!answers.length&&!toys.length)return null;
 const pack={format:FORMAT,version:1,from:'',interests,themes,answers,created:new Date().toISOString()};
 if(toys.length)pack.toys=toys;
 return pack;
}
function save(){
 const pack=build();if(!pack){status('Select at least one item first.');return}
 try{validate(pack);if(new Blob([JSON.stringify(pack,null,2)]).size>1000000)throw Error('Choose fewer items before downloading.')}catch(e){status('Could not prepare share file: '+e.message);return}
 const blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=E('a');
 a.href=url;a.download='unwrapped-shared-report-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 status('Selected report downloaded. Share this file only with someone you trust.');
}
function validate(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.format!==FORMAT||raw.version!==1)throw Error('This is not a supported Partner Share File. Ask the sender to open Unwrapped, choose what to share and download the Partner Share File (.json).');
 const arr=(x,n)=>Array.isArray(x)&&x.length<=n;
 const str=(s,n)=>typeof s==='string'&&s.length<=n;
 if(!str(raw.from,55)||!arr(raw.interests,500)||!arr(raw.themes,50)||!arr(raw.answers,110)||(raw.toys!==undefined&&!arr(raw.toys,2)))throw Error('Unsupported report structure or size.');
 if(!raw.interests.every(x=>x&&str(x.title,110)&&str(x.category,80)&&str(x.status,105)&&str(x.description,330)&&arr(x.themes,8)&&x.themes.every(v=>str(v,100))))throw Error('Invalid interest entries.');
 if(!raw.themes.every(x=>x&&str(x.label,110)&&str(x.description,330)))throw Error('Invalid psychology entries.');
 if(!raw.answers.every(x=>x&&['direct','psych'].includes(x.quiz)&&str(x.question,230)&&arr(x.selection,60)&&x.selection.every(v=>str(v,160))&&str(x.intentLabel||'',80)))throw Error('Invalid answer entries.');
 if(raw.toys&&!raw.toys.every(x=>x&&str(x.title,80)&&str(x.mode,60)&&str(x.male,260)&&str(x.female,260)&&str(x.shared,260)&&str(x.safety,300)))throw Error('Invalid shared toy entries.');
 if(!raw.interests.length&&!raw.themes.length&&!raw.answers.length&&!(raw.toys||[]).length)throw Error('This report contains no shared items.');
 return raw;
}
async function readFile(file){
 if(!file)throw Error('Choose a Partner Share File first.');
 if(file.size>1000000)throw Error('This file is larger than 1 MB. Ask the sender to export a new Partner Share File with fewer selections.');
 if(/\.pdf$/i.test(file.name)||file.type==='application/pdf')throw Error('This is a PDF for reading. Ask for the Partner Share File (.json) instead.');
 let raw;try{raw=JSON.parse(await file.text())}catch{throw Error('This file could not be read as an Unwrapped JSON file. Ask the sender to download a fresh Partner Share File.');}
 if(raw&&raw.format!==FORMAT&&(raw.direct!==undefined||raw.psych!==undefined))throw Error('This appears to be a private quiz backup. Keep it private. To restore your own answers, use Save or restore your personal report above; for comparing, request a Partner Share File.');
 return validate(raw);
}
const uniqueBy=(items,key)=>[...new Map(items.filter(x=>key(x)).map(x=>[key(x),x])).values()];
const topicKey=x=>cleanLabel(x.label||x.title);
const common=(a,b)=>{const map=new Map(uniqueBy(a,topicKey).map(x=>[topicKey(x),x]));return uniqueBy(b,topicKey).filter(x=>map.has(topicKey(x))).map(x=>({one:map.get(topicKey(x)),two:x}))};
const only=(a,b)=>{const keys=new Set(b.map(topicKey));return uniqueBy(a,topicKey).filter(x=>!keys.has(topicKey(x)))};
const addText=(root,title,body)=>{const c=E('article',undefined,'uc-result');c.append(E('h4',title),E('p',body));root.append(c)};
const questionMatches=(a,b)=>{
 const key=x=>x.quiz+':'+String(x.question).trim().toLocaleLowerCase();
 const byQuestion=new Map(uniqueBy(a,key).map(x=>[key(x),x]));
 return uniqueBy(b,key).flatMap(x=>{const first=byQuestion.get(key(x));return first?[{one:first,two:x}]:[]});
};
const readableTheme=s=>{
 const names={
  'chosen vulnerability':'Feeling safe opening up',
  'exploration & reward':'Curiosity and enjoyment',
  'agency & choice':'Personal choices and control',
  'closeness & reassurance':'Closeness and reassurance',
  'feeling seen':'Feeling noticed and appreciated',
  'sensory salience':'Sensations and comfort',
  'expectation and pacing':'Anticipation and timing',
  'visual and cultural codes':'Appearance, style and meaning',
  'fantasy and identity':'Imagination and self-expression',
  'affirmation':'Feeling appreciated',
  'control':'Personal choices and control'
 };
 return names[cleanLabel(s)]||String(s||'');
};
function topicPrompt(label){
 const t=String(label).toLocaleLowerCase();
 if(/trust|safe|boundar|privacy|consent/.test(t))return 'What helps each of us feel safe saying yes, no, or not yet—and what should stay private?';
 if(/communicat|listen|understand|express/.test(t))return 'When something matters, do you prefer to be heard first, asked questions, or offered solutions?';
 if(/novel|explor|curios|experiment|surpris/.test(t))return 'How can we make room for curiosity while respecting different comfort levels and the option not to act?';
 if(/attach|intimac|connect|closeness|affection/.test(t))return 'What small gestures help each of us feel close, and when do we need personal space?';
 if(/affirm|prais|validat|attention/.test(t))return 'Which words or gestures feel encouraging—and which might feel uncomfortable?';
 if(/control|autonom|lead|independ/.test(t))return 'Which choices do we each want to make independently, and which should we plan together?';
 if(/sens|texture|comfort|stress|arousal/.test(t))return 'What environments, sensations, or pacing help each of us feel comfortable?';
 if(/routine|ritual|anticipat|predict/.test(t))return 'How much advance planning versus flexibility feels supportive to each of us?';
 return 'What does this theme mean to each of us, and what is one respectful way we could support each other?';
}
function visualActionPaths(out,labels){
 if(!labels.length)return;
 const wrap=E('section',undefined,'uc-action-paths');
 wrap.append(E('h4','From shared themes to better conversations'),E('p','Choose a relevant question together; these are prompts for learning, not conclusions about either person.','uc-note'));
 for(const label of [...new Set(labels)].slice(0,4)){
  const row=E('div',undefined,'uc-action-path'),topic=E('span',readableTheme(label),'uc-action-topic');
  const arrow=E('span','→','uc-action-arrow'),prompt=E('span',topicPrompt(label),'uc-action-prompt');
  row.append(topic,arrow,prompt);wrap.append(row);
 }
 out.append(wrap);
}

function compare(a,b){
 const out=$('uc-results');out.replaceChildren();
 $('uc-print').hidden=false;
 const mark=E('img',undefined,'uw-report-mark');mark.src='/tool-icons/unwrapped.svg?v=4';mark.alt='Unwrapped';mark.width=48;mark.height=48;out.append(mark);
 out.append(E('h3','Couple Combined Report: '+(a.from||'Partner A')+' + '+(b.from||'Partner B')));
 out.append(E('p','This report compares only what each of you chose to share. It highlights common ground, different perspectives, and questions worth talking about. If a topic is missing, it may simply have been kept private.','uc-note'));
 const both=common(a.themes,b.themes),aOnly=only(a.themes,b.themes),bOnly=only(b.themes,a.themes);
 const namedA=a.interests.filter(isConfirmed),namedB=b.interests.filter(isConfirmed);
 const optionalA=uniqueBy(a.interests.filter(i=>!isConfirmed(i)),topicKey),optionalB=uniqueBy(b.interests.filter(i=>!isConfirmed(i)),topicKey);
 const together=common(namedA,namedB),ia=only(namedA,namedB),ib=only(namedB,namedA);
 const commonToys=common(a.toys||[],b.toys||[]),aToys=only(a.toys||[],b.toys||[]),bToys=only(b.toys||[],a.toys||[]);
 const matchedPsychQuestions=questionMatches(a.answers.filter(x=>x.quiz==='psych'),b.answers.filter(x=>x.quiz==='psych'));
 const psychDisclosure=a.themes.length+b.themes.length+a.answers.filter(x=>x.quiz==='psych').length+b.answers.filter(x=>x.quiz==='psych').length;

 const dashboard=E('section',undefined,'uc-dashboard');dashboard.setAttribute('aria-label','Visual comparison of shared report selections');
 const tiles=E('div',undefined,'uc-metric-grid');
 for(const [value,label,context] of [[both.length,'Themes you both shared','Included by both people'],[together.length,'Named intimate topics you both shared','Included by both people'],[aOnly.length+bOnly.length,'Themes shared by just one person','Shared by one person, or not matched'],[ia.length+ib.length,'Named intimate topics shared by one person','Shared by one person, or not matched']]){
  const tile=E('div',undefined,'uc-metric');tile.append(E('strong',value),E('span',label),E('small',context));tiles.append(tile);
 }
 dashboard.append(E('h4','What your chosen answers have in common'),E('p','These numbers count matching disclosed themes and named intimate topics only. Unconfirmed reading topics are shown separately and never count as shared preferences. This is not a relationship score.','uc-note'),tiles);
 const labels=[['Psychology themes',both.length,aOnly.length,bOnly.length],['Named intimate topics',together.length,ia.length,ib.length]];
 const chart=E('div',undefined,'uc-chart');
 for(const [label,shared,first,second] of labels){
  const total=Math.max(1,shared+first+second),line=E('div',undefined,'uc-chart-line');
  line.append(E('strong',label));
  const segments=E('div',undefined,'uc-chart-track');segments.setAttribute('role','img');segments.setAttribute('aria-label',label+': '+shared+' common, '+first+' A only, '+second+' B only');
  for(const [amount,cls] of [[shared,'common'],[first,'a'],[second,'b']])if(amount){const seg=E('span',undefined,'uc-segment '+cls);seg.style.width=(amount/total*100)+'%';segments.append(seg)}
  line.append(segments,E('small',shared+' shared · '+first+' A only · '+second+' B only'));chart.append(line);
 }
 dashboard.append(chart);
 // The relationship map includes only themes and interests separately approved
 // in the two selected exports. Matching labels are descriptive, not diagnostic.
 const webThemes=[...new Map([...a.themes,...b.themes].map(t=>[cleanLabel(t.label),t])).values()].slice(0,8)
  .map(t=>({id:t.label,label:t.label,direct:a.themes.some(v=>cleanLabel(v.label)===cleanLabel(t.label)),
   psych:b.themes.some(v=>cleanLabel(v.label)===cleanLabel(t.label))}));
 // Require each edge to be supported by a topic and a theme in the SAME person's file.
 // Merge valid edges from both people instead of silently overwriting A's links with B's.
 const topicRows=new Map();
 for(const [items,person] of [[namedA,a],[namedB,b]]){
  const allowed=new Set(person.themes.map(t=>cleanLabel(t.label)));
  for(const t of items){
   const key=topicKey(t);if(!key)continue;
   const row=topicRows.get(key)||{label:t.title,themeLabels:[],kind:'selected'};
   row.themeLabels=[...new Set([...row.themeLabels,...(t.themes||[]).filter(x=>allowed.has(cleanLabel(x)))])];
   topicRows.set(key,row);
  }
 }
 const webTopics=[...topicRows.values()].filter(t=>t.themeLabels.some(x=>webThemes.some(y=>cleanLabel(y.label)===cleanLabel(x)))).slice(0,11);
 const web=window.UnwrappedReportWeb?.create?.({center:'BOTH OF US',centerSubtitle:'Chosen disclosures',themes:webThemes,topics:webTopics,
  bothLabel:'Theme disclosed by both of you',singleLabel:'Theme disclosed by one person',selectedLabel:'Named topic explicitly shared',sourceLabels:['First person','Second person'],
  note:'Lines reflect overlap between a disclosed theme and a named topic in at least one file. They do not establish consent, shared desire or compatibility.',
  intro:'Each line connects a named topic to a theme disclosed in the same file. An omitted topic may simply have been kept private.'});
 if(web){const heading=web.querySelector('figcaption');if(heading)heading.textContent='How the topics you shared connect';dashboard.append(web)}
 const sharedConnections=[...both.map(x=>({label:x.one.label,kind:'Psychology'})),...together.map(x=>({label:x.one.title,kind:'Intimate'}))].slice(0,8);
 if(sharedConnections.length){
  const map=E('div',undefined,'uc-connection-map');
  map.append(E('h4','Topics you both chose to share'));
  for(const item of sharedConnections){
   const line=E('div',undefined,'uc-connection-row');
   line.append(E('span',a.from||'Partner A','uc-connection-person'));
   const link=E('div',undefined,'uc-connection-link');
   link.append(E('i',undefined,'uc-connection-rule'),E('strong',readableTheme(item.label)),E('small',item.kind+' · selected by both'));
   line.append(link,E('span',b.from||'Partner B','uc-connection-person'));map.append(line);
  }
  map.append(E('p','A matching topic gives you something to discuss. It does not mean you think alike, have the same boundaries, or want the same experience.','uc-note'));
  dashboard.append(map);
 }
 out.append(dashboard);
 // Evidence-based, constructive early check-ins from BOTH consent-selected files.
 window.UnwrappedCoupleCheckins?.render?.(out,{...a,interests:namedA},{...b,interests:namedB});
 if(!psychDisclosure){
  addText(out,'Psychology comparison not included','Neither selected file includes psychology themes or answered psychology questions. This is a limited interests-only comparison, not a psychological or whole-person assessment. Each person can choose additional nonsexual topics and export a new selected report if they wish.');
 }else{
  const lens=E('section',undefined,'uc-action-paths');
  lens.append(E('h4','What your shared themes and everyday answers may tell you together'),
   E('p','These are themes each person chose to share. A theme can come from either questionnaire. When only one person includes it, that may reflect a different answer or a choice to keep something private.','uc-note'));
  for(const item of both.slice(0,8)){
   const row=E('article',undefined,'uc-answer-pair');
   row.append(E('strong',readableTheme(item.one.label)),
    E('p',(a.from||'Partner A')+' shared: '+(item.one.description||'A theme they chose to discuss.')),
     E('p',(b.from||'Partner B')+' shared: '+(item.two.description||'A theme they chose to discuss.')),
    E('p','Try asking: '+topicPrompt(item.one.label)));
   lens.append(row);
  }
  for(const [name,items] of [[a.from||'Partner A',aOnly],[b.from||'Partner B',bOnly]]){
   if(!items.length)continue;
   const row=E('article',undefined,'uc-answer-pair');
   row.append(E('strong',name+' · themes they chose to share'),
    E('p',items.slice(0,6).map(x=>readableTheme(x.label)).join(' · ')),
    E('p','Only one of you shared these themes. Ask about their meaning rather than interpreting that as a personality difference.'));
   lens.append(row);
  }
  lens.append(E('p',matchedPsychQuestions.length+
   ' everyday questions were shared by both of you. Your answers appear side by side below.','uc-note'));
  out.append(lens);
 }
 addText(out,'What this picture really means','Shared labels are starting points for a conversation, not proof of agreement. Different answers can reveal useful needs or simply different experiences. A topic count cannot tell you whether a relationship will work.');
 // Shared themes already appear in the opening map and discussion section.
 if(together.length)addText(out,'Named intimate topics you both chose to disclose',together.map(x=>x.one.title).join(' · ')+'. Compare what each interest means personally, including fantasy versus real-life intentions and boundaries.');
 if(aOnly.length||bOnly.length)addText(out,'What each of you emphasized differently',(a.from||'Partner A')+': '+(aOnly.map(x=>readableTheme(x.label)).join(', ')||'none separately selected')+'. '+(b.from||'Partner B')+': '+(bOnly.map(x=>readableTheme(x.label)).join(', ')||'none separately selected')+'. Ask each other how to offer support rather than assuming these represent opposite personalities.');
 if(ia.length||ib.length)addText(out,'Named intimate topics shared by only one person',(a.from||'Partner A')+': '+(ia.map(x=>x.title).join(', ')||'none separately selected')+'. '+(b.from||'Partner B')+': '+(ib.map(x=>x.title).join(', ')||'none separately selected')+'. Each person can share curiosity without pressure to participate, agree, or explain private material.');
 if(optionalA.length||optionalB.length){
  const refs=E('section',undefined,'uc-answer-comparison');
  refs.append(E('h4','Optional reading topics — not stated preferences'),E('p','These explicitly disclosed suggestions or older entries with unclear status are kept separate. They do not contribute to named-topic counts, shared ground or suggested relationship check-ins.','uc-note'));
  for(const [person,items] of [[a,optionalA],[b,optionalB]])if(items.length){
   const card=E('article',undefined,'uc-answer-pair');card.append(E('strong',person.from||(person===a?'Partner A':'Partner B')));
   const list=E('ul');for(const item of items)list.append(E('li',item.title+' — '+(item.status||'Unconfirmed status')));
   card.append(list);refs.append(card);
  }
  out.append(refs);
 }
 if(commonToys.length||aToys.length||bToys.length){
  const toySection=E('section',undefined,'uc-answer-comparison');
  toySection.append(E('h4','Toy-guide topics separately approved for comparison'),
   E('p','Only categories individually included in each exported report appear here. A matching category is not agreement to use it; fantasy-only remains reading-only.','uc-note'));
  if(commonToys.length)addText(toySection,'Topics both chose to disclose',commonToys.map(x=>x.one.title).join(' · ')+'. Compare each person’s comfort, anatomy and whether either simply wanted information.');
  for(const [group,label] of [[a.toys||[],a.from||'Partner A'],[b.toys||[],b.from||'Partner B']]){
   if(!group.length)continue;
   const card=E('div',undefined,'uc-result');
   card.append(E('h4',label+' · explicitly shared toy notes'));
   for(const toy of group){
    const entry=E('article',undefined,'uc-answer-pair');
    entry.append(E('strong',toy.title+' · '+toy.mode),
     E('p','Male anatomy: '+toy.male),E('p','Female anatomy: '+toy.female),
     E('p','With a partner: '+toy.shared),E('p','Safety: '+toy.safety,'uc-note'));
    card.append(entry);
   }
   toySection.append(card);
  }
  out.append(toySection);
 }
 const matchedAnswers=questionMatches(a.answers,b.answers);
 const sameCount=matchedAnswers.filter(x=>JSON.stringify((x.one.selection||[]).map(cleanLabel).sort())===JSON.stringify((x.two.selection||[]).map(cleanLabel).sort())).length;
 const summary=E('section',undefined,'uc-review-summary');summary.append(E('h4','Your next conversation, at a glance'),E('p',matchedAnswers.length+' mutually disclosed questions · '+sameCount+' matching selections · '+(matchedAnswers.length-sameCount)+' different selections. Counts describe shared answers, not compatibility.','uc-note'));
 if(both.length)summary.append(E('p','Start with '+readableTheme(both[0].one.label)+': '+topicPrompt(both[0].one.label)));
 summary.append(E('p','Anything not disclosed by both people remains unknown. Choose one topic, listen independently, and agree only on an optional next step.','uc-note'));
 out.insertBefore(summary,dashboard.nextSibling);
 const plan=E('section',undefined,'uc-week-plan');plan.append(E('h4','Seven days of understanding each other'),E('p','Choose only conversations you both welcome. These are optional prompts, not assignments or predictions.','uc-note'));
 const prompts=[
 ['Day 1 · Start with common ground',both.length?topicPrompt(both[0].one.label):'Share one thing each of you values in everyday life.'],
 ['Day 2 · Understand a different answer',matchedAnswers.some(x=>JSON.stringify((x.one.selection||[]).map(cleanLabel).sort())!==JSON.stringify((x.two.selection||[]).map(cleanLabel).sort()))?'Choose one differently answered question from the side-by-side section. Explain your own meaning before responding.':'Ask about a familiar routine you each experience differently.'],
 ['Day 3 · Notice what helps',both[1]?topicPrompt(both[1].one.label):'Ask how each of you likes to receive support.'],
 ['Day 4 · Make room for individuality','Each name one preference or boundary that deserves respect without explanation.'],
 ['Day 5 · Appreciate a small gesture',both[2]?topicPrompt(both[2].one.label):'Tell each other about a small gesture you appreciate.'],
 ['Day 6 · Try one optional adjustment','Agree on one small everyday change that suits both of you, or leave things as they are.'],
 ['Day 7 · Check in','Ask what felt helpful, what did not, and what each person would like to revisit.']
 ];for(const [heading,prompt] of prompts){const day=E('article',undefined,'uc-week-day');day.append(E('strong',heading),E('p',prompt));plan.append(day);}
 out.append(plan);
 const cards=E('section',undefined,'uc-conversation-cards');cards.append(E('h4','Conversations drawn from your shared answers'),E('p','These prompts quote information both of you deliberately disclosed. A difference is not a problem to solve.','uc-note'));
 const normalized=q=>JSON.stringify((q.selection||[]).map(cleanLabel).sort());
 const everyday=matchedAnswers.filter(x=>x.one.quiz==='psych'&&x.two.quiz==='psych');
 const different=everyday.filter(x=>normalized(x.one)!==normalized(x.two));
 const equal=everyday.filter(x=>normalized(x.one)===normalized(x.two));
 for(const x of [...equal.slice(0,1),...different.slice(0,2)]){
  const c=E('article',undefined,'uc-answer-pair');c.append(E('strong',normalized(x.one)===normalized(x.two)?'A shared answer to understand':'Two perspectives worth hearing'),E('p',x.one.question),E('p',(a.from||'Partner A')+': '+x.one.selection.join(' · ')),E('p',(b.from||'Partner B')+': '+x.two.selection.join(' · ')),E('p','Ask: What does your answer look like in an ordinary week? What would you like me to understand?'));
  cards.append(c);
 }
 if(!everyday.length)cards.append(E('p','There are no mutually shared everyday questions to quote. You can still talk about a theme you chose to share.'));
 out.append(cards);
 const monthly=E('section',undefined,'uc-monthly-checkin');monthly.append(E('h4','An optional monthly check-in'),E('p','Revisit one mutually welcome conversation. What worked? What felt misunderstood? What would each of you prefer to change or leave alone? You do not need to upload or save new answers.'));
 if(both.length)monthly.append(E('p','Start with a theme both of you disclosed: '+readableTheme(both[0].one.label)+'. '+topicPrompt(both[0].one.label)));
 out.append(monthly);

 if(matchedAnswers.length){
  const box=E('section',undefined,'uc-answer-comparison');
  box.append(E('h4','Your answers, side by side'),E('p','These are the exact questions you both agreed to include. Compare your words, then talk about what each answer means to you. Anything you did not approve stays private.','uc-note'));
  for(const x of matchedAnswers){
   const card=E('article',undefined,'uc-answer-pair');
   card.append(E('strong',x.one.question));
   const pair=E('div',undefined,'uc-answer-columns');
   for(const [answer,name] of [[x.one,a.from||'Partner A'],[x.two,b.from||'Partner B']]){
    const side=E('div',undefined,'uc-answer-side');
    side.append(E('b',name),E('p',(answer.selection||[]).join(' · ')));
    if(answer.intentLabel)side.append(E('small','Stated intention: '+answer.intentLabel));
    pair.append(side);
   }
   const same=JSON.stringify((x.one.selection||[]).map(cleanLabel).sort())===JSON.stringify((x.two.selection||[]).map(cleanLabel).sort());
   card.append(pair,E('p',same?
     'You chose the same answer. Does it mean the same thing to both of you?':
     'You answered differently. Ask what shaped each choice and what would help both of you feel understood.','uc-note'));
   box.append(card);
  }
  box.append(E('p','Try asking: “What did you mean by this answer? Is it about your daily life, something you enjoy imagining, or something you would like to talk about?” You can keep any topic private, and neither of you needs to agree.','uc-note'));
  out.append(box);
 }
 visualActionPaths(out,[...both.map(x=>x.one.label),...aOnly.map(x=>x.label),...bOnly.map(x=>x.label)]);
 if(!both.length&&!together.length)addText(out,'Start with curiosity','Your selected themes and named topics have no exact shared labels. That may simply reflect different sharing choices. Ask what you value, what you need, and where you already work well together.');
 addText(out,'Three conversations worth having','1. “When do you feel most understood by me?”  2. “When we differ, do you prefer time, reassurance, questions, or practical problem-solving?”  3. “What is one small change we can each try this week?”');
 addText(out,'One useful step this week','Each choose one everyday need from these answers. Explain what it looks like in real life, listen to how the other person experiences it, and agree on one small optional change. Check in later about whether it helped. Keep private topics private and respect any no or maybe.');
 addText(out,'Your choices and boundaries still matter','This is not a psychological assessment or compatibility score. Sharing an intimate interest never implies consent. Neither partner needs to disclose everything, and any activity requires specific, ongoing agreement.');
}
function renderPartner(pack){
 const out=$('uc-results');out.replaceChildren();$('uc-print').hidden=false;
 document.body.classList.add('print-unwrapped-solo');
 const displayName=pack.from||'Me';
 const mark=E('img',undefined,'uw-report-mark');mark.src='/tool-icons/unwrapped.svg?v=4';mark.alt='Unwrapped';mark.width=48;mark.height=48;out.append(mark);
 out.append(E('h3','A little more about '+displayName),E('p','This partner-friendly report includes only the information deliberately chosen in the exported file. It is an invitation to understand one another, not an expectation, assessment or consent to any activity.','uc-note'));
 const section=(heading,description)=>{
  const root=E('section',undefined,'uc-result');root.append(E('h4',heading));
  if(description)root.append(E('p',description,'uc-note'));
  out.append(root);return root;
 };
 const overview=section('Start here','A summary of the information this person chose to share, not a judgment of personality or compatibility.');
 overview.append(E('p',pack.answers.length+' selected answers · '+pack.themes.length+' themes · '+pack.interests.length+' topics.'));
 for(const t of pack.themes.slice(0,3)){const card=E('article',undefined,'uc-answer-pair');card.append(E('strong',readableTheme(t.label)),E('p',topicPrompt(t.label)));overview.append(card);}
 if(pack.themes.length){
  const root=section('Themes I chose to share','These themes can come from either questionnaire. They are starting points for conversation, not diagnoses.');
  for(const t of pack.themes){const item=E('article',undefined,'uc-answer-pair');item.append(E('strong',readableTheme(t.label)),E('p',t.description));root.append(item)}
 }
 if(pack.interests.length){
  const root=section('Interests I chose to share','Some entries may be ideas suggested by the questionnaire, not confirmed interests. The status is shown with each item.');
  for(const item of pack.interests){const entry=E('article',undefined,'uc-answer-pair');entry.append(E('strong',item.title),E('p',item.status+(item.category?' · '+item.category:'')),E('p',item.description));if(item.themes.length)entry.append(E('small','Themes to discuss: '+item.themes.join(' · ')));root.append(entry)}
 }
 if(pack.answers.length){
  const root=section('Questions and answers I am comfortable sharing','These are my selected responses, not an invitation to act on them.');
  for(const answer of pack.answers){const item=E('article',undefined,'uc-answer-pair');item.append(E('strong',answer.question),E('p',answer.selection.join(' · ')));if(answer.intentLabel)item.append(E('small','Stated intent: '+answer.intentLabel));root.append(item)}
 }
 if((pack.toys||[]).length){
  const root=section('Optional toy guidance I explicitly included','These categories are optional. Suitability and safety depend on the device, individual anatomy, and freely given agreement.');
  for(const toy of pack.toys){const item=E('article',undefined,'uc-answer-pair');item.append(E('strong',toy.title+' · '+toy.mode),E('p','Male anatomy: '+toy.male),E('p','Female anatomy: '+toy.female),E('p','With a partner: '+toy.shared),E('p','Safety: '+toy.safety));root.append(item)}
 }
 visualActionPaths(out,pack.themes.map(t=>t.label));
 addText(out,'A good place to begin','Ask: What feels accurate about this report? What do we interpret differently? What helps each of us feel listened to? We can discuss or skip any topic without pressure.');
 addText(out,'A thoughtful next step','Choose one everyday need or curiosity we both feel comfortable discussing. Take time to listen, agree on any boundaries, and revisit the conversation when it suits us.');
 addText(out,'My boundaries still matter','An unanswered or unshared question must not be interpreted as an answer. Interests, fantasies and suggestions are not consent or a compatibility score.');
}
function hasPersonalAnswers(){
 const p=window.AfterDarkProgressTransfer?.progress?.();
 return Boolean((p?.direct?.answered||0)+(p?.psych?.answered||0));
}
function mount(){
 const host=$('uc-comparison');if(!host)return;
 host.innerHTML="<span class=\"eyebrow\">PARTNER SHARE FILE · SELECT WHAT TO DISCLOSE</span><h2>Create my Partner Share File</h2><p>Use your completed quiz results to create a <strong>selected report (.json)</strong>. This is the file Unwrapped accepts to make a partner-friendly or combined report. Review exactly what goes into it before downloading; none of your private notes or unselected answers is included.</p><details id=\"uc-export\"><summary>Choose sections &amp; download my Partner Share File</summary><div id=\"uc-select\"></div><button class=\"btn\" type=\"button\" id=\"uc-save\">Download Partner Share File (.json)</button><p class=\"uc-note\">Choose at least one section. Sharing your private backup is not required. Toy guidance stays OFF unless you explicitly select it.</p></details><div class=\"uc-upload-head\"><span class=\"eyebrow\">COUPLE COMBINED REPORT · IMPORT FILES</span><h3>Import one or two Partner Share files</h3><p>Import a selected report file from yourself for a partner-friendly summary, or import one from each person to create a combined comparison. The files are read locally; no report is transmitted to the site.</p></div><div class=\"uc-upload\"><label>Your Partner Share File (.json)<input id=\"uc-a\" type=\"file\" accept=\".json,application/json\"></label><label>Second person's Partner Share File (.json) — optional<input id=\"uc-b\" type=\"file\" accept=\".json,application/json\"></label></div><div class=\"uw-report-actions\"><button class=\"btn\" type=\"button\" id=\"uc-partner\">Create partner report from 1 file</button><button class=\"btn alt\" type=\"button\" id=\"uc-compare\">Create Couple Combined Report from 2 files</button></div><button class=\"btn alt\" type=\"button\" id=\"uc-print\" hidden>Download report as PDF (Print / Save as PDF)</button><p id=\"uc-status\" role=\"status\" aria-live=\"polite\"></p><div id=\"uc-results\" aria-live=\"polite\"></div><p class=\"uc-note\">PDF files are readable copies, not upload files. For uploading use a selected-report .json created here. A private full quiz backup is for restoring only your own quiz data in Step 1.</p>";
 // Local file previews and generation state are independent from saved quiz data.
 const upload=$('uc-comparison').querySelector('.uc-upload');
 const help=E('div',undefined,'uc-receive-guide');help.append(E('h4','Received a file from someone? Start here.'),E('p','Choose the .json file they sent. One file creates a readable introduction; two files create a couple report. You do not need to take a quiz to read someone’s shared file. Nothing is uploaded to a server.'));
 upload.before(help);
 const solo=$('uc-partner'),dual=$('uc-compare'),print=$('uc-print');
 const fields={};let revision=0;
 const clearResult=()=>{revision++;$('uc-results').replaceChildren();print.hidden=true;document.body.classList.remove('print-unwrapped-solo','print-unwrapped-comparison');};
 for(const [key,label] of [['a','First person'],['b','Second person (optional)']]){
  const input=$('uc-'+key),wrap=input.parentElement;
  wrap.firstChild.textContent=label+' · Partner Share File (.json) ';
  const note=E('span','No file selected','uc-file-state');note.id='uc-file-state-'+key;note.setAttribute('role','status');input.setAttribute('aria-describedby',note.id);wrap.append(note);
  const nameLabel=E('label',undefined,'uc-display-name');nameLabel.append(E('span','Display name (optional; stays on this device)'));
  const name=E('input');name.type='text';name.maxLength=55;name.placeholder=key==='a'?'First person':'Second person';name.id='uc-name-'+key;nameLabel.append(name);wrap.append(nameLabel);
  const clear=E('button','Remove file','btn alt uc-remove-file');clear.type='button';clear.hidden=true;wrap.append(clear);
  fields[key]={input,note,name,clear,seq:0};
  input.addEventListener('change',async()=>{
   clearResult();status('Select a report option after checking your files.');
   const state=fields[key],seq=++state.seq,file=input.files[0];name.value='';clear.hidden=!file;
   note.dataset.state=file?'checking':'empty';note.textContent=file?'Checking '+file.name+'…':'No file selected';
   if(!file)return;
   try{const pack=await readFile(file);if(seq!==state.seq)return;note.dataset.state='ready';note.textContent='Ready · '+file.name+' · '+pack.answers.length+' answers, '+pack.themes.length+' themes, '+pack.interests.length+' topics';if(!name.value)name.value=pack.from||'';}
   catch(e){if(seq!==state.seq)return;note.dataset.state='error';note.textContent=e.message;}
  });
  name.addEventListener('input',()=>{clearResult();status('Name changed. Create the report again to use this name.');});
  clear.onclick=()=>{input.value='';input.dispatchEvent(new Event('change',{bubbles:true}));};
 }
 const preview=E('details',undefined,'uc-share-preview');preview.append(E('summary','Review the exact information in your share file'));
 const previewBody=E('div',undefined,'uc-share-preview-body');preview.append(previewBody);$('uc-save').before(preview);
 const refreshPreview=()=>{const pack=build();previewBody.replaceChildren();if(!pack){previewBody.append(E('p','No items selected.'));return;}
  previewBody.append(E('p',pack.answers.length+' answers · '+pack.themes.length+' themes · '+pack.interests.length+' topics · '+(pack.toys||[]).length+' optional guidance entries.'));
  for(const [label,items] of [['Themes',pack.themes.map(x=>x.label+' — '+x.description)],['Answers',pack.answers.map(x=>x.question+' — '+x.selection.join(' / ')+(x.intentLabel?' · '+x.intentLabel:''))],['Topics',pack.interests.map(x=>x.title+' — '+x.status+' · '+x.description+' · '+x.themes.join(', '))],['Optional guidance',(pack.toys||[]).map(x=>[x.title,x.mode,x.male,x.female,x.shared,x.safety].join(' · '))]]){if(!items.length)continue;const list=E('ul');for(const item of items)list.append(E('li',item));previewBody.append(E('h4',label),list);}
 };
 const refresh=()=>{if($('uc-export')?.open){exportChoices();refreshPreview();}};
 $('uc-export').addEventListener('toggle',refresh);
 $('uc-select').addEventListener('change',refreshPreview);
 preview.addEventListener('toggle',()=>{if(preview.open)refreshPreview();});
 $('uc-save').onclick=save;
 print.onclick=()=>{if(print.hidden||!$('uc-results').children.length)return;document.body.classList.add('print-unwrapped-comparison');window.print()};
 window.addEventListener('afterprint',()=>document.body.classList.remove('print-unwrapped-comparison'));
 const generate=async(two)=>{
  clearResult();const run=revision;
  status('Checking your selected files…');
  try{
   const first=fields.a.input.files[0],second=fields.b.input.files[0];
   if(!first||two&&!second)throw Error(two?'Choose one Partner Share File for each person.':'Choose the first Partner Share File.');
   const [a,b]=await Promise.all([readFile(first),two?readFile(second):Promise.resolve(null)]);
   if(run!==revision)return;
   if(two&&JSON.stringify(a)===JSON.stringify(b))throw Error('Both files contain the same report. Choose a different file from the other person.');
   const named=(pack,key)=>({...pack,from:fields[key].name.value.trim()||pack.from});
   if(two){compare(named(a,'a'),named(b,'b'));status('Combined report ready. Only the chosen sections in each file were compared. Select Download report as PDF to save it.');}
   else{renderPartner(named(a,'a'));status('Partner report ready. Select Download report as PDF to save a readable copy.');}
  }catch(e){if(run!==revision)return;$('uc-results').replaceChildren();print.hidden=true;status((two?'Could not compare: ':'Could not create partner report: ')+(e.message||'Invalid file.'));}
 };
 solo.onclick=()=>generate(false);dual.onclick=()=>generate(true);
 // Universal file intake: inspect locally, then require an explicit action.
 const intake=$('uw-open-files'),picker=$('uw-open-picker'),intakeStatus=$('uw-open-status'),next=$('uw-open-action'),cancel=$('uw-open-cancel'),list=$('uw-open-list');
 let intakeRevision=0,pending=null,busy=false;
 const resetIntake=()=>{intakeRevision++;pending=null;picker.value='';list.replaceChildren();next.hidden=true;next.disabled=false;cancel.hidden=true;intakeStatus.textContent='Choose one or two Unwrapped JSON files. Your files stay on this device.';};
 const inspect=async(files)=>{
  if(busy)return;
  const run=++intakeRevision;pending=null;next.hidden=true;next.disabled=false;cancel.hidden=!files.length;list.replaceChildren();
  if(!files.length){resetIntake();return;}
  intakeStatus.textContent='Checking file type and contents locally…';
  try{
   if(files.length>2)throw Error('Choose no more than two files at a time.');
   const items=[];
   for(const file of files){
    if(file.size>1000000)throw Error('This file exceeds the 1 MB limit. Export a new Unwrapped file.');
    if(/\.pdf$/i.test(file.name)||file.type==='application/pdf')throw Error('PDFs are for reading. Choose the original Unwrapped .json file.');
    let raw;try{raw=JSON.parse(await file.text())}catch{throw Error('This file is not readable JSON. Request a fresh Unwrapped file.');}
    if(raw?.format==='afterdark-private-quiz-transfer'){
     if(raw.version!==1)throw Error('This private backup version is not supported. Re-export it from the original version of Unwrapped.');
     if(file.size>500000)throw Error('Private backups must be smaller than 500 KB.');
     items.push({file,kind:'private',detail:'Private backup detected. Contents will be validated again before restoration.'});
    }else{
     const pack=validate(raw);
     items.push({file,kind:'share',pack,detail:pack.answers.length+' shared answers · '+pack.themes.length+' themes · '+pack.interests.length+' topics'});
    }
   }
   if(run!==intakeRevision)return;
   if(items.some(x=>x.kind==='private')&&items.length!==1)throw Error('Restore private backups separately. Only two Partner Share files can be combined.');
   if(items.length===2&&JSON.stringify(items[0].pack)===JSON.stringify(items[1].pack))throw Error('These two files contain the same report. Choose a different file from each person.');
   pending=items;for(const item of items){const li=E('li');li.append(E('strong',item.file.name),E('p',item.detail));list.append(li);}
   const privateFile=items[0].kind==='private';
   intakeStatus.textContent=privateFile?'Private backup detected. Nothing has been restored. Confirm only if this is your own backup.':items.length===2?'Two Partner Share files detected. Ready to create a couple report.':'Partner Share file detected. Ready to create a partner report.';
   next.textContent=privateFile?'Review and restore my backup':items.length===2?'Create Couple Combined Report':'Create Partner Report';next.hidden=false;
  }catch(e){if(run!==intakeRevision)return;intakeStatus.textContent=e.message;pending=null;}
 };
 picker.addEventListener('change',()=>inspect([...picker.files]));
 for(const event of ['dragover','drop'])intake.addEventListener(event,e=>{e.preventDefault();if(event==='drop')inspect([...e.dataTransfer.files]);});
 cancel.onclick=()=>{if(!busy)resetIntake();};
 next.onclick=async()=>{
  if(!pending||busy)return;const items=pending;
  if(items[0].kind==='private'){
   if(!window.confirm('Restore this private backup to your own device? Matching saved quiz answers may be replaced. Only continue if the file belongs to you.'))return;
   busy=true;next.disabled=true;picker.disabled=true;cancel.disabled=true;
   try{const ok=await window.AfterDarkProgressTransfer?.importQuiz?.(items[0].file);if(ok){resetIntake();intakeStatus.textContent='Your private backup was restored. Your personal report is ready.';if($('uc-export').open)exportChoices();}else intakeStatus.textContent='Backup was not restored. See the import feedback; existing quiz data was not intentionally replaced.';}
   catch{intakeStatus.textContent='Could not restore this backup. Use the private recovery controls to review the error.';}
   finally{busy=false;next.disabled=false;picker.disabled=false;cancel.disabled=false;}
   return;
  }
  try{
   for(const [i,key] of ['a','b'].entries()){
    const input=fields[key].input;if(items[i]){const dt=new DataTransfer();dt.items.add(items[i].file);input.files=dt.files;}else input.value='';
    input.dispatchEvent(new Event('change',{bubbles:true}));
   }
   // Use the same validated renderer as the ordinary file controls.
   await generate(items.length===2);
   if(!$('uc-print').hidden){resetIntake();intakeStatus.textContent='Report created below. Review the included information before saving.';$('uc-results').scrollIntoView({block:'start'});}
   else intakeStatus.textContent='Report not created. Review the message in the partner file section below.';
  }catch{intakeStatus.textContent='This browser could not transfer files to the report controls. Choose your files directly in the Partner Share section below.';}
 };

 const view=$('uw-view-personal'),backup=$('uw-save-private'),importInput=$('uw-import-private'),workflowStatus=$('uw-workflow-status');
 if(view)view.onclick=()=>{
  if(!hasPersonalAnswers()){workflowStatus.textContent='Complete or import at least one quiz first. Use the quizzes in the top menu to get started.';return}
  window.InterestNotebook?.printQuiz('quizCard','highlights');
 };
 const printEdition=mode=>{if(!hasPersonalAnswers()){workflowStatus.textContent='Answer at least one questionnaire question or import a private backup first.';return;}window.InterestNotebook?.printQuiz('quizCard',mode);};
 $('uw-view-detailed')?.addEventListener('click',()=>printEdition('readable'));
 $('uw-view-comprehensive')?.addEventListener('click',()=>printEdition('full'));
 if(backup)backup.onclick=()=>{
  if(!hasPersonalAnswers()){workflowStatus.textContent='No saved quiz answers on this device yet. Complete or import a quiz first.';return}
  window.AfterDarkProgressTransfer?.exportQuiz?.('both');
  workflowStatus.textContent='Private data file requested. Keep it safe: this backup includes your original answers and may include notes. It is not the file to send to a partner.';
 };
 if(importInput)importInput.onchange=async()=>{
  const file=importInput.files?.[0];if(!file)return;
  workflowStatus.textContent='Checking your private saved data file…';
  try{
   const result=await window.AfterDarkProgressTransfer?.importQuiz?.(file);
   workflowStatus.textContent=result===true?'Your saved quiz data was restored. You can now view your personal report and choose sections for partner sharing.':'Import did not complete. Check that this is a private Unwrapped quiz backup (.json), and review any confirmation prompt.';
   if(result===true&&$('uc-export').open)exportChoices();
  }catch(e){workflowStatus.textContent='Could not import: '+(e.message||'Unsupported or damaged backup.')}
  importInput.value='';
 };
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();