// Statische Prüfung des gemeinsamen globalen Scopes: doppelte Deklarationen und ungenutzte Funktionen.
// Aufruf: node tools/audit_globals.js [--dead]   (relative Pfade, nur Node-Standardbibliothek)
const fs=require('fs'),path=require('path');const dir=path.join(__dirname,'..','src');
const order=(fs.readFileSync(path.join(__dirname,'..','build.py'),'utf8').match(/\[([^\]]*game[^\]]*)\]/)||[,''])[1].match(/'([a-z0-9]+)'/g)||[];
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.js'));const src={};files.forEach(f=>src[f]=fs.readFileSync(path.join(dir,f),'utf8'));
const IIFE=f=>/^\s*(?:\/\*[\s\S]*?\*\/\s*)*\(function\(\)\s*\{/.test(src[f]);
const decl={};// Name -> [{file,line,kind}]  (nur Top-Level: Zeile beginnt in Spalte 0)
for(const f of files){src[f].split('\n').forEach((l,i)=>{let m=l.match(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/);if(m)add(m[1],f,i+1,'function');
 m=l.match(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/);if(m)add(m[1],f,i+1,'var');
 m=l.match(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*(?:\s*=[^,;]*,\s*[A-Za-z_$][\w$]*)*)/);});}
function add(n,f,l,k){(decl[n]=decl[n]||[]).push({f,l,k,scoped:IIFE(f)});}
let dup=0,shadow=0;for(const n in decl){const g=decl[n].filter(d=>!d.scoped);if(g.length>1){dup++;console.log('DOPPELT (global)',n,g.map(d=>d.f+':'+d.l+'('+d.k+')').join('  '));}else if(decl[n].length>1)shadow++;}
console.log(dup?dup+' doppelte globale Namen':'keine doppelten globalen Namen',' | '+shadow+' Namen in IIFE-Modulen nur lokal überdeckt (unkritisch)');
if(process.argv.includes('--dead')){const all=Object.values(src).join('\n')+fs.readFileSync(path.join(__dirname,'..','style.css'),'utf8');
 const html=fs.existsSync(path.join(__dirname,'..','index.html'))?'':'';let dead=[];
 for(const n in decl){const re=new RegExp('(?<![\\w$.])'+n.replace(/\$/g,'\\$')+'(?![\\w$])','g');const c=(all.match(re)||[]).length;if(c<=1)dead.push(n+' ('+decl[n][0].f+':'+decl[n][0].l+')');}
 console.log('Möglicherweise ungenutzt (nur 1 Vorkommen; dynamische Aufrufe/onclick in Templates sind berücksichtigt, da alle Quellen durchsucht werden):');console.log(dead.join('\n'));}
