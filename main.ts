// Node 22.18+; the entrant's entrypoint. Same static view, all runtime data inside output/dashboard.
import * as fs from 'node:fs';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {buildRadar,serializeData} from './lib/model.ts';
import {buildDossier} from './vendor/makefun-board.ts';
const here=fileURLToPath(new URL('.',import.meta.url)),args=process.argv.slice(2);
const option=(key:string,def:string)=>{const i=args.indexOf('--'+key);return i>=0?args[i+1]:args.find(x=>x.startsWith('--'+key+'='))?.slice(key.length+3)??def};
const source=option('input','/input'),snapPath=fs.statSync(source).isDirectory()?path.join(source,'snapshot.json'):source;
const dest=path.resolve(option('output',process.env.MAKEFUN_OUTPUT_DIR??'/output'));
const dash=path.resolve(option('dashboard',path.join(here,'dashboard'))),shots=path.resolve(option('screenshots',path.join(here,'screenshots')));
const dataOnly=args.includes('--data-only'),prepare=args.includes('--prepare');
if(dataOnly&&prepare)throw Error('choose one output mode');
if(!dataOnly&&[dash,shots].some(p=>dest===p||dest.startsWith(p+path.sep)||p.startsWith(dest+path.sep)))throw Error('use an output folder separate from the dashboard and screenshots inputs');
const s=JSON.parse(fs.readFileSync(snapPath,'utf8'));
const {board,radar}=buildRadar(s);
const boardText=JSON.stringify(board)+'\n',compat=serializeData(radar),rows=board.rows;
if(rows.length<100||rows.length>4000||s.watchlist.some((w:string)=>!rows.some(r=>r.slug===w)))throw Error('failed board coverage gate');
if(rows.some((r,i)=>r.rank!==i+1||r.farm_steps.length<3||r.farm_steps.length>12||r.farm_steps.some((m:string)=>m.length<20||m.length>600)||!Number.isSafeInteger(r.implied_value_usd)||r.implied_value_usd<=0||r.implied_value_usd>100_000_000_000_000||(i&&rows[i-1].implied_value_usd<r.implied_value_usd)))throw Error('failed value/plan gate');
fs.mkdirSync(dest,{recursive:true});
// Never silently incorporate stale assets, old screenshots or a previous dossier.
if(!dataOnly&&['dashboard','screenshots','dossier.json'].some(f=>fs.existsSync(path.join(dest,f))))throw Error('output already contains view artifacts: choose a fresh directory');
const write=(f:string,text:string|Buffer)=>fs.writeFileSync(path.join(dest,f),text);
write('board.json',boardText);write('data.js',compat);
if(!dataOnly){
 if(!fs.existsSync(path.join(dash,'index.html')))throw Error('supply the existing offline dashboard folder using --dashboard');
 const safe=/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
 const outDash=path.join(dest,'dashboard');fs.mkdirSync(outDash);
 function copyTree(src:string,dst:string){
  for(const e of fs.readdirSync(src,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
   if(e.name.startsWith('.'))continue;
   if(!safe.test(e.name)||e.isSymbolicLink())throw Error('unsupported project asset name or link: '+e.name);
   const a=path.join(src,e.name),b=path.join(dst,e.name);
   if(src===dash&&(e.name==='data.js'||e.name==='zz-data'||e.name==='board.json'))continue;
   if(e.isDirectory()){fs.mkdirSync(b);copyTree(a,b)}else if(e.isFile()){fs.copyFileSync(a,b)}else throw Error('not a plain project asset');
  }
 }
 copyTree(dash,outDash);
 // Split on record boundaries. Runtime has the complete data; source excerpts prioritize code.
 const ddir=path.join(outDash,'zz-data');fs.mkdirSync(ddir);
 const manifest:string[]=[];const safeJson=(v:any)=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 function part(label:string,code:string){const n=String(manifest.length).padStart(3,'0')+'-'+label+'.js';if(Buffer.byteLength(code)>56_000)throw Error('data part over 56KB');fs.writeFileSync(path.join(ddir,n),code);manifest.push('zz-data/'+n)}
 part('header','window.RADAR_DATA = '+safeJson({...radar,rows:[],references:[]})+';\nwindow.RADAR = window.RADAR_DATA;\n');
 for(const [key,items] of [['rows',radar.rows],['references',radar.references]] as const){
  const prefix='window.RADAR_DATA.'+key+'.push(\n',suffix='\n);\n';let batch:string[]=[];let used=Buffer.byteLength(prefix+suffix);
  for(const p of items){
   const line=safeJson(p);const bytes=Buffer.byteLength(line)+2;
   if(batch.length&&used+bytes>54_000){part(key,prefix+batch.join(',\n')+suffix);batch=[];used=Buffer.byteLength(prefix+suffix)}
   batch.push(line);used+=bytes;
  }
  if(batch.length)part(key,prefix+batch.join(',\n')+suffix);
 }
 // Support the exact pre-existing Gemini integration and a generic recovery marker; preserve all layout/code.
 const before=fs.readFileSync(path.join(outDash,'index.html'),'utf8');
 const tag=/<script\b[^>]*\bsrc\s*=\s*["'](?:\.\.\/|\.\/)?data\.js["'][^>]*>\s*<\/script>|<!--\s*RADAR_DATA\s*-->/ig;
 if((before.match(tag)??[]).length!==1)throw Error('dashboard/index.html needs exactly one data.js script reference or <!-- RADAR_DATA --> marker');
 const after=before.replace(tag,manifest.map(f=>'<script src="'+f+'"></script>').join('\n'));
 fs.writeFileSync(path.join(outDash,'index.html'),after);
 if(!prepare){
  if(!fs.existsSync(shots))throw Error('missing original screenshots from this actual rendered dashboard; use --prepare for capture');
  const list=fs.readdirSync(shots,{withFileTypes:true}).filter(e=>!e.name.startsWith('.')).sort((a,b)=>a.name.localeCompare(b.name,'en'));
  if(list.length<3||list.length>4)throw Error('three distinct real views required (board, detail, filtered); at most four');
  const outShots=path.join(dest,'screenshots');fs.mkdirSync(outShots);
  const hashes=new Set();
  for(const e of list){
   if(!e.isFile()||!safe.test(e.name)||! /\.(png|jpe?g)$/i.test(e.name))throw Error('invalid screenshot file: '+e.name);
   const f=path.join(shots,e.name);if(fs.statSync(f).size>524_288)throw Error('screenshot exceeds 512KiB: '+e.name);
   const buf=fs.readFileSync(f);const hash=createHash('sha256').update(buf).digest('hex');
   if(hashes.has(hash))throw Error('duplicate screenshot bytes');hashes.add(hash);
   const [w,h]=size(buf);if(Math.min(w,h)<800||Math.max(w,h)>1440)throw Error('screenshot dimensions outside gate: '+e.name);
   fs.writeFileSync(path.join(outShots,e.name),buf);
  }
  const dossier=buildDossier(dest,{text_max_bytes:65_536,screenshots:{max:4,max_bytes:524_288},dashboard:{max_files:400,max_bytes:4_194_304}});
  if(dossier.length>1_572_864) throw Error('combined dossier exceeds 1.5MiB');
  fs.writeFileSync(path.join(dest,'dossier.json'),dossier);
 }
}
console.log(JSON.stringify({mode:dataOnly?'data-only':prepare?'prepare':'full',...radar.counts}));
function size(b:Buffer):[number,number]{
 if(b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.toString('ascii',12,16)==='IHDR')return [b.readUInt32BE(16),b.readUInt32BE(20)];
 if(b[0]===255&&b[1]===216){let p=2;while(p+4<=b.length){while(p<b.length&&b[p]===255)p++;const marker=b[p++];if(marker===0xda||marker===0xd9)break;if(marker===0x01||(marker>=0xd0&&marker<=0xd8))continue;if(p+2>b.length)break;const len=b.readUInt16BE(p);if(len<2||p+len>b.length)break;if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&len>=7)return [b.readUInt16BE(p+5),b.readUInt16BE(p+3)];p+=len}}
 throw Error('unreadable screenshot dimensions');
}
