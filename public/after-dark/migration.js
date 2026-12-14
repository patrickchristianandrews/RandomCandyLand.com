/* Unwrapped moved. All data stays on the visitor's device; old app is retained for export only. */
(()=>{'use strict';
const oldHosts=new Set(['randomcandyland.com','www.randomcandyland.com']);
if(!oldHosts.has(location.hostname))return;
const here=new URL(location.href);
if(here.searchParams.get('legacy-transfer')==='1'){
 if(/^\/after-dark\/(?:index\.html)?$/.test(here.pathname))document.addEventListener('DOMContentLoaded',()=>{
  const panel=document.createElement('aside');panel.setAttribute('role','status');panel.style.cssText='padding:16px 22px;background:#29212e;color:#fff4ef;border-bottom:2px solid #eeb5b8;text-align:center;font:600 15px/1.6 system-ui';panel.textContent='Unwrapped moved. Use Reports & Uploads to export your private backup, then restore it on the new site. ';
  const a=document.createElement('a');a.href='https://theunwrapping.com/';a.textContent='Continue to theunwrapping.com';a.style.color='#ffd9b2';panel.append(a);document.body.prepend(panel);
 });
 return;
}
let hasOldData=false;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';if(/^(afterdark|after_dark|unwrapped|otherdrawer|other_drawer)/i.test(k)){hasOldData=true;break;}}}catch{hasOldData=true;}
const root=/^\/after-dark\/?(?:index\.html)?$/.test(here.pathname);
if(root&&hasOldData&&!here.hash.startsWith('#partner-results')){location.replace('/after-dark/moved/');return;}
const target=new URL(root?'/':here.pathname,'https://theunwrapping.com');target.search=here.search;target.hash=here.hash;location.replace(target.href);
})();