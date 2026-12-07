#!/usr/bin/env node
// Lokaler Server (nur 127.0.0.1): node dev/server.js  → http://127.0.0.1:8787  (baut command-center.html bei jedem Aufruf neu, SSE bei Datei-Änderung)
const http=require('http'),fs=require('fs'),path=require('path'),{execSync}=require('child_process');const D=__dirname;
http.createServer((q,r)=>{if(q.url==='/events'){r.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});const f=()=>r.write('data: reload\n\n');const w=fs.watch(D,{},(e,n)=>{if(/jsonl?$/.test(n||''))f()});q.on('close',()=>w.close());return;}
 try{execSync('node '+path.join(D,'build_dashboard.js'),{stdio:'ignore'});r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});r.end(fs.readFileSync(path.join(D,'command-center.html')).toString().replace('</body>','<script>new EventSource("/events").onmessage=()=>location.reload()</script></body>'));}catch(e){r.writeHead(500);r.end(String(e))}}).listen(8787,'127.0.0.1',()=>console.log('http://127.0.0.1:8787'));
