#!/usr/bin/env node
// Prüft Werkzeuge wirklich (Version/Verbindung) und schreibt dev/tools.json.
const {execSync}=require('child_process'),fs=require('fs'),path=require('path');
const run=c=>{try{return {ok:true,out:execSync(c,{timeout:60000,stdio:['ignore','pipe','pipe']}).toString().trim().split('\n')[0].slice(0,120)}}catch(e){return {ok:false,out:((e.stderr||'')+'').trim().split('\n')[0].slice(0,120)||'nicht gefunden'}}};
const T=[['Node.js','node --version','build/tests'],['npm','npm --version','build'],['Python','python3 --version','build.py'],['uv','uv --version','blender-mcp'],['Git','git --version','release'],
['Blender (CLI)','blender --version','3D-Bearbeitung'],['Claude Code','claude --version','alle'],['glTF Transform','/tmp/gt/node_modules/.bin/gltf-transform --version','asset'],
['Playwright','npx --no-install playwright --version','qa'],['bpy (Python-Blender)','/tmp/bpyenv/bin/python -c "import bpy;print(bpy.app.version_string)"','asset']];
const out=T.map(([name,cmd,agent])=>{const r=run(cmd);return {name,agent,installed:r.ok,version:r.ok?r.out:null,error:r.ok?null:r.out,checked:new Date().toISOString()}});
let mcp='';try{mcp=execSync('claude mcp list',{timeout:90000}).toString()}catch(e){mcp=String(e.stdout||'')}
mcp.split('\n').filter(l=>/:.*(Connected|Failed|Needs)/.test(l)).forEach(l=>{const m=l.match(/^([^:]+):\s*(.*?)\s+-\s+\S+\s*(.*)$/);if(m)out.push({name:'MCP '+m[1],agent:'-',installed:true,version:m[2].slice(0,60),connected:/Connected/.test(l),error:/Connected/.test(l)?null:m[3],checked:new Date().toISOString(),note:'Verbindung = Server-Prozess startet; für Blender zusätzlich Blender+Add-on nötig'})});
fs.writeFileSync(path.join(__dirname,'tools.json'),JSON.stringify(out,null,1));console.log(out.map(t=>t.name+': '+(t.installed?t.version:'FEHLT')).join('\n'));
