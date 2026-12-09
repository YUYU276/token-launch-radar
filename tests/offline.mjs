// Checks the capture-ready page and optionally the real vendor excerpt, never simulates a browser screenshot.
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {buildDossier} from '../vendor/makefun-board.ts';
const output=path.resolve(process.argv[2]),dash=path.join(output,'dashboard'),htmlFile=path.join(dash,'index.html'),html=fs.readFileSync(htmlFile,'utf8'),refs=[];
const inside=(p,root)=>p===root||p.startsWith(root+path.sep);
function local(raw,dir,owner){
 if(raw.startsWith('#')||/^data:/i.test(raw))return;
 assert(!/^(?:[a-z][\w+.-]*:|\/)/i.test(raw),'external/absolute reference in '+owner+': '+raw);
 const ref=raw.split(/[?#]/)[0];if(!ref)return;const target=path.resolve(dir,decodeURIComponent(ref));assert(inside(target,dash),'dependency leaves dashboard: '+raw);assert(fs.statSync(target).isFile(),'unresolved local asset '+raw);refs.push(path.relative(dash,target));return target;
}
const slug=/<(?:script|link|img|source|audio|video|iframe)\b[^>]*\b(?:src|href)\s*=\s*["']([^"']+)["'][^>]*>/ig;
for(const m of html.matchAll(slug))local(m[1],dash,'index.html');
const files=fs.readdirSync(dash,{recursive:true}).map(n=>path.join(dash,n)).filter(x=>fs.statSync(x).isFile());
for(const file of files){
 const s=fs.readFileSync(file,'utf8');if(file.endsWith('.css'))for(const m of s.matchAll(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)|@import\s+['"]([^'"]+)['"]/ig))local(m[1]??m[2],path.dirname(file),file);
 if(/\.(js|mjs)$/i.test(file)&&!file.includes(path.sep+'zz-data'+path.sep))assert(!/\b(?:fetch|WebSocket|EventSource|XMLHttpRequest|sendBeacon|importScripts)\s*\(/.test(s),'runtime network API in '+file)
}
const context={window:{}};const chunks=refs.filter(r=>r.startsWith('zz-data/'));assert(chunks.length>=3);
for(const c of chunks){const b=fs.readFileSync(path.join(dash,c));assert(b.length<=56_000);vm.runInNewContext(b.toString('utf8'),context)}
const expected={window:{}};vm.runInNewContext(fs.readFileSync(path.join(output,'data.js'),'utf8'),expected);
assert.equal(JSON.stringify(context.window.RADAR),JSON.stringify(expected.window.RADAR));assert.deepEqual(JSON.parse(JSON.stringify(context.window.RADAR.rows)),JSON.parse(fs.readFileSync(path.join(output,'board.json'))).rows);
const summary={runtime_assets_in_dashboard:refs.length,data_chunks:chunks.length,largest_chunk_bytes:Math.max(...chunks.map(n=>fs.statSync(path.join(dash,n)).size)),offline_rows:context.window.RADAR.rows.length,source_refs_checked:true};
const fixture=process.argv.indexOf('--vendor-fixture'),full=process.argv.includes('--dossier');
const caps={text_max_bytes:65536,screenshots:{max:4,max_bytes:524288},dashboard:{max_files:400,max_bytes:4194304}};
if(fixture>=0||full){
 let root=output;
 if(fixture>=0){
  const temp=process.argv[fixture+2];assert(temp,'specify a new scratch path for the vendor-format test, not the deliverable');root=path.resolve(temp);assert(root!==output&&!fs.existsSync(root));fs.mkdirSync(root,{recursive:true});fs.cpSync(dash,path.join(root,'dashboard'),{recursive:true});fs.mkdirSync(path.join(root,'screenshots'));fs.copyFileSync(process.argv[fixture+1],path.join(root,'screenshots','kit-format-fixture.png'));
 }
 const one=Buffer.from(buildDossier(root,caps)),two=Buffer.from(buildDossier(root,caps)),j=JSON.parse(one);assert(one.equals(two));assert(Buffer.byteLength(j.text)<=65536);assert(one.length<=1572864);
 for(const n of files.filter(f=>!f.includes(path.sep+'zz-data'+path.sep)&&/\.(html|js|css|mjs)$/.test(f))){const content=fs.readFileSync(n,'utf8').trimEnd();assert(j.text.includes(content),'whole view source did not fit in dossier: '+path.relative(dash,n))}
 if(full){assert(one.equals(fs.readFileSync(path.join(output,'dossier.json'))));assert(j.images.length>=3&&j.images.length<=4)}
 Object.assign(summary,{vendor_text_bytes:Buffer.byteLength(j.text),vendor_deterministic:true,complete_view_sources_fit:true,dossier_image_source:full?'existing final images':"kit's own image, format fixture only; no competition screenshots produced"});
}
console.log(JSON.stringify(summary,null,2));
