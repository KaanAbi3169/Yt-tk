import json,re,sys
sys.path.insert(0,'/home/user/yt-tk')
from yt_tk import kapitel_shorts as k, kinetic
H=lambda t,e,h,at:{"type":"hook","text":t,"emoji":e,"hl":h,"at":at}
Z=lambda v,dec,t,u,l,at:{"type":"zahl","at":at,"value":v,"decimals":dec,"static":True,"text":t,"unit":u,"label":l}
KA=lambda t,i,at:{"type":"karten","at":at,"title":t,"items":i}
BA=lambda t,items,at:{"type":"balken","at":at,"title":t,"items":[{"name":n,"value":v,"text":x} for n,v,x in items]}
VS=lambda t,a,b,w,at:{"type":"vs","at":at,"title":t,"a":{"name":a[0],"value":a[1],"text":a[2]},"b":{"name":b[0],"value":b[1],"text":b[2]},"win":w}
FR=lambda t,o,at:{"type":"frage","at":at,"text":t,"options":o}
F0=lambda t,e,h:{"type":"hook","text":t,"emoji":e,"hl":h}
S={
"N028":dict(l="E005",c="Die Kosten",w=150,h="Ein Start der Mondrakete kostet Milliarden: Wie viele?",lo="Die Zahl kommt gleich, und sie ist älter, als du denkst.",f="Findest du das Geld für den Mond gut angelegt?",au="",th="ice",em="🚀",
 sp=[F0("EIN START: WIE VIELE MILLIARDEN?","🚀","MILLIARDEN"),KA("VERSPROCHEN:",["Gleich: die Zahl pro Start","Sie ist älter, als du denkst"],"^zahl$"),
 H("DER STAAT RECHNET NACH","🏛","RECHNET","^nasa-aufsicht$"),H("SLS PLUS ORION: EIN SYSTEM","🚀","SYSTEM","^kapsel$"),Z(4.1,1,"4,1","MRD. $ PRO START","SLS und Orion, NASA-Aufsicht 2021/22","^komma$"),
 H("DIE BEHÖRDE: NICHT TRAGBAR","⚠","TRAGBAR","^behörde$"),H("SO TEILT SICH DAS AUF","➗","AUF","^aufgeteilt$"),BA("KOSTEN PRO START (MIO. $)",[("SLS-Rakete",2200,"2.200"),("Orion",1000,"1.000"),("Boden",568,"568"),("Service",300,"300")],"^sls-rakete$"),H("SERVICEMODUL: 300 MIO. $","🛠","300","^servicemodul$"),
 H("DIE ZAHLEN SIND ÄLTER","📅","ÄLTER","^mehrere$"),Z(93,0,"93","MRD. $ BIS 2025","Gesamtprogramm laut Aufsicht (Prognose)","^(dreiundneunzig|93)$"),
 Z(40,0,"40","MRD. $ SCHON AUSGEGEBEN","zum Zeitpunkt der Prüfung","^(vierzig|40)$"),H("FAST ALLES: EINMAL BENUTZT","🗑","EINMAL","^detail$"),FR("GUT ANGELEGT?",["JA","NEIN","ZU TEUER"],"^angelegt$")]),
"N029":dict(l="E005",c="China",w=165,h="Schafft China die Mondlandung vor den USA?",lo="Am Ende sage ich dir, ob die Pläne halten.",f="Wer landet zuerst auf dem Mond?",au="",th="fire",em="🌙",
 sp=[F0("CHINA ODER USA ZUERST?","🌙","CHINA"),KA("VERSPROCHEN:",["Am Ende: halten die Pläne?","Eine ehrliche Antwort"],"^am$"),H("ZIEL: VOR 2030","🇨🇳","2030","^zweitausenddreißig$"),
 KA("DER PLAN (CHINA)",["Zwei Starts: Langer Marsch 10","Mengzhou mit der Crew","Lanyue als Lander"],"^plan$"),H("TREFFEN IM MONDORBIT","🛰","MONDORBIT","^mondorbit$"),
 H("WAS IST SCHON GETESTET?","🔬","GETESTET","^getestet$"),KA("ERLEDIGTE TESTS",["Mengzhou: Abbruch von der Rampe","Mengzhou: Test bei max. Luftdruck","Lanyue: Landung und Start"],"^abbruchtests$"),H("FEBRUAR 2026: NOCH EIN TEST","📅","TEST","^februar$"),H("LANYUE: LANDUNG UND START","🛬","LANYUE","^bestand$"),
 H("TECHNOLOGIEN NOCH OFFEN","⚠","OFFEN","^technologien$"),H("KEIN RENNEN IM ENGEREN SINN","🏁","RENNEN","^rennen$"),VS("LANDUNG GEPLANT",("USA","2028","2028"),("China","2030","vor 2030"),"a","^vergleich$"),
 H("WEISS HEUTE NIEMAND","🤷","NIEMAND","^niemand$"),H("PLÄNE = ZIELE","🎯","ZIELE","^ziele$"),FR("WER LANDET ZUERST?",["USA","CHINA","BEIDE SPÄTER"],"^landet$")]),
"N030":dict(l="E006",c="Sozialabgaben",w=160,h="Wann zahlst du auf dein Einkommen keine Beiträge mehr?",lo="Am Ende rechne ich dir ein Beispiel vor.",f="Wie viel verdienst du im Monat, unter oder über der Grenze?",
 au="Hier das Beispiel: Wer achttausend Euro verdient, zahlt in der Krankenversicherung nur bis sechstausenddreihundertfünfundsiebzig Euro Beiträge, in der Rentenversicherung aber auf den vollen Betrag.",th="toxic",em="💶",
 sp=[F0("WANN ZAHLST DU NICHT MEHR?","💶","NICHT"),KA("VERSPROCHEN:",["Am Ende: ein Beispiel","Mit echten Zahlen"],"^am$"),H("ZAHLEN FÜR 2027","📊","2027","^sozialabgaben$"),
 H("BIS HIERHIN ZAHLST DU BEITRAG","📏","BEITRAG","^beitragsbemessungsgrenze$"),H("DARÜBER: NICHTS ZUSÄTZLICH","🚫","NICHTS","^verdient$"),H("KABINETT: BESCHLOSSEN","✅","BESCHLOSSEN","^kabinett$"),
 H("BUNDESRAT: NICHT BELEGT","❓","BUNDESRAT","^bundesrats$"),Z(6375,0,"6.375","EURO PRO MONAT (KV)","Grenze Krankenversicherung 2027","^sechstausenddreihundertfünfundsiebzig$"),
 VS("KRANKENVERSICHERUNG PRO MONAT",("2026",5812.5,"5.812,50 €"),("2027",6375,"6.375 €"),"b","^bisher$"),Z(8850,0,"8.850","EURO PRO MONAT (RV)","Grenze Rentenversicherung 2027","^rentenversicherung$"),
 Z(7012.5,1,"7.012,50","EURO PRO MONAT PFLICHTGRENZE","Wechsel in die PKV möglich","^versicherungspflichtgrenze$"),H("DARÜBER: PRIVATE KASSE MÖGLICH","🔓","PRIVATE","^private$"),H("DAS BEISPIEL","📌","BEISPIEL","^hier$"),KA("BEISPIEL: 8.000 € IM MONAT",["Krankenversicherung: bis 6.375 €","Rentenversicherung: voller Betrag"],"^(achttausend|8000|8.000)$"),H("RENTE: VOLLER BETRAG","📈","VOLLER","^rentenversicherung$"),
 FR("UNTER ODER ÜBER DER GRENZE?",["UNTER","ÜBER","WEISS NICHT"],"^verdienst$")]),
"N031":dict(l="E006",c="Steuern",w=140,h="Steigt dein Kindergeld 2027 wirklich auf 267 Euro?",lo="Die Antwort hat einen Haken, den ich am Ende verrate.",f="Welche Entlastung brauchst du am meisten?",
 au="Der Haken: Das alles ist geplant und braucht die Zustimmung von Bundestag und Bundesrat.",th="sunset",em="👨‍👩‍👧",
 sp=[F0("KINDERGELD 2027: 267 EURO?","👨‍👩‍👧","KINDERGELD"),KA("VERSPROCHEN:",["Die Antwort hat einen Haken","Ich verrate ihn am Ende"],"^haken$"),H("NOCH NICHT BESCHLOSSEN","⚠","BESCHLOSSEN","^einkommensteuerreform$"),
 H("KABINETT: AUF DEM WEG","🏛","KABINETT","^kabinett$"),H("DETAILS KÖNNEN SICH ÄNDERN","🔁","ÄNDERN","^details$"),Z(267,0,"267","EURO KINDERGELD PRO KIND UND MONAT","geplant für 2027 (heute 259 €)","^kindergeld$"),
 H("2028: 272 EURO GEPLANT","📅","272","^zweitausendachtundzwanzig$"),H("AUTOMATISCH, OHNE ANTRAG","✅","AUTOMATISCH","^automatisch$"),
 VS("GRUNDFREIBETRAG (GEPLANT)",("heute",12348,"12.348 €"),("2027",12564,"12.564 €"),"b","^grundfreibetrag$"),Z(216,0,"216","EURO MEHR FREIBETRAG","nicht gleich 216 € weniger Steuer","^zweihundertsechzehn$"),
 Z(1430,0,"1.430","EURO ARBEITNEHMER-PAUSCHBETRAG","geplant","^arbeitnehmer-pauschbetrag$"),KA("KINDERFREIBETRAG 2027 (GEPLANT)",["Kinderfreibetrag: 7.128 €","Betreuungsfreibetrag: 2.928 €","Zusammen: 10.056 €"],"^kinderfreibetrag$"),H("BETREUUNG: 2.928 € BLEIBEN","🧸","2.928","^betreuungsfreibetrag$"),Z(10056,0,"10.056","EURO FREIBETRAG PRO KIND","geplant, zusammen","^zehntausendsechsundfünfzig$"),
 H("DER HAKEN: NUR GEPLANT","⚠","GEPLANT","^haken$"),FR("WELCHE ENTLASTUNG?",["KINDERGELD","FREIBETRAG","KEINE"],"^entlastung$")]),
"N032":dict(l="E006",c="Energie",w=170,h="Wird Strom 2027 teurer oder billiger?",lo="Am Ende sage ich dir, was in den Quellen fehlt.",f="Hat dein Stromanbieter dir schon geschrieben?",
 au="Was fehlt: Zahlen zu den Netzentgelten für zweitausendsiebenundzwanzig.",th="mono",em="⚡",
 sp=[F0("STROM 2027: TEURER ODER BILLIGER?","⚡","TEURER"),KA("VERSPROCHEN:",["Am Ende: was fehlt","Eine ehrliche Lücke"],"^am$"),H("CO2-PREIS: KORRIDOR BLEIBT","🛢","KORRIDOR","^co2-preis$"),
 Z(60,0,"55–65","EURO PRO TONNE CO2","Preiskorridor 2027, Gesetzentwurf","^fünfundfünfzig$"),H("NUR EIN ENTWURF","⚠","ENTWURF","^gesetzentwurf$"),H("EU-HANDEL VERSCHOBEN AUF 2028","🇪🇺","2028","^emissionshandel$"),H("SONST: SCHWANKENDER MARKTPREIS","📉","MARKTPREIS","^ohne$"),
 Z(5.5,1,"5,5","MRD. € ZUSCHUSS 2027","Bund, Netzkosten","^komma$"),H("EINE MILLIARDE WENIGER","📉","WENIGER","^milliarde$"),H("STROMPREIS: RUND +1 %","💡","1","^strompreise$"),
 Z(2.05,2,"2,05","CENT PRO KWH STROMSTEUER","Haushalte, unverändert","^stromsteuer$"),H("KEINE SENKUNG FÜR ALLE","🚫","SENKUNG","^senkung$"),H("VERBÄNDE FORDERN ES","📣","FORDERN","^verbraucherzentrale$"),Z(171,0,"171","EURO PRO JAHR (FORDERUNG)","vzbv-Rechnung, keine Regel","^(einhunderteinundsiebzig|171)$"),H("FEHLT: ZAHLEN ZUM NETZ","❓","FEHLT","^fehlt$"),FR("HAT DEIN ANBIETER GESCHRIEBEN?",["JA","NEIN","WEISS NICHT"],"^stromanbieter$")]),
}
for nid,v in S.items():
    c=k.make(v["l"],v["c"],nid,v["h"],v["lo"],v["f"],words=v["w"],theme=v["th"],emoji=v["em"],aufloesung=v["au"])
    c=k.apply_spec(c,v["sp"])
    errs=kinetic.check_content(c)
    json.dump(c,open(f'/home/user/yt-tk/content_kin/{nid}.json','w'),ensure_ascii=False,indent=1)
    words=[re.sub(r"[^\wäöüß-]","",w.lower()) for w in c["script"].split()]
    miss=[s["at"] for s in v["sp"][1:] if "at" in s and not any(re.search(s["at"],w,re.I) for w in words)]
    print(nid,len(c["script"].split()),"W",len(c["scenes"]),"Szenen",("FEHLER: "+"; ".join(errs)) if errs else "ok","| Anker fehlen:",miss)
