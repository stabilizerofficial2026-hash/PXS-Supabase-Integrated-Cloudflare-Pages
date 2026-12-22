// pxs-market Worker: read-only wallet prices.
// Crypto: CoinGecko (primary) with Crypto.com per-asset fallback.
// Commodities: Yahoo Finance chart (primary) with Stooq CSV fallback.
// No keys, no bindings, no member data. Responses cached 10 seconds at the edge.
const CRYPTO=[
  {symbol:'BTC',name:'Bitcoin',id:'bitcoin',pair:'BTC_USD'},
  {symbol:'BNB',name:'BNB',id:'binancecoin',pair:'BNB_USD'},
  {symbol:'SOL',name:'Solana',id:'solana',pair:'SOL_USD'},
  {symbol:'ETH',name:'Ethereum',id:'ethereum',pair:'ETH_USD'},
  {symbol:'CRO',name:'Cronos',id:'crypto-com-chain',pair:'CRO_USD'}
];
const COMMOD=[
  {symbol:'CL=F',name:'WTI Crude Oil',exchange:'NYMEX Futures',unit:'USD / barrel',stooq:'cl.f'},
  {symbol:'BZ=F',name:'Brent Crude Oil',exchange:'ICE Futures',unit:'USD / barrel',stooq:'cb.f'},
  {symbol:'GC=F',name:'Gold',exchange:'COMEX Futures',unit:'USD / troy oz',stooq:'xauusd'},
  {symbol:'SI=F',name:'Silver',exchange:'COMEX Futures',unit:'USD / troy oz',stooq:'xagusd'},
  {symbol:'PL=F',name:'Platinum',exchange:'NYMEX Futures',unit:'USD / troy oz',stooq:'xptusd'},
  {symbol:'PA=F',name:'Palladium',exchange:'NYMEX Futures',unit:'USD / troy oz',stooq:'xpdusd'}
];
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};

async function getJSON(url,headers){
  const r=await fetch(url,{headers:{Accept:'application/json',...(headers||{})},signal:AbortSignal.timeout(7000)});
  if(!r.ok) throw new Error(r.status);
  return r.json();
}

async function cryptoQuotes(){
  const out=new Map();
  try{
    const d=await getJSON('https://api.coingecko.com/api/v3/simple/price?ids='+CRYPTO.map(c=>c.id).join(',')+'&vs_currencies=usd&include_24hr_change=true');
    for(const c of CRYPTO){
      const row=d&&d[c.id];
      const price=Number(row&&row.usd);
      if(Number.isFinite(price)&&price>0){
        const ch=Number(row.usd_24h_change);
        out.set(c.symbol,{price,changePercent:Number.isFinite(ch)?ch:null,source:'CoinGecko'});
      }
    }
  }catch(e){}
  await Promise.all(CRYPTO.filter(c=>!out.has(c.symbol)).map(async c=>{
    try{
      const d=await getJSON('https://api.crypto.com/exchange/v1/public/get-tickers?instrument_name='+encodeURIComponent(c.pair));
      const row=(d&&d.code===0&&d.result&&d.result.data||[]).find(x=>x.i===c.pair);
      const price=Number(row&&row.a);
      if(row&&Number.isFinite(price)&&price>0) out.set(c.symbol,{price,changePercent:null,source:'Crypto.com Exchange'});
    }catch(e){}
  }));
  return out;
}

async function commodityQuote(a){
  try{
    const d=await getJSON('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(a.symbol)+'?range=1d&interval=1m',{'User-Agent':'Mozilla/5.0 (compatible; PXSMarketBoard/1.0)'});
    const meta=d&&d.chart&&d.chart.result&&d.chart.result[0]&&d.chart.result[0].meta;
    const price=Number(meta&&meta.regularMarketPrice);
    const prev=Number(meta&&(meta.chartPreviousClose??meta.previousClose));
    if(Number.isFinite(price)&&price>0){
      const hasPrev=Number.isFinite(prev)&&prev>0;
      const change=hasPrev?price-prev:null;
      return {price,previousClose:hasPrev?prev:null,change,changePercent:hasPrev?change/prev*100:null,currency:(meta&&meta.currency)||'USD',marketTime:(meta&&meta.regularMarketTime)||null,marketState:(meta&&meta.marketState)||'UNKNOWN',source:'Yahoo Finance'};
    }
  }catch(e){}
  try{
    const r=await fetch('https://stooq.com/q/l/?s='+a.stooq+'&f=sd2t2ohlcv&h&e=csv',{headers:{'User-Agent':'PXS-Market/1.0'},signal:AbortSignal.timeout(7000)});
    if(r.ok){
      const lines=(await r.text()).trim().split(/\r?\n/);
      const cols=lines[1]?lines[1].split(','):[];
      const close=Number(cols[6]);
      if(cols[6]&&cols[6]!=='N/D'&&Number.isFinite(close)&&close>0)
        return {price:close,previousClose:null,change:null,changePercent:null,currency:'USD',marketTime:null,marketState:'UNKNOWN',source:'Stooq'};
    }
  }catch(e){}
  return null;
}

async function buildPayload(){
  const cmap=await cryptoQuotes();
  const cryptoAssets=CRYPTO.filter(c=>cmap.has(c.symbol)).map(c=>({symbol:c.symbol,name:c.name,pair:c.pair,...cmap.get(c.symbol)}));
  const quotes=await Promise.all(COMMOD.map(a=>commodityQuote(a)));
  const assets=COMMOD.map((a,i)=>quotes[i]?{symbol:a.symbol,name:a.name,exchange:a.exchange,unit:a.unit,...quotes[i]}:null).filter(Boolean);
  return {cryptoAssets,assets,updatedAt:new Date().toISOString(),partial:cryptoAssets.length!==CRYPTO.length||assets.length!==COMMOD.length};
}

export default {
  async fetch(request, env, ctx){
    if(request.method==='OPTIONS') return new Response(null,{status:204,headers:cors});
    if(request.method!=='GET') return new Response('{"error":"Use GET"}',{status:405,headers:{...cors,'Content-Type':'application/json'}});
    const cache=caches.default;
    const key=new Request('https://pxs-market.internal/market-v1');
    const hit=await cache.match(key);
    if(hit){const h=new Headers(hit.headers);Object.entries(cors).forEach(([k,v])=>h.set(k,v));return new Response(hit.body,{status:hit.status,headers:h});}
    const payload=await buildPayload();
    const res=new Response(JSON.stringify(payload),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=10',...cors}});
    ctx.waitUntil(cache.put(key,res.clone()));
    return res;
  }
};
