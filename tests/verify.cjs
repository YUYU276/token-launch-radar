'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p), 'utf8');
const checksum = p => crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
assert.equal(checksum('board.json'), 'dd5cc8ef869600b9489824b0f44625970bd9e1b1f935a914bfdd9c28728a922f');
assert.equal(checksum('data.js'), '30cda66436634188d93d50684a9af82aac9ceaf73038cc4b7126d234aa085601');
const win = {};
vm.runInNewContext(read('data.js'), {window:win}, {timeout:1000});
const d=JSON.parse(JSON.stringify(win.RADAR)), b=JSON.parse(read('board.json'));
assert.equal(b.as_of, '2026-11-14');
assert.deepEqual(b.rows,d.rows);
assert.equal(b.rows.length,165); assert.equal(d.references.length,416);
assert.equal(b.rows.filter(r=>r.watchlist).length,40);
assert.equal(new Set(b.rows.map(r=>r.slug)).size,165);
b.rows.forEach((r,i)=>{
  assert.equal(r.rank,i+1);
  assert(r.low_usd<=r.implied_value_usd && r.implied_value_usd<=r.high_usd);
  assert(!i || b.rows[i-1].implied_value_usd>=r.implied_value_usd);
});
const ids = [...read('dashboard/index.html').matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
class Element {
  constructor(tag='div') {
    this.tag=tag; this.value=''; this.checked=false; this.children=[]; this.listeners={}; this._text='';
    this.classes = new Set();
    this.classList={add:c=>this.classes.add(c),remove:c=>this.classes.delete(c)};
  }
  set className(s){this.classes=new Set(s.split(/\s+/));}
  set textContent(t){this._text=String(t);this.children=[];}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join(' ');}
  appendChild(c){this.children.push(c);return c;}
  setAttribute(){}
  addEventListener(n,f){this.listeners[n]=f;}
  querySelector(q){return this.children.find(c=>c.classes.has(q.slice(1)));}
}
const els=Object.fromEntries(ids.map(id=>[id,new Element()]));
let loaded;
const document={getElementById:id=>els[id],createElement:t=>new Element(t),addEventListener:(k,f)=>{if(k==='DOMContentLoaded')loaded=f;}};
const html=read('dashboard/index.html'),css=read('dashboard/styles.css'),js=read('dashboard/app.js');
assert(!/@import\b|url\s*\(/i.test(css));
assert(!/src\s*=\s*["']https?:|href\s*=\s*["']https?:/i.test(html));
assert(!/\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(/.test(js));
vm.runInNewContext(js,{window:win,document},{timeout:1000});loaded();
const get=id=>els[id];const list=get('token-list'), count=get('result-count'), details=get('detail-content');
assert.equal(list.children.length,165);
assert.match(get('empty-state').textContent,/Snapshot overview/);
list.children[0].listeners.keydown({key:'Enter',preventDefault(){}});
assert(details.textContent.includes(b.rows[0].name));
assert.match(details.textContent,/Base market-cap scenario/);
assert.match(details.textContent,/Research Steps/);
const usddAt = b.rows.findIndex(r=>r.slug === 'usdd');
assert(usddAt >= 0);
list.children[usddAt].listeners.click();
assert.match(details.textContent,/stablecoin/i);
assert.equal(b.rows[usddAt].token_status, 'not_recorded');
get('watchlist-filter').checked=true;get('watchlist-filter').listeners.change();
assert.equal(list.children.length,40); assert.match(count.textContent,/Filters: Watchlist/);
get('search').value='qs-x-no-such-protocol-123';get('search').listeners.input();
assert.match(list.textContent,/No matching protocols/);
get('clear-filters').listeners.click();assert.equal(list.children.length,165);
console.log('Snapshot hashes, 165 ranked rows, 416 references, offline asset checks, and simulated overview, detail, filtering, empty state and reset passed.');
