import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, AudioLines, BookOpen, Cast, Compass, GraduationCap, Headphones, Image, ChevronLeft, ChevronRight, Pause, Play, ShoppingBag, Sparkles, Ticket } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { RandomNonsenseGenerator } from '../components/RandomNonsenseGenerator';
import '../workshop.css';

type Destination = { name: string; href: string; description: string; icon: LucideIcon };
const studios: Destination[] = [
  { name: 'Random AI', href: '/studio/', description: 'Chat, explore models, and find one that fits your device.', icon: Sparkles },
  { name: 'Image Studio', href: '/image-studio/', description: 'Turn a prompt into an image you can save.', icon: Image },
  { name: 'AI Academy', href: '/ai-academy/', description: 'Build better prompts with short, hands-on lessons.', icon: GraduationCap },
];
const music: Destination[] = [
  { name: 'Liquid Wave', href: '/liquid-wave/', description: 'Build a song on the eight-track music sequencer.', icon: AudioLines },
  { name: 'LM Pastel', href: '/lm-pastel/', description: 'Open your local music library and visualizer.', icon: Headphones },
  { name: 'Liquid Cast', href: '/liquid-cast/', description: 'Find streaming titles and cast supported media.', icon: Cast },
];
const research: Destination[] = [
  { name: 'TRACE', href: '/osint-academy/', description: 'Find public records, explore camera directories, and keep research notes.', icon: Compass },
  { name: 'Executive Directory', href: '/executive-directory/', description: 'Find the right contact to escalate a customer service issue.', icon: BookOpen },
];
const shoppingLinks = [
  ['All deals', '/deals/all/'], ['Fire Deals', '/deals/community/'], ['Retailer ads', '/deals/ad-scans/'],
  ['Amazon Deal Hunter', '/amazon-deal-hunter/'], ['Bonuses & Savings', '/bonuses/'], ['Add a deal', '/deals/add/'],
];
const sections = [['Deals & outings', '#finds'], ['News & discovery', '#discovery'], ['Creative tools', '#tools'], ['Research', '#research']];
const installs = [['Random AI', '/studio/'], ['Image Studio', '/image-studio/'], ['AI Academy', '/ai-academy/'], ['TRACE', '/osint-academy/']];

function DestinationGrid({items}: {items: Destination[]}) {
  return <div className="directory-grid">{items.map(({name, href, description, icon: Icon}) =>
    <a className="directory-card" href={href} key={href}>
      <span className="card-symbol"><Icon size={23} aria-hidden="true" /></span>
      <span><strong>{name}</strong><small>{description}</small></span>
      <ArrowUpRight className="card-arrow" size={16} aria-hidden="true" />
    </a>)}</div>;
}

type Story = { title: string; source: string; category: string; url: string };
function NewsPreview() {
  const [stories, setStories] = useState<Story[]>([]);
  const [status, setStatus] = useState('Loading headlines…');
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const res = await fetch('/news/digest.json', {cache: 'no-store', signal: controller.signal});
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!Array.isArray(data.articles)) throw Error();
        const selected = data.articles.filter((a: Story) => a?.title && /^https:\/\//i.test(a.url)).slice(0,3);
        setStories(selected);
        setStatus(selected.length === 0 ? 'No headlines are available yet.' : '');
      } catch { if (!controller.signal.aborted) setStatus('Headlines could not be refreshed.'); }
    }
    void refresh();
    const timer = window.setInterval(refresh, 300000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, []);
  return <article className="news-panel">
    <div className="panel-heading"><h3><a href="/news/">News in a Nutshell</a></h3><a href="/news/" aria-label="Browse all news"><ArrowUpRight /></a></div>
    <p>Catch up on the stories behind the headlines.</p>
    {status && <small role="status">{status}</small>}
    <ul>{stories.map(story => <li key={story.url}><small>{[story.category,story.source].filter(Boolean).join(' · ')}</small><a href={story.url} target="_blank" rel="noopener noreferrer">{story.title}</a></li>)}</ul>
    <a className="text-link" href="/news/">Read the digest <ArrowRight /></a>
  </article>;
}

function DealPreview() {
  const frame = useRef<HTMLIFrameElement>(null);
  const setHeight = (height: number) => {
    if (frame.current && Number.isFinite(height) && height >= 65 && height <= 1600) frame.current.style.height = Math.ceil(height) + 'px';
  };
  useEffect(() => {
    const resize = (event: MessageEvent) => {
      if (event.origin === location.origin && event.source === frame.current?.contentWindow && event.data?.type === 'rcl-holiday-embed-height') setHeight(event.data.height);
    };
    window.addEventListener('message',resize);
    return () => window.removeEventListener('message',resize);
  }, []);
  return <section className="home-section" aria-labelledby="cart-title">
    <div className="section-head"><h2 id="cart-title">Candy Cart</h2><a className="text-link" href="/deals/">Visit Candy Cart <ArrowRight /></a></div>
    <nav className="category-links" aria-label="Candy Cart and savings">{shoppingLinks.map(([label,url]) => <a key={url} href={url}>{label}</a>)}</nav>
    <iframe ref={frame} className="deal-preview" src="/deals/?embed=featured" title="Four featured Candy Cart deals" loading="lazy" onLoad={() => {
      const section = frame.current?.contentDocument?.querySelector('.hot-section');
      if (section) setHeight(section.getBoundingClientRect().bottom + 8);
    }} />
  </section>;
}

function InstallApps() {
  const [copied,setCopied] = useState('');
  async function copy(url: string) {
    const address = new URL(url,location.origin).href;
    try { await navigator.clipboard.writeText(address); setCopied(url); }
    catch { window.prompt('Copy this link to open in your browser',address); }
  }
  return <details className="candyland-install-apps" id="install-apps"><summary>Install Candy Land apps</summary>
    <p>On Android, open an app in Chrome and choose Install. On iPhone, open it in Safari and choose Share, then Add to Home Screen.</p>
    <ul>{installs.map(([name,url])=><li key={url}><a href={url+'?install=1'} target="_blank" rel="noopener noreferrer">{name} <ArrowUpRight /></a><button type="button" onClick={()=>copy(url)} aria-label={'Copy '+name+' link'}>{copied===url?'Copied':'Copy link'}</button></li>)}</ul>
  </details>;
}

const features = [
  { label:'Things and Fun', icon:Ticket, title:'Free finds &', accent:'local outings.', color:'#f9e9da',
    copy:'Find a comedy night, a movie screening, or a new place to explore. Browse freebies to take home, too.',
    links:[['Experiences','/freebies/?view=experiences'],['Free things','/freebies/?view=things']] },
  { label:'Candy Cart', icon:ShoppingBag, title:'Hot deals &', accent:'weekly ads.', color:'#fae1e3',
    copy:'See which deals shoppers are excited about, then flip through the latest retailer ads.',
    links:[['Fire Deals','/deals/community/'],['Browse ads','/deals/ad-scans/']] },
  { label:'News & discovery', icon:BookOpen, title:'Big stories,', accent:'curious finds.', color:'#e3eee6',
    copy:'Catch up on the headlines or explore surprising connections in psychology and everyday life.',
    links:[['Read news','/news/'],['Wonder Index','/curiosity/']] },
  { label:'Music & media', icon:AudioLines, title:'Make beats,', accent:'play music.', color:'#e5e7f9',
    copy:'Layer eight tracks in Liquid Wave or bring your own music to life with the LM Pastel visualizer.',
    links:[['Liquid Wave','/liquid-wave/'],['LM Pastel','/lm-pastel/']] },
  { label:'Creative tools', icon:Sparkles, title:'Start a chat,', accent:'make art.', color:'#f4e3f5',
    copy:'Brainstorm with Random AI, then turn your favorite idea into a picture in Image Studio.',
    links:[['Chat with AI','/studio/'],['Image Studio','/image-studio/']] },
  { label:'Research', icon:Compass, title:'Find records', accent:'& contacts.', color:'#f6edce',
    copy:'Explore public records with TRACE or find someone who can help resolve a customer service issue.',
    links:[['Open TRACE','/osint-academy/'],['Find a contact','/executive-directory/']] },
];

function FeaturedLinks() {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hover, setHover] = useState(false);
  useEffect(() => {
    if (!playing || hover) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setCurrent(i => (i+1) % features.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [playing, hover]);
  function step(direction: number) {
    setPlaying(false);
    setCurrent(i => (i+direction+features.length) % features.length);
  }
  return <section id="finds" className="finds-hero" aria-label="Featured destinations" aria-roledescription="carousel"
    style={{backgroundColor:features[current].color}} onFocus={e => {
      if (e.target.matches(':focus-visible') && !e.currentTarget.contains(e.relatedTarget)) setPlaying(false);
    }}>
    <div className="feature-controls">
      <button type="button" aria-label={playing?'Pause rotation':'Start rotation'} onClick={()=>setPlaying(!playing)}>{playing?<Pause />:<Play />}</button>
      <button type="button" aria-label="Previous feature" onClick={()=>step(-1)}><ChevronLeft /></button>
      <span>{current+1} / {features.length}</span>
      <button type="button" aria-label="Next feature" onClick={()=>step(1)}><ChevronRight /></button>
    </div>
    <div className="feature-stack" aria-live={playing?'off':'polite'}
      onPointerEnter={e=>setHover(e.pointerType==='mouse')} onPointerLeave={()=>setHover(false)}
      onPointerDown={()=>setPlaying(false)} onFocus={()=>setPlaying(false)}>
      {features.map(({label,icon:Icon,title,accent,copy,links},i)=>
        <div className="hero-copy" key={label} aria-hidden={i!==current}>
          <span className="feature-label"><Icon size={16} />{label}</span>
          <h1>{title}<br /><em>{accent}</em></h1>
          <p>{copy}</p>
          <div className="hero-buttons">{links.map(([caption,url],j)=>
            <a key={url} className={j?'button-secondary':'button-primary'} href={url}>{caption}{j?<ArrowUpRight />:<ArrowRight />}</a>)}</div>
        </div>)}
    </div>
  </section>;
}

export function RandomCandyLandHome() {
  return <div className="candy-home" id="top">
    <a className="skip-link" href="#finds">Skip to content</a>
    <header className="masthead home-wrap">
      <a className="wordmark" href="/" aria-label="Random Candy Land home">Random <b>Candy Land</b><img src="/random-candy-land-art.webp" alt="" width="38" height="38" /></a>
      <nav className="main-nav" aria-label="Main navigation">{sections.map(([name,url])=><a href={url} key={url}>{name}</a>)}</nav>
    </header>
    <main className="home-wrap">
      <FeaturedLinks />
      <DealPreview />
      <section className="home-section" id="discovery" aria-labelledby="discovery-title">
        <div className="section-head"><h2 id="discovery-title">News &amp; discovery</h2></div>
        <div className="discovery-grid"><NewsPreview />
          <a href="/curiosity/" className="wonder-panel"><img src="/world-scenes/wonder.webp" alt="" width="508" height="508" loading="lazy" /><div><h3>The Wonder Index</h3><p>Explore curious ideas, psychology research, and surprising patterns in real data.</p><span className="text-link">Explore the index <ArrowRight /></span></div></a>
        </div>
        <RandomNonsenseGenerator />
      </section>
      <section className="home-section creative" id="tools" aria-labelledby="tools-title"><div className="section-head"><h2 id="tools-title">Creative tools</h2></div>
        <h3 className="group-label">AI &amp; design</h3><DestinationGrid items={studios} />
        <h3 className="group-label">Music &amp; media</h3><DestinationGrid items={music} />
        <nav className="music-links" aria-label="Music sequencer and firmware">
          <a className="text-link" href="/liquid-wave/install/">FM-1 firmware &amp; installer <ArrowRight /></a>
          <a className="text-link" href="/liquid-wave/neon-tides-install/">Neon Tides firmware <ArrowRight /></a>
          <a className="text-link" href="/pocket-wave/">Pocket Wave song generator <ArrowRight /></a>
        </nav>
      </section>
      <section className="home-section research" id="research" aria-labelledby="research-title"><div className="section-head"><h2 id="research-title">Research &amp; directories</h2></div><DestinationGrid items={research} /></section>
      <InstallApps />
      <section id="absurder-report-destination" className="report-reader" tabIndex={-1} aria-labelledby="report-title">
        <div className="reader-heading"><p className="group-label">Fictional satire</p><h2 id="report-title">The Absurdity Report</h2></div>
      </section>
    </main>
    <footer className="home-wrap home-footer"><span>Random Candy Land</span><a href="#top">Back to top ↑</a></footer>
  </div>;
}
