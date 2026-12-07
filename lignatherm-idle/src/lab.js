/* =====================  Labor, Latex-Shop, Qualität, Reklamationen  ===================== */
const GRADES={cheap:{n:'Günstiges Latex',q:-0.06,p:.6,d:'Billig, schwächere Bindung'},std:{n:'Standard-Latex',q:0,p:1,d:'Solide Qualität'},high:{n:'Hochwertiges Latex',q:.07,p:1.8,d:'Bessere Festigkeit'},prem:{n:'Premium-Latex',q:.13,p:3.2,d:'Höchste Qualität, sehr teuer'}};
const GK=Object.keys(GRADES);
const SUPS=[{n:'Regionaler Händler',pm:1.1,dm:1},{n:'Großhändler',pm:.9,dm:2.2}];
const LOTS=[{s:600,disc:0,d:60},{s:1800,disc:.08,d:120},{s:3600,disc:.15,d:240}];
const CLASSES=[{n:'Standard',minq:.85,m:1},{n:'Premium',minq:1.0,m:1.25},{n:'Hochleistung',minq:1.12,m:1.6}];
const THICK=[{mm:60,m:1},{mm:100,m:1.1},{mm:140,m:1.2}];
function labInit(){if(!S.lab)S.lab={lv:0};if(!S.latex)S.latex={grade:'std',sup:0,stock:{cheap:0,std:900,high:0,prem:0},inb:[]};if(S.lp===undefined)S.lp=1;if(!S.compl)S.compl=[];if(!S.stats.refunds)S.stats.refunds=0;if(!S.stats.latex)S.stats.latex=0;}
const labActive=()=>typeBuilt(TI.presse);
const labCost=()=>Math.max(1e4,income()*900)*Math.pow(1.9,S.lab.lv);
function labBuy(){labInit();if(S.lab.lv>=10||!labActive())return SFX.err();const c=labCost();if(S.money<c)return SFX.err();S.money-=c;S.lab.lv++;dirty();SFX.build();toast('Labor Stufe '+S.lab.lv);render(true);}
const latexSave=()=>Math.min(.3,.03*(S.lab?S.lab.lv:0));
const latexLeft=()=>S.latex?S.latex.stock[S.latex.grade]:0;
/* Qualität in Einzelfaktoren */
function qualityParts(){labInit();const p=[];const add=(n,v)=>p.push({n,v});
 add('Grundqualität',.88);
 add('Labor Stufe '+S.lab.lv,.03*S.lab.lv);
 if(labActive()){const g=GRADES[S.latex.grade];if(latexLeft()>0)add(g.n,g.q);else add('Kein Latex im Lager!',-.25);}
 const nb=S.u.filter((u,i)=>built(i)).length||1,brk=S.u.filter(u=>u.br).length;add('Anlagenzustand',-.12*brk/nb);
 add('Betriebsmodus '+modeM().n,{eco:.03,normal:0,full:-.04,over:-.12}[S.mode]||0);
 add('Technologen',Math.min(.1,TECH*1.0));
 const labw=S.staff.filter(e=>e.role==='lab'&&e.unit!==-2&&!(e.absent>0)).reduce((a,e)=>a+.02*eff(e),0);if(labw)add('Labormitarbeiter',labw);
 const ops=S.staff.filter(e=>e.role==='operator'&&e.unit>=0);if(ops.length){const aq=ops.reduce((a,e)=>a+e.quality,0)/ops.length;add('Operator-Qualifikation',.06*(aq-1));}
 if(S.staff.length&&MORALE_AVG<40)add('Niedrige Moral',-.05);
 if(supQ())add('Holz-Lieferant',supQ());
 add('Rohstoffcharge',(chipQ()-1)*.5);
 if(procQ())add('Prozessfenster',procQ());
 return p;}
let _q=1.0,_qV=-1;
function quality(){if(_qV===ECO_V)return _q;_qV=ECO_V;_q=Math.max(.3,Math.min(1.3,qualityParts().reduce((a,x)=>a+x.v,0)));return _q;}
const qualityMult=()=>labActive()?Math.max(.7,Math.min(1.15,.75+.25*quality())):1;
/* Shop */
const latexUnit=(g)=>Math.max(1e-6,income())*0.04*GRADES[g].p*S.lp*SUPS[S.latex.sup].pm;
const lotPrice=(g,li)=>latexUnit(g)*LOTS[li].s*(1-LOTS[li].disc);
function latexBuy(g,li){labInit();if(!labActive())return SFX.err();const c=lotPrice(g,li);if(S.money<c)return SFX.err();S.money-=c;S.stats.latex+=c;S.latex.inb.push({g,qty:LOTS[li].s,t:LOTS[li].d*SUPS[S.latex.sup].dm});SFX.up();toast('Latex bestellt ('+GRADES[g].n+'), Lieferung in '+formatDuration(LOTS[li].d*SUPS[S.latex.sup].dm));render(true);}
function setGrade(g){S.latex.grade=g;dirty();render(true);}
function setLatexSup(i){S.latex.sup=i;render(true);}
/* Reklamationen */
function complain(reason,amount,why){labInit();const a=Math.min(amount,Math.max(0,S.money));S.money-=a;S.stats.refunds+=a;S.rep=Math.max(0,S.rep-1);S.compl.unshift({t:S.pt||0,txt:reason,amt:a,why});if(S.compl.length>12)S.compl.length=12;toast('Reklamation: '+reason+' (−'+eur(a)+')');SFX.err();}
/* Reklamation an einer Charge, ohne das Geld ein zweites Mal abzuziehen: der Verkauf zahlt bereits den gekürzten Betrag. */
function noteComplaint(reason,amount,why,bn){labInit();const amt=Math.max(0,amount||0);S.rep=Math.max(0,S.rep-1);S.stats.refunds=(S.stats.refunds||0)+amt;S.compl.unshift({t:S.pt||0,txt:reason,amt,why:why||'',bn:bn||0});if(S.compl.length>12)S.compl.length=12;toast('Reklamation: '+reason+(amt>0?' (−'+eur(amt)+')':''));SFX.err();}
function weakest(){const p=qualityParts().filter(x=>x.v<0).sort((a,b)=>a.v-b.v);return p.length?p[0].n:'Gesamtqualität zu niedrig';}
function labTick(dt){labInit();if(!labActive())return;
 // Lieferungen
 for(let i=S.latex.inb.length-1;i>=0;i--){const x=S.latex.inb[i];x.t-=dt;if(x.t<=0){S.latex.stock[x.g]+=x.qty;S.latex.inb.splice(i,1);toast('Latex geliefert: '+GRADES[x.g].n);}}
 // Verbrauch
 if(income()>0){const g=S.latex.grade;S.latex.stock[g]=Math.max(0,S.latex.stock[g]-dt*(1-latexSave()));}
 // Preise schwanken
 S.lp=Math.max(.75,Math.min(1.5,S.lp*(1+(Math.random()-.5)*.0025)+(1-S.lp)*.0004));
 // Reklamationen hängen an der ausgelieferten Charge (Auftrag: shipPay, freie Ware: fgShip), nicht am Momentwert.
}
