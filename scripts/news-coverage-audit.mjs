// Read-only news coverage audit. Run from the repository root:
// node scripts/news-coverage-audit.mjs
// Optional: pass two JSON file paths (digest, perspectives).
// Nonzero exit means the edition failed the structural/freshness publication gate.
// This does not establish factual accuracy or live deployment; verify both separately.
import {readFileSync} from "node:fs";
function audit(d,p,now=Date.now()) {
 const nonempty=v=>typeof v==="string"?Boolean(v.trim()):Array.isArray(v)&&v.length>0&&v.every(x=>typeof x==="string"&&x.trim());
 const fields=["summary","sharedFacts","differences","unresolved","contextToWatch","confidence"];
 const articles=d.articles,groups=p.groups;
 if(!Array.isArray(articles)||!Array.isArray(groups))throw Error("Invalid news data shape");
 const urls=new Set(articles.map(a=>a.url)), used=new Set(),covered=new Set(),orphans=[],duplicateAssignments=[],issues=[],groupIds=new Set(),duplicateGroupIds=[],invalidArticles=articles.filter(a=>{try{return new URL(a.url).protocol!=="https:"||!nonempty(a.title)||!nonempty(a.summary)||!Number.isFinite(Date.parse(a.published));}catch{return true;}});
 let structurallyComplete=0,rated=0,fresh=0;
 for(const g of groups){
  if(groupIds.has(g.id))duplicateGroupIds.push(g.id);groupIds.add(g.id);
  const links=Array.isArray(g.articleUrls)?g.articleUrls:[];
  const missingFields=fields.filter(k=>!nonempty(g.analysis?.[k]));
  const missingPerspectives=links.filter(u=>!g.sourcePerspectives?.some(s=>s.articleUrl===u&&nonempty(s.emphasis)&&nonempty(s.adds)));
  const valid=nonempty(g.id)&&nonempty(g.title)&&links.length>0&&!missingFields.length&&!missingPerspectives.length;
  const hasRatings=[g.popularity,g.controversy].every(n=>Number.isFinite(n)&&n>=0&&n<=100)&&nonempty(g.scoreReason);
  const age=now-Date.parse(g.analysisUpdatedAt??g.analysis?.updatedAt??"");
  const isFresh=Number.isFinite(age)&&age>=0&&age<=24*3600000;
  if(valid)structurallyComplete++;
  if(hasRatings)rated++;
  if(isFresh)fresh++;
  for(const u of links){if(!urls.has(u))orphans.push({group:g.id,url:u});if(used.has(u))duplicateAssignments.push(u);used.add(u);if(valid&&urls.has(u))covered.add(u);}
  if(!valid||!hasRatings||!isFresh)issues.push({id:g.id,missingFields,missingPerspectives,structurallyComplete:valid,hasRatings,isFresh});
 }
 const missing=articles.filter(a=>!covered.has(a.url)).map(({title,url,published,source})=>({title,url,published,source}));
 const timestampMatch=d.updatedAt===p.updatedAt&&Number.isFinite(Date.parse(d.updatedAt));
 const editionMatch=Boolean(d.editionDate)&&d.editionDate===p.editionDate;
 const editionAge=now-Date.parse(d.updatedAt);
 const editionFresh=Number.isFinite(editionAge)&&editionAge>=0&&editionAge<=27*3600000;
 const pass=urls.size>0&&groups.length>0&&groups.length<=20&&!missing.length&&!issues.length&&!orphans.length&&!duplicateAssignments.length&&!duplicateGroupIds.length&&!invalidArticles.length&&urls.size===articles.length&&timestampMatch&&editionMatch&&editionFresh;
 return {pass,updatedAt:d.updatedAt,editionDate:d.editionDate??null,reportCount:articles.length,uniqueReportCount:urls.size,groupCount:groups.length,structurallyComplete,rated,fresh,coveredReports:covered.size,coveragePercent:urls.size?100*covered.size/urls.size:null,missingCount:missing.length,timestampMatch,editionMatch,editionFresh,orphans,duplicateAssignments,duplicateGroupIds,invalidArticles,issues,missing};
}
try {
 const d=JSON.parse(readFileSync(process.argv[2]??"public/news/digest.json","utf8"));
 const p=JSON.parse(readFileSync(process.argv[3]??"public/news/perspectives.json","utf8"));
 const result=audit(d,p);
 console.log(JSON.stringify(result,null,2));
 if(!result.pass)process.exitCode=1;
} catch(error){console.error(error.message);process.exitCode=2;}
