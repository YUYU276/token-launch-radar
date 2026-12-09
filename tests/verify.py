#!/usr/bin/env python3
"""Independent read-only audit: no imports from the generator; Python standard library only."""
import argparse, datetime, hashlib, json, math, re
from pathlib import Path
D=86400000
def read(path): return json.loads(Path(path).read_bytes())
def iround(x): return math.floor(x+.5)
def six(x): return iround(x*1e6)/1e6
def q(xs,t):
    vals=sorted(xs); k=(len(vals)-1)*t; i=int(k)
    return vals[i]+(vals[min(i+1,len(vals)-1)]-vals[i])*(k-i)
def audit(snapshot, board_file, data_file, baseline=None):
    raw=Path(snapshot).read_bytes(); src=json.loads(raw); board=read(board_file); js=Path(data_file).read_text()
    start='window.RADAR_DATA = '; end=';\nwindow.RADAR = window.RADAR_DATA;\n'
    assert js.startswith(start) and js.endswith(end); radar=json.loads(js[len(start):-len(end)])
    rows=board['rows']; assert rows==radar['rows'] and board['as_of']==src['as_of']
    pmap={p['slug']:p for p in src['protocols']}; assert len(pmap)==len(src['protocols'])
    tok=lambda p:p['symbol'] is not None or p['gecko_id'] is not None
    watch=set(src['watchlist']); refs={k:p for k,p in pmap.items() if tok(p)}
    assert set(p['slug'] for p in radar['references'])==set(refs)
    assert all(r['mcap_usd']==refs[r['slug']]['mcap_usd'] and r['cap_observed']==(r['mcap_usd'] is not None and r['mcap_usd']>0) for r in radar['references'])
    excluded={'Bridge','Canonical Bridge','Cross Chain Bridge','CEX','Restaked BTC','Liquid Staking','Liquid Restaking','Staking Pool','Decentralized BTC','Anchor BTC','Stablecoin Wrapper'}
    bad_name=re.compile(r'\b(wrapped|staked|staking|bridged|restaking)\b|^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)',re.I)
    version=re.compile(r'v\d+(\.\d+)?$|\s\d+\.\d+$',re.I)
    family=lambda p:(re.findall('[a-z0-9]+',p['name'].lower()) or [''])[0]
    family_set={family(p) for p in refs.values()}; visible=lambda p:p['category'] not in excluded and not bad_name.search(p['name'])
    expected=watch|{k for k,p in pmap.items() if not tok(p) and p['tvl_usd']<src['floor_usd'] and visible(p) and not version.search(p['name']) and family(p) not in family_set}
    assert len(rows)==len(expected) and set(r['slug'] for r in rows)==expected and watch=={r['slug'] for r in rows if r['watchlist']}
    peers={}
    for p in sorted(refs.values(),key=lambda t:(-t['tvl_usd'],t['slug'])):
        if not visible(p) or (p['mcap_usd'] or 0)<=0:continue
        key=('id',p['gecko_id'].lower()) if p['gecko_id'] else ('symbol',p['symbol'].lower()); peers.setdefault(key,p)
    pool=list(peers.values()); ratio=lambda p:p['mcap_usd']/p['tvl_usd']; uncut=list(map(ratio,pool)); cut=(q(uncut,.05),q(uncut,.95))
    win=lambda p:max(cut[0],min(cut[1],ratio(p))); global_ratio=list(map(win,pool))
    for i,r in enumerate(rows):
        p=pmap[r['slug']]; assert not tok(p) and r['token_status']=='not_recorded'
        assert all(r[k]==p[k] for k in ['slug','name','category','chains','tvl_usd','change_7d','listed_at'])
        local=[t for t in pool if t['category']==p['category']]; w=len(local)/(len(local)+6)
        assert r['peer_count']==len(local) and r['peer_local_weight']==six(w)
        def mult(t):
            glob=q(global_ratio,t)
            return six(math.exp(w*math.log(q(list(map(win,local)),t))+(1-w)*math.log(glob)) if local else glob)
        multipliers=list(map(mult,[.25,.5,.75])); assert multipliers==[r['peer_low_multiple'],r['peer_multiple'],r['peer_high_multiple']]
        days=None if p['listed_at'] is None else (datetime.date.fromisoformat(src['as_of'])-datetime.date.fromisoformat(p['listed_at'])).days
        g=six(1+max(-40,min(40,p['change_7d'] or 0))/200)
        a=six(.90+.20*min(max(0,days),1095)/1095) if days is not None else 1
        assert (r['age_days'],r['age_factor'],r['growth_factor'])==(days,a,g)
        vals=[iround(p['tvl_usd']*m*g*a) for m in multipliers]
        assert vals==[r['low_usd'],r['implied_value_usd'],r['high_usd']] and 0<vals[1]<=10**14
        assert r['rank']==i+1 and (not i or rows[i-1]['implied_value_usd']>=vals[1])
        exp=sorted(local or pool,key=lambda t:(abs(math.log(t['tvl_usd']/p['tvl_usd'])),t['slug']))[:3]
        assert [(o['slug'],o['raw_multiple']) for o in r['peer_examples']]==[(v['slug'],six(ratio(v))) for v in exp]
        assert 3<=len(r['farm_steps'])<=12 and all(isinstance(step,str) and 20<=len(step)<=600 for step in r['farm_steps'])
    result={'input_bytes':len(raw),'input_sha256':hashlib.sha256(raw).hexdigest(),'rows_verified':len(rows),'mandatory_verified':len(watch),'discoveries_verified':len(expected-watch),'references_verified':len(refs),'priced_peers_verified':len(peers),'board_sha256':hashlib.sha256(Path(board_file).read_bytes()).hexdigest(),'data_sha256':hashlib.sha256(Path(data_file).read_bytes()).hexdigest()}
    if result['input_sha256']=='42a71213519479f3a180cc5010cbbf6bd18a2447fa0ad29e4c5122b6c9184393':
        assert len(rows)==165 and len(watch)==40 and len(pool)==87 and len(refs)==416 and 'usdd' in watch
        usdd=next(r for r in rows if r['slug']=='usdd'); assert 'stablecoin' in usdd['farm_steps'][0] and len(usdd['external_context']['sources'])==2
    if baseline:
        previous=read(baseline)['rows']; assert [x['slug'] for x in previous]==[x['slug'] for x in rows]
        result['baseline_row_differences']={old['slug']:sorted(k for k in old.keys()|curr.keys() if old.get(k)!=curr.get(k)) for old,curr in zip(previous,rows) if old!=curr}
        assert result['baseline_row_differences']=={'usdd':['external_context','farm_steps']}
    return result
if __name__=='__main__':
    pa=argparse.ArgumentParser();pa.add_argument('snapshot');pa.add_argument('board');pa.add_argument('data');pa.add_argument('--baseline');a=pa.parse_args();print(json.dumps(audit(a.snapshot,a.board,a.data,a.baseline),indent=2))
