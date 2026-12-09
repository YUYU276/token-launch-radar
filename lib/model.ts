// Token Launch Radar: pure snapshot transformations, no network, no clocks, no wallet.
import {readFileSync} from 'node:fs';
const recipes=JSON.parse(readFileSync(new URL('./research-copy.json',import.meta.url),'utf8'));
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(x,b));
const six=(v:number)=>Math.round(v*1e6)/1e6;
const hasToken=(p:any)=>p.symbol!=null||p.gecko_id!=null;
const CAT_BLOCK=new Set(['Bridge','Cross Chain Bridge','Canonical Bridge','Liquid Staking','Liquid Restaking','Restaked BTC','CEX','Staking Pool','Decentralized BTC','Anchor BTC','Stablecoin Wrapper']);
const product=(p:any)=>CAT_BLOCK.has(p.category)||/\b(?:wrapped|staked|staking|bridged|restaking)\b|^(?:Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)/i.test(p.name);
const version=(name:string)=>/(?:v\d+(?:\.\d+)?|\s\d+\.\d+)$/i.test(name);
const family=(name:string)=>(name.toLowerCase().match(/[a-z0-9]+/g)||[])[0]||'';
const quantile=(ordered:number[],p:number)=>{const i=(ordered.length-1)*p,k=Math.floor(i);return ordered[k]+(ordered[Math.min(k+1,ordered.length-1)]-ordered[k])*(i-k)};
const dateMs=(date:string)=>Date.parse(date+'T00:00:00Z');
function validateInput(s:any) {
 if(!s||!Array.isArray(s.protocols)||!Array.isArray(s.watchlist)||!Number.isFinite(dateMs(s.as_of))||!Number.isFinite(s.floor_usd)||s.floor_usd<=0) throw Error('invalid snapshot header');
 const map=new Map<string,any>();
 for(const p of s.protocols){
  if(!p||typeof p.slug!=='string'||!p.slug||typeof p.name!=='string'||!p.name||!Array.isArray(p.chains)||p.chains.some((x:any)=>typeof x!=='string')||!(p.tvl_usd>0)||!Number.isFinite(p.tvl_usd)||map.has(p.slug)) throw Error('invalid or repeated protocol');
  for(const k of ['symbol','gecko_id','category']) if(p[k]!==null&&typeof p[k]!=='string')throw Error('invalid '+k);
  for(const k of ['mcap_usd','change_7d']) if(p[k]!==null&&!Number.isFinite(p[k]))throw Error('invalid '+k);
  if(p.listed_at!==null&&!Number.isFinite(dateMs(p.listed_at)))throw Error('invalid listed_at');
  map.set(p.slug,p);
 }
 if(new Set(s.watchlist).size!==s.watchlist.length||s.watchlist.some((slug:string)=>!map.has(slug)||hasToken(map.get(slug))))throw Error('inconsistent watchlist');
}
export function buildRadar(s:any) {
 validateInput(s);
 const ps=[...s.protocols].sort((a,b)=>cmp(a.slug,b.slug)),watch=new Set(s.watchlist);
 const observed=ps.filter(hasToken), families=new Set(observed.map(p=>family(p.name)).filter(Boolean));
 const poolByToken=new Map<string,any>();
 for(const p of [...observed].sort((a,b)=>b.tvl_usd-a.tvl_usd||cmp(a.slug,b.slug))){
  if(product(p)||!(p.mcap_usd>0))continue;
  const key=(p.gecko_id?'id:'+p.gecko_id:'symbol:'+p.symbol).toLowerCase();
  if(!poolByToken.has(key))poolByToken.set(key,p);
 }
 const peers=[...poolByToken.values()],ratio=(p:any)=>p.mcap_usd/p.tvl_usd;
 if(!peers.length)throw Error('no priced token peers; cannot infer a scenario');
 const raw=peers.map(ratio).sort((a,b)=>a-b),lo=quantile(raw,.05),hi=quantile(raw,.95);
 const clipped=(pool:any[])=>pool.map(p=>clamp(ratio(p),lo,hi)).sort((a,b)=>a-b);
 const global=clipped(peers),excluded={above_floor_not_watchlisted:0,product_screen:0,possible_family:0};
 const rows:any[]=[];
 for(const p of ps){
  if(hasToken(p))continue;
  const W=watch.has(p.slug);
  if(!W){
   if(p.tvl_usd>=s.floor_usd){excluded.above_floor_not_watchlisted++;continue}
   if(product(p)||version(p.name)){excluded.product_screen++;continue}
   if(families.has(family(p.name))){excluded.possible_family++;continue}
  }
  const local=peers.filter(q=>q.category===p.category),w=local.length/(local.length+6),loc=clipped(local);
  const mult=(q:number)=>six(local.length?Math.exp(w*Math.log(quantile(loc,q))+(1-w)*Math.log(quantile(global,q))):quantile(global,q));
  const days=p.listed_at==null?null:Math.floor((dateMs(s.as_of)-dateMs(p.listed_at))/86400000);
  const g=six(p.change_7d==null?1:1+clamp(p.change_7d,-40,40)/200),a=six(days==null?1:.90+.20*clamp(days,0,1095)/1095);
  const base=mult(.5),l=mult(.25),h=mult(.75),value=(m:number)=>Math.round(p.tvl_usd*m*g*a);
  const near=[...(local.length?local:peers)].sort((a,b)=>Math.abs(Math.log(a.tvl_usd/p.tvl_usd))-Math.abs(Math.log(b.tvl_usd/p.tvl_usd))||cmp(a.slug,b.slug));
  const {slug,name,category,chains,tvl_usd,change_7d,listed_at}=p;
  const r:any={slug,name,category,chains,tvl_usd,change_7d,listed_at,scope:W?'watchlist':'discovery',watchlist:W,token_status:'not_recorded',rank:0,implied_value_usd:value(base),low_usd:value(l),high_usd:value(h),age_days:days,peer_count:local.length,peer_multiple:base,peer_low_multiple:l,peer_high_multiple:h,peer_local_weight:six(w),growth_factor:g,age_factor:a,model_basis:local.length?'Category peers + global pool':'Global pool only',peer_examples:near.slice(0,3).map(q=>({slug:q.slug,name:q.name,raw_multiple:six(ratio(q))})),farm_steps:plan(p,W)};
  if(p.slug==='usdd')r.external_context={kind:'issuer_documentation_not_snapshot_input',note:'USDD already exists as a dollar stablecoin. An empty protocol-token field does not establish a separate governance token, launch or incentive.',sources:['https://docs.usdd.io/introduction/readme.md','https://docs.usdd.io/developers/deployment-addresses']};
  rows.push(r);
 }
 rows.sort((a,b)=>b.implied_value_usd-a.implied_value_usd||cmp(a.slug,b.slug)).forEach((r,i)=>r.rank=i+1);
 const refs=observed.map(p=>{const {slug,name,category,chains,tvl_usd,mcap_usd,gecko_id,symbol}=p;return{slug,name,category,chains,tvl_usd,mcap_usd,gecko_id,symbol,token_status:'recorded',cap_observed:mcap_usd!=null&&mcap_usd>0}});
 const counts={snapshot:ps.length,ranked:rows.length,watchlist:watch.size,early:rows.length-watch.size,token_recorded:refs.length,priced_peers:peers.length,screened_out:Object.values(excluded).reduce((a,b)=>a+b,0)};
 const board={schema:'research-radar/1',as_of:s.as_of,rows},radar={as_of:s.as_of,source:s.source,floor_usd:s.floor_usd,counts,excluded,rows,method:recipes.method,references:refs};
 return {board,radar};
}
function plan(p:any,w:boolean):string[] {
 const chain=p.chains[0]||'the documented network',name=p.name;
 const [action,rehearsal]=recipes.categories[p.category]||recipes.categories.Chain;
 const first=w?'The watchlist is a snapshot classification, not issuer confirmation.':'Parent metadata is absent below the floor; rule out an existing family token before proceeding.';
 const result=[
 'Identify · 5 min · $0: Match '+name+' and the '+chain+' deployment in dated first-party documentation. '+first,
 'Before any launch · 10 min · $0: For '+name+', '+action+'. Save the source and date; if no incentive terms are published, mark “no verified route.”',
 'Paper rehearsal · 10 min · $0: On '+chain+', '+rehearsal+'. No funds, approvals or signatures are needed.',
 'If a launch is announced · 5 min · $0: Compare '+name+'’s dated issuer notice with the saved chain, activity and eligibility terms. Record any exclusions or unknown fees; stop if the identity differs. No allocation is assumed.'
 ];
 if(p.slug==='usdd'){
  result[0]='Identity check · 5 min · $0: USDD is an existing dollar stablecoin with published deployments. The sealed protocol row lacks token metadata; this is not evidence of a new governance token or incentive.';
  result[3]='Research checkpoint · 5 min · $0: Separate the existing USDD stablecoin from any distinct and unconfirmed issuer proposal. Only record terms from dated issuer material; do not infer a launch, reward or eligibility.';
 }
 return result;
}
export function serializeData(radar:any){return 'window.RADAR_DATA = '+JSON.stringify(radar).replace(/</g,'\\u003c')+';\nwindow.RADAR = window.RADAR_DATA;\n'}
