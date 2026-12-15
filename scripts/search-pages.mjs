import fs from 'node:fs';
import path from 'node:path';
export const pages = [
  [
    "/",
    "Random Candy Land | Deals, Outings & Discovery",
    "Find free local outings, Candy Cart deals, news, creative tools, and public research resources.",
    "Deals, outings and discovery",
    "Explore local experiences, shop recent offers, read the news or open a creative tool."
  ],
  [
    "/freebies/",
    "Things and Fun | Free Things & Local Experiences",
    "Browse free and cheap things to do, comedy tickets, movie screenings, samples and offers. Narrow listings by category, town, date and cost.",
    "Find things to do and offers to claim",
    "Choose Things or Experiences, then pick a category for matching listings."
  ],
  [
    "/news/",
    "News in a Nutshell | Random Candy Land",
    "Read grouped news stories, compare coverage and explore the sources behind the headlines.",
    "Catch up on the news",
    "Open a story to read the coverage and compare perspectives."
  ],
  [
    "/studio/",
    "Random AI | Local AI Chat & Model Explorer",
    "Explore local AI models for compatible devices, start a browser chat and compare model options. Find writing, coding, image and voice tools in Random AI.",
    "Explore local AI models and start a chat",
    "Choose a model that fits your device, download it and try a writing, coding or brainstorming prompt. Local chat runs on compatible hardware; other tools may use external services."
  ],
  [
    "/image-studio/",
    "Image Studio | AI Image Generator & Art Maker",
    "Create AI-generated images in Random Candy Land Image Studio. Describe your idea, choose an image model and aspect ratio, and download or save your artwork.",
    "Create AI images in Image Studio",
    "Turn a written idea into AI-made artwork. Pick an image shape, choose a model, and generate designs using supported third-party services. Download finished creations or save favorites in this browser."
  ],
  [
    "/ai-academy/",
    "AI Academy | Hands-On Prompt Writing Lessons",
    "Learn to write useful AI prompts through short lessons, quizzes and hands-on challenges. Practice with Prompt Coach, Prompt Showdown and a live Prompt Builder.",
    "Learn AI prompting through practice",
    "Choose a short lesson, try its challenge and refine a prompt you can use in Random AI. Practice writing, research, images and code with guided exercises and a live Prompt Builder."
  ],
  [
    "/curiosity/",
    "The Wonder Index | Curious Ideas & Research Discovery",
    "Discover thought-provoking ideas, psychology research and surprising patterns in real data. Choose a short read, explore publications or test a correlation.",
    "Find an idea worth exploring",
    "Browse short explanations of surprising ideas, follow recent research records or compare real statistical series. Each section offers its own route from curiosity to the underlying sources."
  ],
  [
    "/curiosity/ideas/",
    "Thinking Traps & Surprising Ideas | The Wonder Index",
    "Browse short explanations of thinking traps and surprising ideas, with everyday examples, practical exercises and sources for further reading.",
    "Explore thinking traps with everyday examples",
    "Choose an idea by theme or pick one at random. Each short read explains the concept, shows an everyday example and offers something to try, plus a source for further reading."
  ],
  [
    "/curiosity/research/",
    "Psychology Research Feed | The Wonder Index",
    "Browse recently indexed psychology and human behavior publications. Follow OpenAlex source records to investigate the research behind each title.",
    "Follow psychology research to its source",
    "Browse recently indexed publication records on psychology and human behavior. Open the linked source to check the publication date, methods and findings before drawing a conclusion."
  ],
  [
    "/curiosity/correlations/",
    "Spurious Correlation Generator | Compare Real Data",
    "Generate surprising correlations from World Bank indicators. Compare time series, inspect the source data and explore why correlation does not prove causation.",
    "Compare real data and question the connection",
    "Select two indicators or generate a pairing, then compare their values across shared years. Inspect the sources and first differences to explore whether a striking pattern has a meaningful explanation."
  ],
  [
    "/osint-academy/",
    "TRACE | Public Records & OSINT Sources Directory",
    "Find public records, research sources and public camera networks with TRACE. Compare source coverage and keep research notes in your browser.",
    "Trace Public Sources Dictionary: find and evaluate records",
    "Browse source categories, check what each source can establish and follow links to the original records. Use the case notebook to organize findings and record the limits of your evidence."
  ],
  [
    "/executive-directory/",
    "Executive Customer Service Contacts | Escalation Directory",
    "Find customer escalation teams, executive business contact details and support numbers. Search the directory to route unresolved service issues to the right team.",
    "Find a customer service escalation contact",
    "Search for a company and review its available support or executive customer service contacts. Choose the route that fits your unresolved issue and include a clear account of your previous support attempts."
  ],
  [
    "/amazon-deal-hunter/",
    "Amazon Discount Finder | Amazon Deal Hunter",
    "Search Amazon by keyword, category, price and discount percentage. Open matching listings and compare the current price, seller and shipping before buying.",
    "Search Amazon by discount percentage",
    "Enter a product or brand, choose a department and set a price or discount range. Open the results on Amazon and verify the checkout price; Amazon may ignore its discount filter."
  ],
  [
    "/deals/",
    "Candy Cart | Hot Deal Picks",
    "Browse recently reported Candy Cart deals. Compare featured offers, open the full deal catalog and find retailer ad previews.",
    "Browse reported holiday deal highlights",
    "Start with featured offers, then open the full catalog for category filters and upcoming promotions. Check the retailer's current price, seller, delivery and promotion dates before purchasing."
  ],
  [
    "/deals/all/",
    "Candy Cart Deal Catalog | Search by Category",
    "Search the Candy Cart deal catalog by product or category. Filter reported offers, save favorites and compare upcoming sales.",
    "Search the complete holiday deal catalog",
    "Filter cataloged offers by product and category, save favorites and compare upcoming sale windows. Reported deal prices can change; follow the source and retailer links for current terms."
  ],
  [
    "/deals/ad-scans/",
    "Retailer Ads & Circulars",
    "Find retailer ad previews, retailer circulars and official sale pages. Search by store and follow publisher links to check offers and dates.",
    "Find a retailer's holiday ad or sale preview",
    "Search by store and distinguish published ad scans from weekly circulars and official sale pages. Open the original source to inspect offer dates, exclusions and availability."
  ],
  [
    "/liquid-wave/",
    "Liquid Wave | Browser Music Sequencer & Sound Lab",
    "Generate songs, edit sequencer steps and shape sounds in Liquid Wave. Explore an animal band, instrument controls and a browser-based mixer.",
    "Generate a song and make it your own",
    "Create a pattern, edit individual sequencer steps and adjust the instruments in the Sound Lab and mixer. Tap an animal to hear or mute its channel while shaping the arrangement."
  ],
  [
    "/pocket-wave/",
    "Pocket Wave | Random Song Generator & Animal Band",
    "Generate a short song in your browser and play it with eight animated band members. Mute individual channels and explore simple FM-synthesized sounds.",
    "Generate music with an animated animal band",
    "Press Generate, then Play to hear a new arrangement. Each character represents a channel: tap to mute it or drag it around while drums, bass, chords and melody play together."
  ]
];
const origin = 'https://randomcandyland.com';
const esc = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function pageHtml(html, page) {
 const [route,title,description,heading,copy] = page;
 html = html.replace(/<title>[\s\S]*?<\/title>/gi,'')
 .replace(/<meta\b(?=[^>]*(?:name|property)=["'](?:description|og:title|og:description|og:url|og:type|twitter:title|twitter:description)["'])[^>]*>/gi,'')
 .replace(/<link\b(?=[^>]*rel=["']canonical["'])[^>]*>/gi,'');
 const metadata = '<title>'+esc(title)+'</title>\n<meta name="description" content="'+esc(description)+'">\n<link rel="canonical" href="'+origin+route+'">\n'
 + ['og:title','twitter:title'].map(key=>'<meta '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+esc(title)+'">').join('\n')
 + ['og:description','twitter:description'].map(key=>'<meta '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+esc(description)+'">').join('\n')
 + '<meta property="og:url" content="'+origin+route+'">\n<meta property="og:type" content="website">';
 html=html.replace(/<\/head>/i,metadata+'\n</head>');
 const intro='<section class="page-purpose" aria-label="About this activity" style="max-width:70rem;margin:1.5rem auto;padding:1rem 1.25rem;font:inherit;line-height:1.6"><h2>'+esc(heading)+'</h2><p>'+esc(copy)+'</p></section>';
 if(route==='/') {
  const links='<nav aria-label="Explore Random Candy Land">'+pages.filter(p=>p[0]!=='/').map(p=>'<p><a href="'+p[0]+'">'+esc(p[1].split(' | ')[0])+'</a> — '+esc(p[2])+'</p>').join('')+'</nav>';
  html=html.replace('<div id="root"></div>','<div id="root"><main style="max-width:70rem;margin:auto;padding:2rem"><h1>'+esc('Random Candy Land · '+heading)+'</h1><p>'+esc(copy)+'</p>'+links+'</main></div>');
 } else if (!['/news/','/freebies/'].includes(route)) {
  html=html.replace(/<\/body>/i,intro+'\n</body>');
 }
 if(route==='/') {
  html=html.replace('</head>','<meta name="google-site-verification" content="qHbBNcHhZjhCwu48qwoyqCFukbdb_pRQ5XKlPSaUk88"><meta name="msvalidate.01" content="DD983114301F86880BC7C58B5FB9357A">\n</head>');
  const graph={'@context':'https://schema.org','@graph':[
   {'@type':'WebSite','@id':origin+'/#website',url:origin+'/',name:'Random Candy Land',description,inLanguage:'en'},
   {'@type':'CollectionPage','@id':origin+'/#webpage',url:origin+'/',name:title,description,isPartOf:{'@id':origin+'/#website'},mainEntity:{'@id':origin+'/#features'}},
   {'@type':'ItemList','@id':origin+'/#features',name:'Explore Random Candy Land',itemListElement:pages.filter(p=>p[0]!=='/').map((p,i)=>({'@type':'ListItem',position:i+1,name:p[1].split(' | ')[0],url:origin+p[0]}))}
  ]};
  html=html.replace('</head>','<script type="application/ld+json">'+JSON.stringify(graph).replaceAll('<','\\u003c')+'</script>\n</head>');
 }
 return html;
}
export function publishSearchPages(distDir) {
 for(const page of pages) {
  const file=path.join(distDir,page[0].slice(1),'index.html');
  if(!fs.existsSync(file)) throw new Error('Missing indexable page: '+file);
  fs.writeFileSync(file,pageHtml(fs.readFileSync(file,'utf8'),page));
 }
 const aliases={'studio/stack-lab/index.html':'/studio/','studio/classic.html':'/studio/','deals/amazon-discount-finder/index.html':'/amazon-deal-hunter/'};
 for(const [file,route] of Object.entries(aliases)){
  const target=path.join(distDir,file);
  let html=fs.readFileSync(target,'utf8').replace(/<link\b(?=[^>]*rel=["']canonical["'])[^>]*>/gi,'').replace(/<meta\b(?=[^>]*name=["']robots["'])[^>]*>/gi,'');
  html=html.replace('</head>','<meta name="robots" content="noindex,follow"><link rel="canonical" href="'+origin+route+'"></head>');
  fs.writeFileSync(target,html);
 }
 for(const file of ['404.html','studio/background-model-download.html']){
  const target=path.join(distDir,file);
  let html=fs.readFileSync(target,'utf8').replace(/<link\b(?=[^>]*rel=["']canonical["'])[^>]*>/gi,'');
  if(!/name=["']robots["']/i.test(html)) html=html.replace('</head>','<meta name="robots" content="noindex,follow"></head>');
  fs.writeFileSync(target,html);
 }
 fs.writeFileSync(path.join(distDir,'robots.txt'),'User-agent: *\nAllow: /\n\nSitemap: '+origin+'/sitemap.xml\n');
 fs.writeFileSync(path.join(distDir,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.map(p=>'  <url><loc>'+origin+p[0]+'</loc></url>').join('\n')+'\n</urlset>\n');
}
