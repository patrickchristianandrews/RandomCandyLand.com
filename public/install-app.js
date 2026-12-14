/* Installable Unwrapped web app. No quiz data is transmitted by this script. */
(()=>{
'use strict';
let installPrompt=null;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('/sw.js').catch(()=>{});
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const $=id=>document.getElementById(id);
function mount(){
 const banner=$('uw-install-banner');
 if(!banner){
  if(standalone()||$('uw-install'))return;
  const target=document.querySelector('footer,.footer');if(!target)return;
  const b=document.createElement('a');b.id='uw-install';b.className='btn alt';b.href='/#home';b.textContent='Install Unwrapped · Android or iPhone';target.append(b);return;
 }
 const android=$('uw-install-android'),iphone=$('uw-install-iphone'),panel=$('uw-install-instructions');
 function close(){panel.hidden=true;android.setAttribute('aria-expanded','false');iphone.setAttribute('aria-expanded','false');}
 function show(platform){
  panel.hidden=false;android.setAttribute('aria-expanded',String(platform==='android'));iphone.setAttribute('aria-expanded',String(platform==='iphone'));
  $('uw-install-title').textContent=platform==='iphone'?'Install on iPhone':'Install on Android';
  $('uw-install-steps').textContent=platform==='iphone'?'In Safari, tap Share → Add to Home Screen → Add. If you see Open as Web App, turn it on. You can now launch Unwrapped directly from your Home Screen.':'In Chrome, open the three-dot menu → Install app (or Add to Home screen) → Install. Launch Unwrapped directly from your Home Screen or app list.';
 }
 function update(){banner.hidden=standalone();if(standalone())close();}
 android.addEventListener('click',async()=>{
  // Show a real browser installation prompt where supported; retain explicit instructions otherwise.
  if(installPrompt){
   const prompt=installPrompt;installPrompt=null;
   try{await prompt.prompt();const choice=await prompt.userChoice;if(choice?.outcome==='accepted'){close();return;}}catch{}
  }
  show('android');
 });
 iphone.addEventListener('click',()=>show('iphone'));
 $('uw-install-close').addEventListener('click',close);
 window.addEventListener('appinstalled',()=>{installPrompt=null;banner.hidden=true;close();});
 matchMedia('(display-mode: standalone)').addEventListener?.('change',update);
 update();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
