// Keepa Amazon retail grocery deal discovery. Run server-side only.
// Enable public output only after confirming publication rights for your plan.
import {mkdir,writeFile,rename} from 'node:fs/promises';
const out='public/amazon-deal-hunter/grocery-feed.json';
const now=Date.now(), generatedAt=new Date(now).toISOString();
const key=process.env.KEEPA_API_KEY;
const allowed=process.env.KEEPA_PUBLICATION_ALLOWED==='true';
const maxPages=Math.min(67,Math.max(1,Number.parseInt(process.env.KEEPA_GROCERY_MAX_PAGES||'67',10)||67));
const data={generatedAt,provider:'Keepa',status:'not_configured',products:[],queries:[],coverage:'Recent tracked Amazon retail price drops, not full inventory'};
const root=16310101;
function normalize(d){
 const asin=String(d.asin||''),price=d.current?.[0],reference=d.avg?.[2]?.[0];
 const checked=(d.lastUpdate+21564000)*60000;
 if(!/^[A-Z0-9]{10}$/.test(asin)||d.rootCat!==root||!Number.isInteger(price)||price<=0||!Number.isInteger(reference)||reference<=price||!Number.isFinite(checked)||checked>now+300000||now-checked>12*3600000)return null;
 const pct=(reference-price)/reference*100;
 if(pct<25||!String(d.title||'').trim())return null;
 return {asin,title:String(d.title).slice(0,400),price:price/100,reference:reference/100,discount:Math.floor(pct*10)/10,checkedAt:new Date(checked).toISOString(),seller:'Amazon.com',url:'https://www.amazon.com/dp/'+asin};
}
if(key&&allowed){
 const byAsin=new Map();
 const run={pages:0,complete:false};
 data.queries.push(run);
 try{
  for(let page=0;page<maxPages;page++){
   const selection={page,domainId:1,includeCategories:[root],priceTypes:[0],deltaPercentRange:[25,100],isRangeEnabled:true,isFilterEnabled:true,mustHaveAmazonOffer:true,isOutOfStock:false,singleVariation:false,filterErotic:true,dateRange:2};
   const res=await fetch('https://api.keepa.com/deal?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(selection),signal:AbortSignal.timeout(20000)});
   if(!res.ok)throw Error('Provider HTTP '+res.status);
   const body=await res.json(),rows=body.deals?.dr;
   if(!Array.isArray(rows))throw Error('Unexpected provider response');
   run.pages++;
   for(const d of rows){const p=normalize(d);if(p&&(!byAsin.has(p.asin)||p.checkedAt>byAsin.get(p.asin).checkedAt))byAsin.set(p.asin,p);}
   if(rows.length<150){run.complete=true;break;}
   if(Number.isFinite(body.tokensLeft)&&body.tokensLeft<5){run.reason='Token budget reached';break;}
  }
  if(!run.complete&&!run.reason)run.reason='Page or provider result limit reached';
  data.status=run.complete?'ok':'partial';
 }catch(e){data.status='partial';run.reason='Provider request failed';}
 data.products=[...byAsin.values()].sort((a,b)=>b.discount-a.discount||a.price-b.price).slice(0,10000);
}else if(key&&!allowed){data.status='publication_not_enabled';}
await mkdir('public/amazon-deal-hunter',{recursive:true});
await writeFile(out+'.tmp',JSON.stringify(data));
await rename(out+'.tmp',out);
console.log('Grocery provider:',data.status,'; offers:',data.products.length);
