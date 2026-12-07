#!/usr/bin/env node
// Baut dev/command-center.html (eigenständig, offline; Daten eingebettet aus tasks.json/bugs.json/events.jsonl/tools.json + git log). Option --img: Screenshots als base64 einbetten.
const fs=require('fs'),path=require('path'),{execSync}=require('child_process');const D=__dirname,R=path.join(D,'..');
const J=(f,d)=>{try{return JSON.parse(fs.readFileSync(path.join(D,f),'utf8'))}catch(e){return d}};
const sh=c=>{try{return execSync(c,{cwd:R,timeout:20000}).toString().trim()}catch(e){return ''}};
const ev=(fs.existsSync(path.join(D,'events.jsonl'))?fs.readFileSync(path.join(D,'events.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)):[]);
const gal=J('gallery.json',[]);const emb=process.argv.includes('--img');
gal.forEach(g=>['a','b'].forEach(k=>{if(g[k]&&emb){const p=path.join(R,g[k]);if(fs.existsSync(p))g[k+'d']='data:image/png;base64,'+fs.readFileSync(p).toString('base64')}}));
const st={gen:new Date().toISOString(),tasks:J('tasks.json',{nodes:[],agents:{}}),bugs:J('bugs.json',{bugs:[]}).bugs,tools:J('tools.json',[]),events:ev,gallery:gal,
 git:sh('git log -12 --pretty=format:"%h|%ad|%s" --date=iso').split('\n').filter(Boolean).map(l=>l.split('|')),commits:+sh('git rev-list --count HEAD')||0,branch:sh('git branch --show-current'),
 build:{htmlKB:fs.existsSync(path.join(R,'index.html'))?Math.round(fs.statSync(path.join(R,'index.html')).size/1024):null},
 perf:J('perf.json',null),resources:{tokens:null,limits:null,note:'Claude stellt in dieser Umgebung keine Token-/Limitdaten bereit → nicht verfügbar'}};
const fg=fs.readFileSync(''+path.join(D,'dashboard/force-graph.min.js')+'','utf8');
const tpl=fs.readFileSync(path.join(D,'dashboard/index.html'),'utf8');
fs.writeFileSync(path.join(D,'command-center.html'),tpl.replace('/*FG*/',()=>fg).replace('/*STATE*/',()=>'const ST='+JSON.stringify(st).replace(/</g,'\\u003c')+';'));
console.log('command-center.html',Math.round(fs.statSync(path.join(D,'command-center.html')).size/1024)+' KB');
