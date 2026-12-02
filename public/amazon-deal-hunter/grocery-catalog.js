(()=>{'use strict';
const root=document.querySelector('#grocery-catalog');if(!root)return;
const form=root.querySelector('form'),status=root.querySelector('[data-status]'),grid=root.querySelector('[data-results]'),leadStatus=root.querySelector('[data-lead-status]'),leadGrid=root.querySelector('[data-leads]'),more=root.querySelector('[data-more]');
let products=[],leads=[],sourceStatus='',leadMessage='',visible=60,request=0;
const usd=n=>'$'+Number(n).toFixed(2);
const safeLink=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:null}catch{return null}};
const create=(tag,txt)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;return e};
const date=s=>new Date(s).toLocaleString();
const fresh=(s,h)=>{const t=Date.parse(s);return Number.isFinite(t)&&t<=Date.now()+300000&&Date.now()-t<=h*3600000};
const categoryRules=[['Coffee & tea',/coffee|espresso|tea bags|k-cup|matcha/i],['Beverages',/drink|juice|soda|water|beverage|lemonade/i],['Snacks & candy',/snack|chip|cracker|candy|chocolate|cookie|popcorn|pretzel|jerky/i],['Breakfast',/cereal|oatmeal|granola|pancake|breakfast/i],['Pantry & cooking',/pasta|rice|bean|soup|sauce|flour|oil|spice|seasoning|canned|baking|noodle|condiment/i],['Protein & nutrition',/protein|nutrition|meal replacement/i]];
const classify=t=>categoryRules.find(([,re])=>re.test(t))?.[0]||'Other groceries';
function reportedDiscount(d){
 const title=String(d.name||'');
 if(/up to|select items|starting at|as low as|various/i.test(title))return null;
 const ref=Number(d.reference);if(ref>d.price)return Math.floor((ref-d.price)/ref*1000)/10;
 const m=title.match(/\b(\d{1,2}(?:\.\d+)?)\s*%\s*off\b/i);if(m)return Number(m[1]);
 const was=title.match(/\b(?:reg\.?|regularly|was|list price)\s*[: ]*\$([\d,]+(?:\.\d{1,2})?)/i);
 const original=was?Number(was[1].replaceAll(',','')):0;
 return original>d.price?Math.floor((original-d.price)/original*1000)/10:null;
}
function terms(t){return /subscribe\s*(?:&|and)\s*save|\bs&s\b|subscription/i.test(t)?'Subscription may be required':/coupon|promo code|clip|with code/i.test(t)?'Coupon or code may be required':'Check offer terms';}
function card(p,reported=false){
 const el=create('article');el.className='af-reported-card';
 el.append(create('small',reported?'Publisher report · seller unverified':'Amazon retail price · Keepa'),create('strong',p.title));
 const line=create('div');line.append(create('b',(p.discount==null?'Discount unknown':p.discount+'% below '+(reported?'reported reference':'31-day average'))+' · '+usd(p.price)));
 el.append(line);
 if(!reported)el.append(create('small','31-day average: '+usd(p.reference)));
 el.append(create('small',reported?p.terms:'Price tracked: '+date(p.checkedAt)));
 const a=create('a',reported?'Check report ↗':'Open Amazon product ↗');a.href=p.url;a.target='_blank';a.rel='noopener noreferrer';el.append(a);return el;
}
function render(){
 const f=new FormData(form),query=String(f.get('q')||'').trim().toLowerCase(),min=Number(f.get('discount')),max=String(f.get('budget')),cat=f.get('category'),sort=f.get('sort');
 const fallback=root.querySelector('[data-amazon-fallback]');
 const url=new URL('https://www.amazon.com/s');
 url.searchParams.set('i','grocery');url.searchParams.set('rh','p_6:ATVPDKIKX0DER');
 url.searchParams.set('pct-off',String(min)+'-');
 const categoryKeywords={'Coffee & tea':'coffee tea','Beverages':'beverages','Snacks & candy':'snacks candy','Breakfast':'breakfast','Pantry & cooking':'pantry food','Protein & nutrition':'protein food'};
 if(query||categoryKeywords[cat])url.searchParams.set('k',[query,categoryKeywords[cat]].filter(Boolean).join(' '));
 if(max!==''&&Number(max)>0)url.searchParams.set('high-price',max);
 if(sort==='price')url.searchParams.set('s','price-asc-rank');
 if(fallback)fallback.href=url.href;
 const match=p=>(!query||query.split(/\s+/).every(w=>p.title.toLowerCase().includes(w)))&&(!cat||classify(p.title)===cat)&&(max===''||p.price<=Number(max));
 const order=(a,b)=>sort==='price'?a.price-b.price:sort==='new'?Date.parse(b.checkedAt)-Date.parse(a.checkedAt):(b.discount??-1)-(a.discount??-1)||a.price-b.price;
 const found=products.filter(p=>fresh(p.checkedAt,12)&&match(p)&&p.discount>=min).sort(order);
 grid.replaceChildren(...found.slice(0,visible).map(p=>card(p)));
 status.textContent=sourceStatus+' · '+found.length+' matching direct-Amazon prices. Showing '+Math.min(visible,found.length)+'.';
 if(!found.length)grid.append(create('p','No verified matching offers are available from the direct data feed. Use the Amazon search link above, or browse the publisher reports below.'));
 more.hidden=found.length<=visible;
 const other=leads.filter(p=>fresh(p.checkedAt,48)&&match(p)&&(p.discount==null?f.get('unknown')==='on':p.discount>=min)).sort(order);
 leadGrid.replaceChildren(...other.map(p=>card(p,true)));
 if(!other.length)leadGrid.append(create('p','No current publisher reports match these filters. Try lowering the discount or clearing the product name.'));
 leadStatus.textContent=leadMessage+' · '+other.length+' matching publisher leads. Seller, stock and checkout price are not verified.';
}
async function load(){
 const id=++request;status.textContent='Loading grocery catalog…';
 const get=async path=>{const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Unavailable');return r.json()};
 const [direct,reported]=await Promise.allSettled([get('/amazon-deal-hunter/grocery-feed.json'),get('/black-friday/live-feed.json')]);
 if(id!==request)return;
 products=[];leads=[];
 if(direct.status==='fulfilled'){
  const b=direct.value;
  sourceStatus=b.status==='ok'?'Provider updated '+date(b.generatedAt):b.status==='partial'?'Provider coverage partial · '+date(b.generatedAt):'Direct Amazon data provider not activated';
  if(['ok','partial'].includes(b.status)&&fresh(b.generatedAt,12)&&Array.isArray(b.products)){
   const seen=new Set();
   products=b.products.filter(p=>p&&p.seller==='Amazon.com'&&/^[A-Z0-9]{10}$/.test(p.asin)&&p.url==='https://www.amazon.com/dp/'+p.asin&&typeof p.title==='string'&&Number.isFinite(p.price)&&p.price>0&&Number.isFinite(p.reference)&&p.reference>p.price&&Number.isFinite(p.discount)&&!seen.has(p.asin)&&(seen.add(p.asin),true));
  }
 }else sourceStatus='Direct Amazon feed unavailable or not yet configured';
 if(reported.status==='fulfilled'){
  const b=reported.value,seen=new Set();
  leadMessage='Existing deal feed '+(b.generatedAt?date(b.generatedAt):'time unknown');
  if(Array.isArray(b.deals))for(const d of b.deals){
   const url=safeLink(d.source),checkedAt=d.publishedAt||d.checked;
   if(!url||!/^amazon(?:\.com)?$/i.test(String(d.store||'').trim())||!/^grocery$/i.test(String(d.category||''))||!Number.isFinite(d.price)||d.price<=0||!fresh(checkedAt,48)||d.expired||d.soldOut||d.feedStatus==='ended'||(d.endsAt&&Date.parse(d.endsAt)<Date.now())||seen.has(url))continue;
   seen.add(url);leads.push({title:String(d.name||''),price:d.price,discount:reportedDiscount(d),checkedAt,url,terms:terms(d.name||'')});
  }
 }else leadMessage='Publisher feed unavailable';
 render();
}
form.addEventListener('input',()=>{visible=60;render()});form.addEventListener('submit',e=>{e.preventDefault();visible=60;render()});
more.addEventListener('click',()=>{visible+=60;render()});root.querySelector('[data-refresh]').addEventListener('click',load);
const amazonForm=document.querySelector('#grocery-amazon-search');
if(amazonForm)amazonForm.addEventListener('submit',event=>{
 event.preventDefault();const u=new URL(amazonForm.action);
 for(const [k,v] of new FormData(amazonForm))if(String(v).trim()&&!(k==='s'&&v==='relevanceblender'))u.searchParams.set(k,String(v).trim());
 location.assign(u.href);
});
render();load();setInterval(load,15*60000);
})();
