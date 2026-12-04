// Sicherheitstest HTML-Injection: node tests/security.js
// Nutzertexte (Namen, Notizen, Layout-/Slotnamen …) werden mit Angriffsstrings belegt, alle Sheets gerendert; es darf kein Skript/Handler/Fremdelement entstehen.
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader']});
const p=await b.newPage({viewport:{width:430,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{errs.push('DIALOG:'+d.message());d.dismiss();});
await p.goto('file://'+require('path').resolve(__dirname,'../index.html'));await p.waitForTimeout(1500);
const R=[];const t=(n,c,x)=>R.push([n,!!c,x]);
await p.evaluate(()=>{enterGame();S.money=1e12;S.u=[0,1,2,3,4,5].map(k=>mkUnit(k,TYPES[k].slot,30,1));dirty();render(true);});await p.waitForTimeout(1500);
const res=await p.evaluate(()=>{
 const PAY=['<img src=x onerror="window.__xss=1">','"><svg onload="window.__xss=2">',"'</script><script>window.__xss=3</script>",'<b id="inj">x</b>','&lt;u&gt;'];
 window.__xss=0;let n=0;const hit=[];
 const NAMEKEY=/^(name|nm|note|txt|text|title|label|n|why|reason)$/i;
 const seen=new Set();const walk=(o,path)=>{if(!o||typeof o!=='object'||seen.has(o))return;seen.add(o);for(const k of Object.keys(o)){const v=o[k];if(typeof v==='string'&&NAMEKEY.test(k)&&v.length>0){o[k]=PAY[n++%PAY.length];hit.push(path+'.'+k);}else walk(v,path+'.'+k);}};
 // Beispieltexte anlegen, die im Spiel vorkommen können
 for(let i=0;i<4;i++){const a=genApplicant();a.role=['operator','mechanic','lab','seller'][i];S.apps.push(a);}
 S.staff=[];for(let i=0;i<4;i++){const a=genApplicant();a.role=['operator','mechanic','lab','seller'][i];a.wm=1;const e=Object.assign({},a,{xp:0,morale:70,unit:i%2?-1:i,absent:i==1?30:0,end:S.pt+900,prom:false,low:0,bonusAt:0});delete e.exp;S.staff.push(e);}
 S.notes=[{x:PAY[0],t:0},{x:PAY[1],t:1}];S.layouts=[{n:PAY[2],m:{}},{n:PAY[3],m:{0:[0,0]}}];S.compl=[{t:0,txt:PAY[0],amt:1,why:PAY[1]}];S.apq=[{amt:5,due:now()+1e4,why:PAY[2],n:PAY[3]}];
 i4Init();S.total=1e15;S.pl=1;S.i4.acq=[{id:1,n:'x',cap:.1,cond:.5,debt:.1,staff:3,rep:.5,stock:.5,val:100}];S.i4.subs=[{id:2,n:'y',cap:.1,cond:.5,debt:0,integ:0,staff:2,rep:.5}];S.i4.hist.push({k:'zz',t:0,m:0,x:PAY[0]},{k:'zy',t:0,m:0,x:PAY[1]});S.i4.ai.log=[{t:0,x:PAY[2]}];S.i4.used=[{id:3,t:0,age:3,hrs:1,wear:.2,maint:.5,tech:.5,eff:.9,lv:2,rem:80,price:5,ins:1}];
 walk(S,'S');
 const sheets=['st','list','plan','fin','res','ord','goal','warte','staff','lab','lager','wissen','werk','saves','stats','help','i4'].filter(k=>true);
 const out=[];window.__bad=0;const chk=()=>{window.__bad+=[...document.querySelectorAll('#sbody img,#sbody script,#sbody [onerror],#sbody [onload],#sbody #inj,#modal img,#modal script,#modal [onerror],#modal #inj,body>script[src]')].length+[...document.querySelectorAll('#sbody svg')].filter(x=>!x.hasAttribute('viewBox')&&!x.closest('.btn,.nav,button')).length*0;};
 for(const k of sheets){if(k==='i4'){for(const tb of['leit','tech','plan','mgmt','markt','hist']){try{UI.i4tab=tb;UI.i4u=0;openSheet('i4');render(true);chk();}catch(e){out.push('i4/'+tb+':'+e.message);}}continue;}try{UI.st=0;openSheet(k);render(true);chk();}catch(e){out.push(k+':'+e.message);}}
 const bad=[...document.querySelectorAll('#sbody img,#sbody svg,#sbody script,#sbody [onerror],#sbody [onload],#sbody #inj,#modal img,#modal script,#modal [onerror],#modal #inj,body>script[src]')].length;
 return {xss:window.__xss,bad,hit:hit.length,errs:out,sheets:sheets.length};});
t('Texte mit Angriffsstrings belegt (Felder gefunden)',res.hit>=6,JSON.stringify(res));
t('kein Skript ausgeführt (window.__xss)',res.xss===0,res.xss);
t('keine injizierten Elemente in Sheets/Modal',res.bad===0,res.bad);
t('alle Sheets renderbar',res.errs.length===0,JSON.stringify(res.errs));
// Spielstand-Import mit Payload: Anzeige in Spielstandliste
const imp=await p.evaluate(()=>{const o=JSON.parse(exportSave());o.state.staff=[{id:7,role:'operator',name:'<img src=x onerror="window.__xss=9">',lvl:1,morale:60,end:50,absent:0,unit:0,sh:0}];const r=parseSave(JSON.stringify(o));if(r.s){S=r.s;sanitizeState();dirty();openSheet('staff');render(true);}return {ok:!!r.s,err:r.err,xss:window.__xss,bad:document.querySelectorAll('#sbody img').length};});
t('Import: Namen mit HTML werden nur als Text angezeigt',imp.xss===0&&imp.bad===0,JSON.stringify(imp));
t('keine Seitenfehler/Dialoge',errs.length===0,JSON.stringify(errs));
let f=0;for(const [n,c,x] of R){if(!c)f++;console.log(c?'OK  ':'FAIL',n,c?'':(x||''));}console.log(f?f+' FAIL':'alle '+R.length+' bestanden');await b.close();process.exit(f?1:0);})();
