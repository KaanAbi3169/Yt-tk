/* ---------- Speicherarchitektur (V3 §31) ----------
   Hauptspeicher KEY (roher Spielstand, v:4, sv:Format-Version) · 3 manuelle Slots · 3 rotierende Backups ·
   JSON-Export/Import mit Prüfung · defekte Stände werden gesichert, nie still überschrieben. */
const SAVE_SV=5,NSLOT=3,NBAK=3;
const SK={slot:i=>'lig_slot_'+i,bak:i=>'lig_bak_'+i,corrupt:'lig_corrupt',bakT:'lig_bak_t'};
const SAVEI={err:null,errT:0,lastBak:0,notice:null};
function stoGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function stoSet(k,v){try{localStorage.setItem(k,v);return true;}catch(e){saveFail(e);return false;}}
function saveFail(e){SAVEI.err=String((e&&e.name)||e);if(Date.now()-SAVEI.errT>30000){SAVEI.errT=Date.now();try{toast('⚠ Speichern fehlgeschlagen ('+SAVEI.err+'). Spielstand unter Einstellungen → Spielstände exportieren!');}catch(_){}}}
/* Prüfung: gibt null (ok) oder Fehlertext zurück */
function validateSave(s){
 if(!s||typeof s!=='object'||Array.isArray(s))return 'kein Objekt';
 if(s.v!==4)return 'unbekannte Version '+s.v;
 if(typeof s.money!=='number'||!isFinite(s.money))return 'Kasse ungültig';
 if(!Array.isArray(s.u))return 'Maschinenliste fehlt';
 for(const u of s.u){if(!u||typeof u.t!=='number'||typeof u.slot!=='number')return 'Maschine ungültig';}
 if(s.staff!==undefined&&!Array.isArray(s.staff))return 'Personal ungültig';
 return null;
}
/* Migrationen: alte Formate schrittweise anheben. Reihenfolge nie ändern, nur anhängen. */
function migrateSave(s){
 if(!s.sv)s.sv=4.5;
 if(s.sv<5){s.sv=5;}   // 5: Formatkennung + Lieferantenkredit/Teile werden in sanitizeState() ergänzt
 return s;
}
function parseSave(txt){
 let o;try{o=JSON.parse(txt);}catch(e){return{err:'kein gültiges JSON'};}
 if(o&&o.app==='lignatherm'&&o.state)o=o.state;   // Export-Hülle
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
