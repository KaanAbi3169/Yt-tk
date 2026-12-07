/* ---------- Speicherarchitektur (V3 §31) ----------
   Hauptspeicher KEY (roher Spielstand, v:4, sv:Format-Version) · 3 manuelle Slots · 3 rotierende Backups ·
   JSON-Export/Import mit Prüfung · defekte Stände werden gesichert, nie still überschrieben. */
const SAVE_SV=7,NSLOT=3,NBAK=3;
const SK={slot:i=>'lig_slot_'+i,bak:i=>'lig_bak_'+i,corrupt:'lig_corrupt',bakT:'lig_bak_t'};
const SAVEI={err:null,errT:0,lastBak:0,notice:null};
function stoGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function stoSet(k,v){try{localStorage.setItem(k,v);return true;}catch(e){saveFail(e);return false;}}
function saveFail(e){SAVEI.err=String((e&&e.name)||e);if(Date.now()-SAVEI.errT>30000){SAVEI.errT=Date.now();try{toast('⚠ Speichern fehlgeschlagen ('+SAVEI.err+'). Spielstand unter Einstellungen → Spielstände exportieren!');}catch(_){}}}
/* Prüfung: gibt null (ok) oder Fehlertext zurück */
/* ---- Eingabeschutz: Größen-/Tiefenlimits, verbotene Schlüssel, Zahlenbereiche (Import, Laden, Backups) ---- */
const SAVE_LIM={bytes:8e6,depth:9,arr:5000,keys:600,str:400,num:1e30};
const BAD_KEYS=new Set(['__proto__','constructor','prototype']);
/* Tiefenkopie mit Limits: liefert {v} oder {err}. Entfernt verbotene Schlüssel; lehnt NaN/Infinity/zu große Zahlen, überlange Strings/Arrays ab. */
function cleanSave(v,d){
 if(d>SAVE_LIM.depth)return{err:'Struktur zu tief verschachtelt'};
 if(v===null||typeof v==='boolean')return{v};
 if(typeof v==='number'){if(!Number.isFinite(v)||Math.abs(v)>SAVE_LIM.num)return{err:'Zahl ungültig oder zu groß'};return{v};}
 if(typeof v==='string'){if(v.length>SAVE_LIM.str)return{err:'Text zu lang'};return{v};}
 if(Array.isArray(v)){if(v.length>SAVE_LIM.arr)return{err:'Liste zu lang'};const a=[];for(const x of v){const r=cleanSave(x,d+1);if(r.err)return r;a.push(r.v);}return{v:a};}
 if(typeof v==='object'){const ks=Object.keys(v);if(ks.length>SAVE_LIM.keys)return{err:'Objekt hat zu viele Felder'};const o={};for(const k of ks){if(BAD_KEYS.has(k))continue;const r=cleanSave(v[k],d+1);if(r.err)return r;o[k]=r.v;}return{v:o};}
 return{err:'unerwarteter Datentyp'};}
const _isNum=(x,lo,hi)=>typeof x==='number'&&Number.isFinite(x)&&x>=lo&&x<=hi;
const _isInt=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi;
const _isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
/* Prüfung: gibt null (ok) oder Fehlertext zurück. Reparierbares (Dopplungen, Randwerte) bleibt Sache von sanitizeState(). */
function validateSave(s){
 if(!_isObj(s))return 'kein Objekt';
 if(s.v!==4)return 'unbekannte Version '+s.v;
 if(s.sv!==undefined&&!(_isNum(s.sv,0,1e6)))return 'Formatkennung ungültig';
 if(s.sv>SAVE_SV)return 'Spielstand stammt aus einer neueren Spielversion ('+s.sv+')';
 if(!_isNum(s.money,-SAVE_LIM.num,SAVE_LIM.num))return 'Kasse ungültig';
 for(const k of ['pot','run','total','loan','aktien','parts','rep','sp','pl'])if(s[k]!==undefined&&!_isNum(s[k],-SAVE_LIM.num,SAVE_LIM.num))return 'Feld '+k+' ungültig';
 if(s.pl!==undefined&&!_isInt(s.pl,0,5))return 'Prestige-Stufe ungültig';
 if(!Array.isArray(s.u)||s.u.length>120)return 'Maschinenliste fehlt oder zu lang';
 for(const u of s.u){if(!_isObj(u))return 'Maschine ungültig';
  if(!_isInt(u.t,0,TYPES.length-1))return 'Anlagentyp ungültig';
  if(!_isInt(u.slot,-1,999))return 'Platz ungültig';
  if(u.lv!==undefined&&!_isNum(u.lv,0,1e7))return 'Anlagenlevel ungültig';
  if(u.ct!==undefined&&!_isInt(u.ct,0,LVCAP.length-1))return 'Ausbaustufe ungültig';
  if(u.fit!==undefined&&u.fit!==0&&u.fit!==1)return 'Grundfläche ungültig';
  for(const k of ['bt','ut','rot','wk','wr','rp'])if(u[k]!==undefined&&!_isNum(u[k],-SAVE_LIM.num,SAVE_LIM.num))return 'Maschinenfeld '+k+' ungültig';}
 if(s.staff!==undefined){if(!Array.isArray(s.staff)||s.staff.length>1000)return 'Personal ungültig';
  const ids=new Set();for(const e of s.staff){if(!_isObj(e))return 'Mitarbeiter ungültig';
   if(!(typeof e.role==='string'&&Object.prototype.hasOwnProperty.call(ROLES,e.role)))return 'Mitarbeiterrolle ungültig';
   if(!_isNum(e.id,-1e12,1e12))return 'Mitarbeiter-ID ungültig';   // nur Zahlen: IDs landen in onclick-Attributen
   if(ids.has(e.id))return 'Mitarbeiter-ID doppelt';ids.add(e.id);
   if(e.name!==undefined&&typeof e.name!=='string')return 'Mitarbeitername ungültig';
   if(e.unit!==undefined&&!_isInt(e.unit,-2,s.u.length))return 'Mitarbeiterzuweisung ungültig';
   for(const k of ['lvl','morale','end','absent','speed','quality','reliab','wm','learn','xp','rest'])if(e[k]!==undefined&&!_isNum(e[k],-SAVE_LIM.num,SAVE_LIM.num))return 'Mitarbeiterfeld '+k+' ungültig';}}
 if(s.res!==undefined){if(!_isObj(s.res))return 'Forschung ungültig';for(const k in s.res){const r=RES.find(x=>x.id===k);if(!r)return 'Forschungs-ID unbekannt: '+String(k).slice(0,30);if(!_isInt(s.res[k],0,r.max))return 'Forschungsstufe ungültig';}}
 if(s.rq!==undefined){if(!Array.isArray(s.rq)||s.rq.length>40)return 'Forschungsaufträge ungültig';for(const q of s.rq){if(!_isObj(q)||!RES.some(x=>x.id===q.id)||!_isNum(q.end,-SAVE_LIM.num,SAVE_LIM.num))return 'Forschungsauftrag ungültig';}}
 for(const k of ['orders','offers']){if(s[k]!==undefined){if(!Array.isArray(s[k])||s[k].length>60)return 'Auftragsliste ungültig';
  for(const o of s[k]){if(!_isObj(o))return 'Auftrag ungültig';for(const f of ['target','reward','prog','ship','end','exp','dur','minq'])if(o[f]!==undefined&&!_isNum(o[f],-SAVE_LIM.num,SAVE_LIM.num))return 'Auftragsfeld '+f+' ungültig';if(o.truck!==undefined&&o.truck!==null){if(!_isObj(o.truck))return 'Abhol-LKW ungültig';for(const f of ['eta','t0','amt'])if(o.truck[f]!==undefined&&!_isNum(o.truck[f],-SAVE_LIM.num,SAVE_LIM.num))return 'Abhol-LKW ungültig';}if(o.cust!==undefined&&typeof o.cust!=='string')return 'Auftragskunde ungültig';}}}
 if(s.apq!==undefined){if(!Array.isArray(s.apq)||s.apq.length>500)return 'Rechnungen ungültig';for(const x of s.apq)if(!_isObj(x)||!_isNum(x.amt,0,SAVE_LIM.num)||!_isNum(x.due,-SAVE_LIM.num,SAVE_LIM.num))return 'Rechnung ungültig';}
 if(s.owed!==undefined&&!(_isObj(s.owed)&&_isNum(s.owed.w||0,0,SAVE_LIM.num)&&_isNum(s.owed.o||0,0,SAVE_LIM.num)))return 'Zahlungsrückstand ungültig';
 if(s.layouts!==undefined){if(!Array.isArray(s.layouts)||s.layouts.length>20)return 'Layouts ungültig';for(const l of s.layouts)if(!_isObj(l)||(l.n!==undefined&&typeof l.n!=='string'))return 'Layout ungültig';}
 if(s.sil!==undefined){if(!_isObj(s.sil))return 'Lager ungültig';for(const k in s.sil)if(!_isNum(s.sil[k],-1,SAVE_LIM.num))return 'Lagerbestand ungültig';}
 if(s.fleet!==undefined){if(!_isObj(s.fleet))return 'Fuhrpark ungültig';for(const k in s.fleet){const f=s.fleet[k];if(!_isObj(f))return 'Fuhrpark ungültig';for(const x of ['drv','park','vol'])if(f[x]!==undefined&&!_isNum(f[x],0,1e6))return 'Fahrzeuganzahl ungültig';if(f.d!==undefined&&(!Array.isArray(f.d)||f.d.length>200))return 'Fahrzeugliste ungültig';}}
 if(s.latex!==undefined&&!_isObj(s.latex))return 'Latex-Lager ungültig';
 if(s.i4!==undefined&&!_isObj(s.i4))return 'Betriebsdaten ungültig';
 if(s.theme!==undefined&&!_isNum(s.theme,0,1000))return 'Farbschema ungültig';
 if(s.fgLv!==undefined&&!_isInt(s.fgLv,0,5))return 'Lagerstufe ungültig';
 if(s.fgFree!==undefined&&!_isNum(s.fgFree,0,SAVE_LIM.num))return 'Freie Lagerware ungültig';
 if(s.fgFreeVal!==undefined&&!_isNum(s.fgFreeVal,0,SAVE_LIM.num))return 'Lagerwert ungültig';
 if(s.bn!==undefined&&!_isNum(s.bn,0,1e15))return 'Chargennummer ungültig';
 if(s.fgTruck!==undefined&&s.fgTruck!==null){if(!_isObj(s.fgTruck)||!_isNum(s.fgTruck.eta,-SAVE_LIM.num,SAVE_LIM.num))return 'Lager-LKW ungültig';if(s.fgTruck.t0!==undefined&&!_isNum(s.fgTruck.t0,-SAVE_LIM.num,SAVE_LIM.num))return 'Lager-LKW ungültig';}
 if(s.fgB!==undefined&&s.fgB!==null&&!_isObj(s.fgB))return 'Charge ungültig';
 if(s.blog!==undefined&&(!Array.isArray(s.blog)||s.blog.length>40))return 'Chargenprotokoll ungültig';
 return null;
}
/* Migrationen: alte Formate schrittweise anheben. Reihenfolge nie ändern, nur anhängen. */
function migrateSave(s){
 if(!s.sv)s.sv=4.5;
 if(s.sv<5){s.sv=5;}
 if(s.sv<6){s.sv=6;}   // 6: Industrial Simulation 4.0 (S.i4) wird in i4Sanitize() ergänzt
 if(s.sv<7){s.sv=7;}   // 7: freie Lagerware (fgFree/fgFreeVal), Abholzeitstempel, Chargenprotokoll; Laborgebäude ist nur Darstellung
   // 5: Formatkennung + Lieferantenkredit/Teile werden in sanitizeState() ergänzt
 return s;
}
function parseSave(txt){
 if(typeof txt!=='string')return{err:'kein Text'};if(txt.length>SAVE_LIM.bytes)return{err:'Datei zu groß'};
 let o;try{o=JSON.parse(txt);}catch(e){return{err:'kein gültiges JSON'};}
 if(_isObj(o)&&o.app==='lignatherm'&&o.state!==undefined)o=o.state;   // Export-Hülle
 const c=cleanSave(o,0);if(c.err)return{err:c.err};o=c.v;
 const e=validateSave(o);if(e)return{err:e};
 return{s:migrateSave(Object.assign(newState(),o))};
}
function loadMain(){
 const raw=stoGet(KEY);if(!raw)return{none:true};
 const r=parseSave(raw);
 if(r.s)return r;
 // defekt: Original sichern, nie stillschweigend ersetzen
 stoSet(SK.corrupt,raw);
 for(let i=0;i<NBAK;i++){const b=stoGet(SK.bak(i));if(!b)continue;const rb=parseSave(b);if(rb.s){rb.recovered='Backup '+(i+1);rb.mainErr=r.err;return rb;}}
 return{err:r.err,corrupt:true};
}
function load(){const r=loadMain();if(r.s){SAVEI.notice=r.recovered?'Spielstand war beschädigt ('+r.mainErr+'). Automatisch aus '+r.recovered+' wiederhergestellt; das Original liegt gesichert vor.':null;return r.s;}
 if(r.corrupt)SAVEI.notice='Spielstand beschädigt ('+r.err+') und kein Backup brauchbar. Das Original wurde gesichert; es wird NICHT überschrieben.';
 return null;}
function save(){if(!S||UI.title)return;if(SAVEI.hold)return;S.saved=now();S.off=OFFS;S.sv=SAVE_SV;
 let j;try{j=JSON.stringify(S);}catch(e){saveFail(e);return;}
 {const ve=validateSave(JSON.parse(j));if(ve){SAVEI.err='Zustand ungültig ('+ve+') – letzter gültiger Spielstand bleibt erhalten';return;}}   // beschädigten Zustand nie über den letzten guten schreiben
 if(stoSet(KEY,j)){SAVEI.err=null;autoBackup(j);}}
function rotateBak(j,label){
 for(let i=NBAK-1;i>0;i--){const p=stoGet(SK.bak(i-1));if(p!=null)stoSet(SK.bak(i),p);}
 stoSet(SK.bak(0),j);try{const m=JSON.parse(stoGet(SK.bakT)||'[]');m.unshift({t:Date.now(),l:label||'auto',m:Math.round(S.money||0),pl:S.pl||0});m.length=Math.min(m.length,NBAK);stoSet(SK.bakT,JSON.stringify(m));}catch(e){}
}
function autoBackup(j){const n=Date.now();if(n-SAVEI.lastBak<600000)return;if(!SAVEI.lastBak){SAVEI.lastBak=n;return;}SAVEI.lastBak=n;rotateBak(j,'auto');}
function saveSlotBackup(label){if(!S)return;const j=JSON.stringify(S);SAVEI.lastBak=Date.now();rotateBak(j,label);}
function slotInfo(i){const raw=stoGet(SK.slot(i));if(!raw)return null;try{const o=JSON.parse(raw);return{t:o.t,name:o.name,money:o.money,pl:o.pl};}catch(e){return{bad:true};}}
function slotSave(i){const j=JSON.stringify(S);stoSet(SK.slot(i),JSON.stringify({t:Date.now(),name:'Stufe '+(S.pl||0)+' · '+eur(S.money),money:S.money,pl:S.pl||0,data:JSON.parse(j)}));}
function slotData(i){try{const o=JSON.parse(stoGet(SK.slot(i)));return o&&o.data;}catch(e){return null;}}
function slotDelete(i){try{localStorage.removeItem(SK.slot(i));}catch(e){}}
function exportSave(){return JSON.stringify({app:'lignatherm',sv:SAVE_SV,t:Date.now(),state:S});}
/* ausgewählten Stand als Hauptspeicher setzen (nach Validierung); aktuellen vorher als Backup sichern */
function installSave(o,label){const e=validateSave(o);if(e)return e;if(S)saveSlotBackup('vor-'+(label||'laden'));SAVEI.hold=true;if(!stoSet(KEY,JSON.stringify(migrateSave(o)))){SAVEI.hold=false;return 'Speichern nicht möglich';}return null;}
