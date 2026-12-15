/* Companion self-reflection quiz for After Dark.
   The 32 non-explicit questions share option-by-option themes with the companion
   32-question sexual-preferences quiz. Answers stay on this device.
   Both result pages call ONE shared ranking function; no contradictory reports. */
(() => {
 'use strict';
 const questions=window.AfterDarkPsychologyQuiz||[],key='afterdark_psychology_quiz_v1';
 const $=id=>document.getElementById(id);
 let position=-1,answers={},notes={},preview=false;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 function load(){
  try{
   const v=JSON.parse(localStorage.getItem(key)||'null');
   if(v&&typeof v==='object'&&!Array.isArray(v)){
    // Preserve valid entries, even if one has become malformed in storage.
    for(let i=0;i<questions.length;i++){
     if(Array.isArray(v.answers?.[i]))answers[i]=[...new Set(v.answers[i].filter(n=>Number.isInteger(n)&&n>=0&&n<questions[i].options.length))];
     if(typeof v.notes?.[i]==='string')notes[i]=v.notes[i].slice(0,600);
    }
    if(Number.isInteger(v.position)&&v.position>=-1&&v.position<=questions.length)position=v.position;
   }
  }catch{}
 }
 function save(){
  let ok=false,error='';
  try{
   const serialized=JSON.stringify({answers,notes,position});
   localStorage.setItem(key,serialized);
   if(localStorage.getItem(key)!==serialized)throw Error('Storage verification failed');
   ok=true;
  }catch(e){error=String(e?.message||'Storage is unavailable')}
  window.dispatchEvent(new CustomEvent('unwrapped:save-status',{detail:{kind:'psych',ok,reason:error}}));
  window.AfterDarkProgressTransfer?.refresh?.();
  return ok;
 }
 function state(){
  const axes={};let answered=0;
  for(let i=0;i<questions.length;i++){
   const choices=Array.isArray(answers[i])?[...new Set(answers[i].filter(n=>Number.isInteger(n)&&n>=0&&n<questions[i].options.length))]:[];
   if(choices.length||(notes[i]||'').trim())answered++;
   // Rejecting or skipping a prompt is an answer, not evidence of attraction.
   const rejection=/^(?:none of these|neither(?:\b.*)?|i would rather skip this topic|i don't enjoy waiting|i prefer not to play with those rules|i prefer no withholding|no particular position or role)$/i;
   const scored=choices.filter(n=>!rejection.test(questions[i].options[n].text.trim()));
   for(const n of scored){
    for(const tag of questions[i].options[n].axes.split(' '))
     axes[tag]=(axes[tag]||0)+1/Math.sqrt(scored.length);
   }
  }
  return {position,answered,complete:position>=questions.length,axes,answers,notes,
   questions:questions.length,selectedOptions:Object.values(answers).reduce((sum,arr)=>sum+(Array.isArray(arr)?arr.length:0),0)};
 }
 function render(){
  const box=$('psychQuizCard');if(!box)return;
  box.replaceChildren();
  if(questions.length!==32){box.append(el('p','The reflective questions could not load. Refresh this page.'));return;}
  if(position===32||preview){
   if(window.AfterDarkSharedQuizResults)window.AfterDarkSharedQuizResults('psychQuizCard');
   if(preview&&position<questions.length){
    const controls=el('div',undefined,'quiz-preview-return');
    const back=el('button','← Continue at question '+(position+1),'btn');
    back.onclick=()=>{preview=false;render()};
    controls.append(back,el('span','Preview only · answers remain saved','quiz-preview-note'));
    box.prepend(controls);
   }
   return;
  }
  if(position<0){
   box.append(el('span','NON-EXPLICIT · 32 QUESTIONS','eyebrow'),
    el('h3','Discover the themes behind your preferences'),
    el('p','This companion asks about everyday choices, attention, imagination, anticipation and trust. It does not ask about sexual acts, and cannot predict them. Your answers can add context about everyday preferences to a personal report alongside direct sexual-preference answers. A broad psychology theme cannot establish a specific attraction.'));
   const start=el('button','Start the psychology quiz →','btn');
   start.onclick=()=>{position=0;save();render()};box.append(start);return;
  }
  const q=questions[position],selected=new Set(Array.isArray(answers[position])?answers[position]:[]);
  box.append(el('span','REFLECTIVE QUESTION '+(position+1)+' OF 32 · '+state().answered+' ANSWERED','eyebrow'));
  const bar=el('div',undefined,'bar'),fill=el('div',undefined,'quiz-progress-fill');fill.style.width=(position/32*100)+'%';bar.append(fill);
  box.append(bar,el('h3',q.q),el('p','Select any that fit. Your choice saves automatically.','quiz-help'));
  const options=el('div',undefined,'quizOpts quiz-multi');
  q.options.forEach((choice,i)=>{
   const label=el('label',undefined,'quiz-multi-option'+(selected.has(i)?' selected':'')),input=el('input');
   input.type='checkbox';input.checked=selected.has(i);input.setAttribute('aria-label',choice.text);
   input.onchange=()=>{
    const exclusive=t=>/\b(neither|none|nothing|don't|no preferred|not interested|rather skip)\b/i.test(t);
    if(input.checked){
     if(exclusive(choice.text))selected.clear();
     else for(const n of [...selected])if(exclusive(q.options[n].text))selected.delete(n);
     selected.add(i);
    }else selected.delete(i);
    answers[position]=[...selected];save();render();
   };
   label.append(input,document.createTextNode(choice.text));options.append(label);
  });
  box.append(options);
  if(q.freeText){
   const area=el('textarea');area.rows=3;area.maxLength=600;
   area.setAttribute('aria-label','Optional private reflection note');
   area.placeholder='Optional: What does this reveal about your preferences or boundaries?';
   area.value=notes[position]||'';
   area.oninput=()=>{notes[position]=area.value;save()};
   box.append(area);
  }
  const nav=el('div',undefined,'quiz-nav-actions');
  const back=el('button','← Back','btn alt');back.disabled=position===0;
  back.onclick=()=>{position--;save();render()};
  const skip=el('button','Skip','btn alt');skip.onclick=()=>{answers[position]=[];delete notes[position];position++;save();render()};
  const next=el('button',position===31?'View shared interest shelf →':'Save & next →','btn');
  next.onclick=()=>{position++;save();render()};
  nav.append(back,skip,next);box.append(nav);
  const more=el('details',undefined,'quiz-question-more');
  more.append(el('summary','See report with answers so far'));
  const early=el('button','Preview my current report','quiz-secondary-link');
  early.onclick=()=>{preview=true;render()};
  more.append(early);box.append(more);
 }
 function open(){document.querySelector('[data-tab="psych-quiz"]')?.click();render()}
 function restart(){position=0;preview=false;answers={};notes={};save();render()}
 function revise(){position=0;preview=false;save();render()}
 load();
 window.AfterDarkPsychQuizBridge=Object.freeze({
  getProgress:state,render,open,revise,restart,
  goToQuestion:index=>{if(!Number.isInteger(index)||index<0||index>=questions.length)return false;position=index;preview=false;save();open();return true},
  exportState:()=>({position,answers:{...answers},notes:{...notes}}),
  importState:value=>{
   if(!value||typeof value!=='object'||Array.isArray(value))return false;
   if(!Number.isInteger(value.position)||value.position<-1||value.position>32)return false;
   const picked={},remarks={};
   for(let i=0;i<questions.length;i++){
    const entries=value.answers?.[i];
    if(entries!==undefined){
     if(!Array.isArray(entries)||entries.length>questions[i].options.length||!entries.every(n=>Number.isInteger(n)&&n>=0&&n<questions[i].options.length))return false;
     picked[i]=[...new Set(entries)];
    }
    const note=value.notes?.[i];
    if(note!==undefined){
     if(typeof note!=='string'||note.length>600)return false;
     remarks[i]=note;
    }
   }
   position=value.position;preview=false;answers=picked;notes=remarks;save();render();return true;
  },
  preview:()=>{preview=true;open()},
  resume:()=>{if(position<0){position=0;save()}preview=false;open()}
});
 document.querySelectorAll('[data-tab="psych-quiz"],[data-goto="psych-quiz"]').forEach(b=>b.addEventListener('click',render));
 if(location.hash==='#psych-quiz')render();
})();
