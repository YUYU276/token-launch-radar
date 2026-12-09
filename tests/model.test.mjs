import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildRadar} from '../lib/model.ts';
const s=JSON.parse(fs.readFileSync(new URL('../input/snapshot.json',import.meta.url)));
test('same bytes for reversed protocol and watchlist input order',()=>{
 const b=buildRadar(s);const r=buildRadar({...s,protocols:[...s.protocols].reverse(),watchlist:[...s.watchlist].reverse()});
 assert.deepEqual(b,r);
});
test('model responds to TVL; stale precomputed board cannot pass',()=>{
 const ns=structuredClone(s),p=ns.protocols.find(p=>p.slug==='steakhouse-financial');
 const base=buildRadar(s).board.rows[0];p.tvl_usd=Math.floor(p.tvl_usd/2);const changed=buildRadar(ns).board.rows.find(r=>r.slug===p.slug);
 assert.equal(changed.implied_value_usd,Math.round(changed.tvl_usd*base.peer_multiple*base.growth_factor*base.age_factor));assert.ok(changed.implied_value_usd<base.implied_value_usd)
});
test('null fields differ from observed token evidence and missing dates are neutral',()=>{
 const ns=structuredClone(s),p=ns.protocols.find(p=>!ns.watchlist.includes(p.slug)&&!p.gecko_id&&!p.symbol&&p.name==='3F');p.listed_at=null;p.change_7d=null;
 const b=buildRadar(ns).board.rows.find(r=>r.slug===p.slug);assert.equal(b.growth_factor,1);assert.equal(b.age_factor,1);assert.equal(b.age_days,null);
 p.symbol='FICTITIOUS_QA_TOKEN';const z=buildRadar(ns);assert.ok(!z.board.rows.some(r=>r.slug===p.slug));assert.ok(z.radar.references.some(r=>r.slug===p.slug))
});
test('duplicate IDs, missing required watchlist or contradictory token evidence fail clearly',()=>{
 assert.throws(()=>buildRadar({...s,protocols:[...s.protocols,s.protocols[0]]}),/repeated/);
 assert.throws(()=>buildRadar({...s,watchlist:['not-in-snapshot']}),/watchlist/);
 const ns=structuredClone(s);ns.protocols.find(p=>p.slug===ns.watchlist[0]).symbol='test';assert.throws(()=>buildRadar(ns),/watchlist/)
});
test('all-null source has no peer market and is not assigned invented values',()=>{
 const ns=structuredClone(s);for(const p of ns.protocols)p.mcap_usd=null;assert.throws(()=>buildRadar(ns),/no priced token peers/)
});
