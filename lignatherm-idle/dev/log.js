#!/usr/bin/env node
// Ereignis-Schnittstelle des Command Centers. Alles Angezeigte stammt aus events.jsonl / tasks.json / bugs.json.
// node dev/log.js event <agent> <bereich> <ok|fail|info|run> "<Aktion>" [dateien...]
// node dev/log.js task <id> <todo|run|analyse|test|done|opt|blocked|fail> [fortschritt%] ["Notiz"]
// node dev/log.js bug add <id> <schwere> "<Text>" [task]  |  bug <id> <neu|analyse|fix|test|behoben|wieder|blockiert> ["Ursache/Lösung"]
const fs=require('fs'),path=require('path'),D=__dirname;
const J=f=>{try{return JSON.parse(fs.readFileSync(path.join(D,f),'utf8'))}catch(e){return null}};
const W=(f,o)=>fs.writeFileSync(path.join(D,f),JSON.stringify(o,null,1));
const [,,cmd,...a]=process.argv;const ts=new Date().toISOString();
if(cmd==='event'){const [agent,area,status,action,...files]=a;fs.appendFileSync(path.join(D,'events.jsonl'),JSON.stringify({ts,agent,area,status,action,files})+'\n');}
else if(cmd==='task'){const t=J('tasks.json');const n=t.nodes.find(x=>x.id===a[0]);if(!n){console.error('unbekannt',a[0]);process.exit(1)}
 n.status=a[1];if(a[2]!==undefined&&a[2]!=='')n.progress=+a[2];if(a[3])n.note=a[3];n.updated=ts;W('tasks.json',t);
 fs.appendFileSync(path.join(D,'events.jsonl'),JSON.stringify({ts,agent:n.agent||'lead',area:n.area||n.id,status:a[1]==='done'?'ok':a[1]==='fail'?'fail':'info',action:'Aufgabe '+n.title+' → '+a[1]+(a[3]?': '+a[3]:''),files:[]})+'\n');}
else if(cmd==='bug'){const b=J('bugs.json')||{bugs:[]};if(a[0]==='add'){b.bugs.push({id:a[1],severity:a[2],text:a[3],task:a[4]||null,status:'neu',opened:ts,cause:'',fix:''});}
 else{const x=b.bugs.find(q=>q.id===a[0]);x.status=a[1];if(a[2])x[a[1]==='behoben'?'fix':'cause']=a[2];x.updated=ts;}W('bugs.json',b);
 fs.appendFileSync(path.join(D,'events.jsonl'),JSON.stringify({ts,agent:'qa',area:'bugs',status:a[1]==='behoben'?'ok':'info',action:'Bug '+(a[0]==='add'?a[1]+' erkannt':a[0]+' → '+a[1]),files:[]})+'\n');}
else{console.error('Befehl: event|task|bug');process.exit(1)}
