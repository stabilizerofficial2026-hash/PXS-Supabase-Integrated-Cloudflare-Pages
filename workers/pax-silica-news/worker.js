// pax-silica-news Worker: serves recent Google News results for "Pax Silica".
// Cached for 24 hours at the edge, so the feed refreshes about once a day.
const FEED='https://news.google.com/rss/search?q=%22Pax+Silica%22&hl=en-US&gl=US&ceid=US:en';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
function withCors(res){const h=new Headers(res.headers);Object.entries(cors).forEach(([k,v])=>h.set(k,v));return new Response(res.body,{status:res.status,headers:h});}
function decode(s){return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&#x27;/g,"'").replace(/&amp;/g,'&').trim();}
function parse(xml){const out=[];const re=/<item>([\s\S]*?)<\/item>/g;let m;while((m=re.exec(xml))){const b=m[1];const g=t=>{const x=b.match(new RegExp('<'+t+'[^>]*>([\\s\\S]*?)</'+t+'>'));return x?decode(x[1]):'';};const title=g('title');const link=g('link');const date=g('pubDate');const source=g('source');if(!title||!link)continue;let d='';try{d=new Date(date).toISOString().slice(0,10);}catch(e){}out.push({title:title.replace(/\s+-\s+[^-]+$/,''),url:link,source:source||'Google News',date:d});}return out;}
export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
    if (request.method !== 'GET') return new Response('{"error":"Use GET"}', {status: 405, headers: {...cors, 'Content-Type': 'application/json'}});
    const cache = caches.default;
    const key = new Request('https://pax-silica-news.internal/feed-v1');
    const hit = await cache.match(key);
    if (hit) return withCors(hit);
    try {
      const r = await fetch(FEED, {headers: {'User-Agent': 'PXS-Innovation-Feed/1.0'}, signal: AbortSignal.timeout(8000)});
      if (!r.ok) throw new Error('feed ' + r.status);
      const items = parse(await r.text()).slice(0, 8);
      if (!items.length) throw new Error('empty');
      const res = new Response(JSON.stringify({updatedAt: new Date().toISOString(), items}), {headers: {'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400'}});
      ctx.waitUntil(cache.put(key, res.clone()));
      return withCors(res);
    } catch (e) {
      return new Response(JSON.stringify({error: 'unavailable', items: []}), {status: 503, headers: {...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store'}});
    }
  }
};
